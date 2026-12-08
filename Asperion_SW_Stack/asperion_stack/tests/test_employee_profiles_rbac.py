"""
Asperion OS — Dynamic Employee Profile & Role-Based Dashboard RBAC Tests.
Uses an isolated temporary SQLite database (tmp_path_factory) so asperion.db is never modified.
"""
import os
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
import app.database as app_db
import app.main as app_main
import app.api.auth as app_auth
import app.seed_data as app_seed


@pytest.fixture(scope="module")
def emp_client(tmp_path_factory):
    db_dir = tmp_path_factory.mktemp("emp_profile_db")
    db_path = db_dir / "test_emp_profile.db"
    test_engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    orig_engine = app_db.engine
    orig_sl = app_db.SessionLocal
    orig_msl = app_main.SessionLocal
    orig_asl = app_auth.SessionLocal
    orig_ssl = app_seed.SessionLocal
    orig_seng = app_seed.engine

    app_db.engine = test_engine
    app_db.SessionLocal = TestingSessionLocal
    app_main.SessionLocal = TestingSessionLocal
    app_auth.SessionLocal = TestingSessionLocal
    app_seed.SessionLocal = TestingSessionLocal
    app_seed.engine = test_engine

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    orig_pw = os.environ.get("ASPERION_SEED_PASSWORD")
    os.environ["ASPERION_SEED_PASSWORD"] = "EmpProfileTestPass123!"
    app_seed.seed_database()

    with TestClient(app) as c:
        yield c

    app.dependency_overrides.clear()
    if orig_pw is None:
        os.environ.pop("ASPERION_SEED_PASSWORD", None)
    else:
        os.environ["ASPERION_SEED_PASSWORD"] = orig_pw
    app_db.engine = orig_engine
    app_db.SessionLocal = orig_sl
    app_main.SessionLocal = orig_msl
    app_auth.SessionLocal = orig_asl
    app_seed.SessionLocal = orig_ssl
    app_seed.engine = orig_seng


def _login(client: TestClient, email: str) -> str:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": "EmpProfileTestPass123!"})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def _hdr(tok: str) -> dict:
    return {"Authorization": f"Bearer {tok}"}


def test_dynamic_profiles_isolation_and_sync(emp_client: TestClient):
    dir_hdr = _hdr(_login(emp_client, "director@asperion.in"))
    fin_hdr = _hdr(_login(emp_client, "finance@asperion.in"))
    hr_hdr = _hdr(_login(emp_client, "hr@asperion.in"))
    del_hdr = _hdr(_login(emp_client, "delivery@asperion.in"))
    soc_hdr = _hdr(_login(emp_client, "soc@asperion.in"))
    emp_hdr = _hdr(_login(emp_client, "employee@asperion.in"))
    clt_hdr = _hdr(_login(emp_client, "client@zenith.com"))
    vnd_hdr = _hdr(_login(emp_client, "vendor@nexuscables.in"))

    # 1. Each internal role gets its OWN distinct profile from /api/v1/employees/me
    seen_emails = set()
    for hdr, expected_email in [
        (dir_hdr, "director@asperion.in"),
        (fin_hdr, "finance@asperion.in"),
        (hr_hdr, "hr@asperion.in"),
        (del_hdr, "delivery@asperion.in"),
        (soc_hdr, "soc@asperion.in"),
        (emp_hdr, "employee@asperion.in"),
    ]:
        me = emp_client.get("/api/v1/employees/me", headers=hdr)
        assert me.status_code == 200, me.text
        prof = me.json()["profile"]
        assert prof["official_email"] == expected_email
        seen_emails.add(prof["official_email"])
    assert len(seen_emails) == 6

    # 2. Client and Vendor blocked from all /api/v1/employees* endpoints
    for ext_hdr in (clt_hdr, vnd_hdr):
        assert emp_client.get("/api/v1/employees/me", headers=ext_hdr).status_code == 403
        assert emp_client.get("/api/v1/employees", headers=ext_hdr).status_code == 403
        assert emp_client.get("/api/v1/employees/ADT-EMP-001", headers=ext_hdr).status_code == 403
        assert emp_client.get("/api/v1/portals/employee/dashboard-data", headers=ext_hdr).status_code == 403

    # 3. Employee cannot view directory or another employee's profile
    assert emp_client.get("/api/v1/employees", headers=emp_hdr).status_code == 403
    assert emp_client.get("/api/v1/employees/ADT-EMP-002", headers=emp_hdr).status_code == 403
    assert emp_client.get("/api/v1/employees/ADT-EMP-001", headers=emp_hdr).status_code == 200

    # 4. Department Head (FINANCE_HEAD) only sees Finance department, cannot view HR or Engineering employee
    fin_list = emp_client.get("/api/v1/employees", headers=fin_hdr)
    assert fin_list.status_code == 200
    assert all("finance" in (r["department"] or "").lower() for r in fin_list.json())
    assert emp_client.get("/api/v1/employees/ADT-EMP-002", headers=fin_hdr).status_code == 403

    # 5. HR Head / Director see org-wide directory and can update + sync profile
    hr_list = emp_client.get("/api/v1/employees?search=Priya", headers=hr_hdr)
    assert hr_list.status_code == 200 and any(r["employee_id"] == "ADT-EMP-002" for r in hr_list.json())

    upd = emp_client.put(
        "/api/v1/employees/ADT-EMP-001",
        json={"designation": "Principal Full-Stack Architect", "work_location": "Bangalore HQ"},
        headers=dir_hdr,
    )
    assert upd.status_code == 200, upd.text
    assert upd.json()["profile"]["designation"] == "Principal Full-Stack Architect"

    # Verify synchronized on employee's /me and /auth/me
    emp_me_after = emp_client.get("/api/v1/employees/me", headers=emp_hdr).json()
    assert emp_me_after["profile"]["designation"] == "Principal Full-Stack Architect"
    auth_me_after = emp_client.get("/api/v1/auth/me", headers=emp_hdr).json()
    assert auth_me_after["title"] == "Principal Full-Stack Architect"

    # Employee cannot self-promote designation (403)
    assert emp_client.put(
        "/api/v1/employees/ADT-EMP-001",
        json={"designation": "VP Engineering"},
        headers=emp_hdr,
    ).status_code == 403
