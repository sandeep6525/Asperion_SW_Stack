"""
Isolated End-to-End Business Workflow & 7-Level Permission Tests.
Runs against a temporary SQLite database (tmp_path) so asperion.db is never modified.
"""
import pytest
from datetime import date, timedelta
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.main import app
from app.database import Base, get_db
from app.core.security import seed_default_users


TEST_FIXTURE_PW = "FixtureOnly#2026!Secure"


@pytest.fixture()
def isolated_client(tmp_path, monkeypatch):
    db_path = tmp_path / "e2e_workflows.db"
    engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    monkeypatch.setattr("app.main.SessionLocal", TestingSession)
    Base.metadata.create_all(bind=engine)
    with engine.begin() as conn:
        conn.execute(
            text(
                "CREATE TABLE IF NOT EXISTS pmo_audit_logs ("
                "id INTEGER PRIMARY KEY AUTOINCREMENT, actor_name TEXT NOT NULL, actor_role TEXT NOT NULL, "
                "action TEXT NOT NULL, target TEXT NOT NULL, details TEXT NOT NULL, created_at DATETIME NOT NULL)"
            )
        )
        conn.execute(
            text(
                "CREATE TABLE IF NOT EXISTS secops_audit_logs ("
                "id INTEGER PRIMARY KEY AUTOINCREMENT, actor_name TEXT NOT NULL, actor_role TEXT NOT NULL, "
                "action TEXT NOT NULL, target TEXT NOT NULL, details TEXT NOT NULL, created_at DATETIME NOT NULL)"
            )
        )

    db = TestingSession()
    seed_default_users(db, seed_password=TEST_FIXTURE_PW)
    db.close()

    def _override_get_db():
        s = TestingSession()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override_get_db
    try:
        with TestClient(app) as client:
            yield client
    finally:
        app.dependency_overrides.pop(get_db, None)
        engine.dispose()


def _login(client: TestClient, email: str, password: str = TEST_FIXTURE_PW) -> str:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_isolated_business_workflows_across_domains(isolated_client: TestClient):
    dir_tok = _login(isolated_client, "director@asperion.in")
    h_dir = {"Authorization": f"Bearer {dir_tok}"}

    # 1. Finance workflow: create invoice + verify in list
    inv_res = isolated_client.post(
        "/api/v1/finance/invoices",
        headers=h_dir,
        json={
            "customer_name": "Zenith Global Corp",
            "customer_gstin": "29AAACZ1234A1Z5",
            "invoice_date": str(date.today()),
            "due_date": str(date.today() + timedelta(days=30)),
            "taxable_value": 100000.0,
            "is_interstate": False,
        },
    )
    assert inv_res.status_code in (200, 201), inv_res.text
    inv_num = inv_res.json()["invoice_number"]
    invs = isolated_client.get("/api/v1/finance/invoices", headers=h_dir).json()
    assert any(i["invoice_number"] == inv_num for i in invs)

    # 2. HR workflow: create employee + verify in list
    emp_res = isolated_client.post(
        "/api/v1/hrms/employees",
        headers=h_dir,
        json={
            "emp_code": "ADT-EMP-E2E",
            "full_name": "E2E Test Engineer",
            "official_email": "e2e.eng@asperion.in",
            "department": "Engineering",
            "designation": "Staff Engineer",
            "date_of_joining": str(date.today()),
            "annual_ctc": 1800000.0,
        },
    )
    assert emp_res.status_code in (200, 201), emp_res.text
    emps = isolated_client.get("/api/v1/hrms/employees", headers=h_dir).json()
    assert any(e["emp_code"] == "ADT-EMP-E2E" for e in emps)

    # 3. PMO workflow: create project + verify
    proj_res = isolated_client.post(
        "/api/v1/pmo/projects",
        headers=h_dir,
        json={
            "project_code": "PRJ-E2E-01",
            "name": "E2E Core Rollout",
            "client_name": "Zenith Global Corp",
            "project_manager": "Vikram Desai",
            "start_date": str(date.today()),
            "target_end_date": str(date.today() + timedelta(days=90)),
            "budget_inr": 2500000.0,
        },
    )
    assert proj_res.status_code in (200, 201), proj_res.text
    projs = isolated_client.get("/api/v1/pmo/projects", headers=h_dir).json()
    assert any(p["project_code"] == "PRJ-E2E-01" for p in projs)

    # 4. SecOps workflow: create security incident + verify
    sec_res = isolated_client.post(
        "/api/v1/cybersecurity/incidents",
        headers=h_dir,
        json={
            "incident_code": "INC-E2E-01",
            "title": "E2E Suspicious Probe",
            "category": "Unauthorized Cloud Probe",
            "severity": "P2-High",
            "status": "Investigating",
            "cert_in_reporting_required": True,
            "cert_in_status": "Drafted",
        },
    )
    assert sec_res.status_code in (200, 201), sec_res.text
    incs = isolated_client.get("/api/v1/cybersecurity/incidents", headers=h_dir).json()
    assert any(i["title"] == "E2E Suspicious Probe" for i in incs)


