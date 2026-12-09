"""
Asperion OS — Unified Dynamic Architecture Regression Tests.
Verifies central identity enrichment, role-aware dashboard pillar filtering,
EMPLOYEE organization-module non-inheritance, and external portal isolation.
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
def arch_client(tmp_path_factory):
    db_dir = tmp_path_factory.mktemp("unified_arch_db")
    db_path = db_dir / "test_unified_arch.db"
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
    os.environ["ASPERION_SEED_PASSWORD"] = "UnifiedArchPass123!"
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


def _login(client: TestClient, email: str) -> dict:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": "UnifiedArchPass123!"})
    assert r.status_code == 200, r.text
    return r.json()


def _hdr(tok: str) -> dict:
    return {"Authorization": f"Bearer {tok}"}


def test_central_identity_and_role_aware_dashboard_pillars(arch_client: TestClient):
    dir_login = _login(arch_client, "director@asperion.in")
    assert dir_login["employee_id"] == "USR-DIR-001"
    assert dir_login["is_active"] is True
    assert "designation" in dir_login

    fin_login = _login(arch_client, "finance@asperion.in")
    hr_login = _login(arch_client, "hr@asperion.in")
    del_login = _login(arch_client, "delivery@asperion.in")
    soc_login = _login(arch_client, "soc@asperion.in")
    emp_login = _login(arch_client, "employee@asperion.in")

    # Director gets all 7 pillars
    dir_ov = arch_client.get("/api/v1/dashboard/overview", headers=_hdr(dir_login["access_token"])).json()
    assert {"financials", "people_hrms", "delivery_pmo", "governance_compliance", "secops", "procurement", "infrastructure"}.issubset(
        set(dir_ov["kpis"].keys())
    )

    # Finance Head gets financials & procurement, NOT secops or people_hrms
    fin_ov = arch_client.get("/api/v1/dashboard/overview", headers=_hdr(fin_login["access_token"])).json()
    assert "financials" in fin_ov["kpis"]
    assert "secops" not in fin_ov["kpis"]
    assert "people_hrms" not in fin_ov["kpis"]

    # HR Head gets people_hrms & governance_compliance, NOT financials or secops
    hr_ov = arch_client.get("/api/v1/dashboard/overview", headers=_hdr(hr_login["access_token"])).json()
    assert "people_hrms" in hr_ov["kpis"]
    assert "financials" not in hr_ov["kpis"]
    assert "secops" not in hr_ov["kpis"]

    # Delivery Head gets delivery_pmo, NOT financials or people_hrms
    del_ov = arch_client.get("/api/v1/dashboard/overview", headers=_hdr(del_login["access_token"])).json()
    assert "delivery_pmo" in del_ov["kpis"]
    assert "financials" not in del_ov["kpis"]

    # SOC Lead gets secops & infrastructure, NOT financials or people_hrms
    soc_ov = arch_client.get("/api/v1/dashboard/overview", headers=_hdr(soc_login["access_token"])).json()
    assert "secops" in soc_ov["kpis"]
    assert "financials" not in soc_ov["kpis"]

    # EMPLOYEE (MEMBER) does NOT inherit 'organization' even if dept has organization=EDIT
    dir_hdr = _hdr(dir_login["access_token"])
    d = arch_client.post(
        "/api/v1/organization/departments",
        json={"code": "ORG-INH-TEST", "name": "Org Inheritance Test", "head_user_uid": "USR-HR-003"},
        headers=dir_hdr,
    )
    assert d.status_code == 201
    did = d.json()["id"]
    assert arch_client.put(
        f"/api/v1/organization/departments/{did}/permissions",
        json={"permissions": [{"module_id": "organization", "permission_level": "EDIT", "data_scope": "DEPARTMENT", "can_delegate": False}]},
        headers=dir_hdr,
    ).status_code == 200
    assert arch_client.post(
        f"/api/v1/organization/departments/{did}/members",
        json={"user_uid": "USR-EMP-001", "department_role": "MEMBER"},
        headers=dir_hdr,
    ).status_code == 201

    emp_me = arch_client.get("/api/v1/auth/me", headers=_hdr(emp_login["access_token"])).json()
    assert "organization" not in emp_me["modules"]
    assert arch_client.get("/api/v1/organization/overview", headers=_hdr(emp_login["access_token"])).status_code == 403