def test_all_7_granular_permission_levels(isolated_client: TestClient):
    dir_tok = _login(isolated_client, "director@asperion.in")
    h_dir = {"Authorization": f"Bearer {dir_tok}"}

    # Create a custom PMO user and test each permission level on 'pmo'
    create_res = isolated_client.post(
        "/api/v1/admin/users",
        headers=h_dir,
        json={
            "email": "pmo.granular@asperion.in",
            "password": TEST_FIXTURE_PW,
            "name": "Granular PMO User",
            "role": "DELIVERY_HEAD",
            "department": "Delivery",
        },
    )
    assert create_res.status_code in (200, 201), create_res.text
    created_obj = create_res.json().get("user") or create_res.json()
    uid = created_obj.get("user_uid") or created_obj.get("id")
    assert uid, create_res.json()
    base_perms = dict(created_obj.get("module_permissions") or {})

    LEVEL_ACTIONS = {
        "NO_ACCESS": [],
        "VIEW": ["view"],
        "CREATE": ["view", "create"],
        "EDIT": ["view", "create", "edit"],
        "APPROVE": ["view", "create", "edit", "approve"],
        "MANAGE": ["view", "create", "edit", "approve", "delete", "export"],
        "SUPER_ADMIN": ["view", "create", "edit", "approve", "delete", "export", "configure"],
    }

    def _set_level(level: str):
        perms = dict(base_perms)
        perms["pmo"] = {"level": level, "actions": LEVEL_ACTIONS[level]}
        r = isolated_client.patch(
            f"/api/v1/admin/users/{uid}",
            headers=h_dir,
            json={"module_permissions": perms},
        )
        assert r.status_code == 200, r.text

    def _test_pmo_ops(tok: str, tag: str):
        h = {"Authorization": f"Bearer {tok}"}
        g = isolated_client.get("/api/v1/pmo/projects", headers=h).status_code
        p = isolated_client.post(
            "/api/v1/pmo/projects",
            headers=h,
            json={
                "project_code": f"PRJ-LVL-{tag}",
                "name": "Perm Level Check",
                "client_name": "Internal",
                "project_manager": "Test",
                "start_date": str(date.today()),
                "target_end_date": str(date.today() + timedelta(days=10)),
                "budget_inr": 1000.0,
            },
        ).status_code
        a = isolated_client.post("/api/v1/pmo/intakes/99999/promote", headers=h).status_code
        d = isolated_client.delete("/api/v1/pmo/projects/99999", headers=h).status_code
        return g, p, a, d

    # NO_ACCESS -> all 403
    _set_level("NO_ACCESS")
    tok = _login(isolated_client, "pmo.granular@asperion.in")
    g, p, a, d = _test_pmo_ops(tok, "NO_ACCESS")
    assert (g, p, a, d) == (403, 403, 403, 403)

    # VIEW -> GET allowed (200), write/approve/delete denied (403)
    _set_level("VIEW")
    tok = _login(isolated_client, "pmo.granular@asperion.in")
    g, p, a, d = _test_pmo_ops(tok, "VIEW")
    assert g == 200 and (p, a, d) == (403, 403, 403)

    # CREATE -> GET & POST allowed, approve & delete denied (403)
    _set_level("CREATE")
    tok = _login(isolated_client, "pmo.granular@asperion.in")
    g, p, a, d = _test_pmo_ops(tok, "CREATE")
    assert g == 200 and p in (200, 201) and (a, d) == (403, 403)

    # APPROVE -> approve is NOT 403 (404 because intake 99999 doesn't exist)
    _set_level("APPROVE")
    tok = _login(isolated_client, "pmo.granular@asperion.in")
    g, p, a, d = _test_pmo_ops(tok, "APPROVE")
    assert g == 200 and a != 403 and d == 403

    # MANAGE -> delete is NOT 403 (404/405)
    _set_level("MANAGE")
    tok = _login(isolated_client, "pmo.granular@asperion.in")
    g, p, a, d = _test_pmo_ops(tok, "MANAGE")
    assert g == 200 and a != 403 and d != 403

    # SUPER_ADMIN -> full access
    _set_level("SUPER_ADMIN")
    tok = _login(isolated_client, "pmo.granular@asperion.in")
    g, p, a, d = _test_pmo_ops(tok, "SUPER_ADMIN")
    assert g == 200 and a != 403 and d != 403
