"""
Asperion OS — Dynamic Department, Organization & Permission Management E2E Tests.
Uses an isolated temporary SQLite database (tmp_path) so real asperion.db is never modified.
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
def org_client(tmp_path_factory):
    db_dir = tmp_path_factory.mktemp("org_rbac_db")
    db_path = db_dir / "test_org_rbac.db"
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
    os.environ["ASPERION_SEED_PASSWORD"] = "OrgRbacTestPass123!"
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
    r = client.post("/api/v1/auth/login", json={"email": email, "password": "OrgRbacTestPass123!"})
    assert r.status_code == 200, r.text
    return r.json()


def _hdr(tok: str) -> dict:
    return {"Authorization": f"Bearer {tok}"}


def test_all_8_accounts_user_ids_and_dynamic_org_rbac(org_client: TestClient):
    expected = [
        ("director@asperion.in", "DIRECTOR", "USR-DIR-001"),
        ("finance@asperion.in", "FINANCE_HEAD", "USR-FIN-002"),
        ("hr@asperion.in", "HR_HEAD", "USR-HR-003"),
        ("delivery@asperion.in", "DELIVERY_HEAD", "USR-DEL-004"),
        ("soc@asperion.in", "SOC_LEAD", "USR-SOC-005"),
        ("employee@asperion.in", "EMPLOYEE", "USR-EMP-001"),
        ("client@zenith.com", "CLIENT", "USR-CLT-001"),
        ("vendor@nexuscables.in", "VENDOR", "USR-VND-001"),
    ]
    tokens = {}
    for email, role, uid in expected:
        tok = _login(org_client, email)["access_token"]
        me = org_client.get("/api/v1/auth/me", headers=_hdr(tok)).json()
        assert me["email"] == email
        assert me["role"] == role
        assert me["id"] == uid
        tokens[role] = tok

    dir_hdr = _hdr(tokens["DIRECTOR"])
    hr_hdr = _hdr(tokens["HR_HEAD"])
    fin_hdr = _hdr(tokens["FINANCE_HEAD"])
    emp_hdr = _hdr(tokens["EMPLOYEE"])

    # External / ordinary users denied /organization
    assert org_client.get("/api/v1/organization/overview", headers=emp_hdr).status_code == 403
    assert org_client.get("/api/v1/organization/overview", headers=_hdr(tokens["CLIENT"])).status_code == 403
    assert org_client.get("/api/v1/organization/overview", headers=_hdr(tokens["VENDOR"])).status_code == 403

    # 1. Super Admin creates two dynamic departments: MKT (head=HR_HEAD) and FINOPS (head=FINANCE_HEAD)
    mkt = org_client.post(
        "/api/v1/organization/departments",
        json={"code": "MKT", "name": "Growth Marketing", "description": "Demand Gen", "head_user_uid": "USR-HR-003"},
        headers=dir_hdr,
    )
    assert mkt.status_code == 201, mkt.text
    mkt_id = mkt.json()["id"]

    fin = org_client.post(
        "/api/v1/organization/departments",
        json={"code": "FINOPS", "name": "Financial Ops", "head_user_uid": "USR-FIN-002"},
        headers=dir_hdr,
    )
    assert fin.status_code == 201, fin.text
    fin_id = fin.json()["id"]

    # 2. Assign USR-EMP-001 to MKT
    add_emp = org_client.post(
        f"/api/v1/organization/departments/{mkt_id}/members",
        json={"user_uid": "USR-EMP-001", "department_role": "MEMBER"},
        headers=hr_hdr,
    )
    assert add_emp.status_code == 201, add_emp.text

    # Before dept permission: USR-EMP-001 cannot access CRM
    assert org_client.get("/api/v1/crm-enterprise/pipeline-summary", headers=emp_hdr).status_code == 403

    # 3. Department permission inheritance: grant MKT VIEW on crm + EXPLICIT DENY on analytics
    up_perm = org_client.put(
        f"/api/v1/organization/departments/{mkt_id}/permissions",
        json={
            "permissions": [
                {"module_id": "crm", "permission_level": "VIEW", "data_scope": "DEPARTMENT", "is_explicit_deny": False},
                {"module_id": "analytics", "permission_level": "NO_ACCESS", "data_scope": "DEPARTMENT", "is_explicit_deny": True},
            ]
        },
        headers=dir_hdr,
    )
    assert up_perm.status_code == 200

    # USR-EMP-001 inherits crm immediately in /auth/me and API
    emp_me = org_client.get("/api/v1/auth/me", headers=emp_hdr).json()
    assert "crm" in emp_me["modules"]
    assert "analytics" not in emp_me["modules"]
    assert org_client.get("/api/v1/crm-enterprise/pipeline-summary", headers=emp_hdr).status_code == 200

    # 4. Explicit Deny cannot be overridden by delegated HEAD (HR_HEAD)
    assert org_client.put(
        f"/api/v1/organization/users/USR-EMP-001/permissions",
        json={"permissions": [{"module_id": "analytics", "permission_level": "VIEW", "data_scope": "DEPARTMENT"}]},
        headers=hr_hdr,
    ).status_code == 403

    # 5. Privilege escalation & cross-department IDOR checks
    # HR_HEAD cannot grant SUPER_ADMIN
    assert org_client.put(
        f"/api/v1/organization/departments/{mkt_id}/permissions",
        json={"permissions": [{"module_id": "hrms", "permission_level": "SUPER_ADMIN", "data_scope": "GLOBAL"}]},
        headers=hr_hdr,
    ).status_code == 403
    # HR_HEAD cannot grant finance-workbench (outside HR_HEAD's authority)
    assert org_client.put(
        f"/api/v1/organization/departments/{mkt_id}/permissions",
        json={"permissions": [{"module_id": "finance-workbench", "permission_level": "VIEW", "data_scope": "DEPARTMENT"}]},
        headers=hr_hdr,
    ).status_code == 403
    # HR_HEAD cannot modify FINOPS department (cross-department IDOR)
    assert org_client.put(
        f"/api/v1/organization/departments/{fin_id}/permissions",
        json={"permissions": [{"module_id": "hrms", "permission_level": "VIEW", "data_scope": "DEPARTMENT"}]},
        headers=hr_hdr,
    ).status_code == 403
    # FINANCE_HEAD cannot modify MKT department
    assert org_client.post(
        f"/api/v1/organization/departments/{mkt_id}/members",
        json={"user_uid": "USR-EMP-001", "department_role": "MEMBER"},
        headers=fin_hdr,
    ).status_code == 403

    # 6. Revoke crm from MKT -> USR-EMP-001 loses access immediately
    assert org_client.put(
        f"/api/v1/organization/departments/{mkt_id}/permissions",
        json={"permissions": [{"module_id": "crm", "permission_level": "NO_ACCESS", "data_scope": "DEPARTMENT", "is_explicit_deny": True}]},
        headers=dir_hdr,
    ).status_code == 200
    assert org_client.get("/api/v1/crm-enterprise/pipeline-summary", headers=emp_hdr).status_code == 403

    # 7. Templates & Immutable Audit Logs
    tpl = org_client.post(
        "/api/v1/organization/templates",
        json={"code": "TPL-MKT", "name": "Marketing Base", "module_permissions": {"sharepoint": {"level": "EDIT", "scope": "DEPARTMENT"}}},
        headers=dir_hdr,
    )
    assert tpl.status_code == 201
    audits = org_client.get("/api/v1/organization/audit-logs", headers=dir_hdr).json()
    actions = {a["action"] for a in audits}
    assert {"CREATE_DEPARTMENT", "ADD_MEMBER", "UPDATE_DEPT_PERMISSION", "CREATE_TEMPLATE"}.issubset(actions)
    # Audit logs are immutable (no PUT/DELETE)
    assert org_client.delete("/api/v1/organization/audit-logs", headers=dir_hdr).status_code in (404, 405)

    # 8. Super Admin full control: auto-code, fake module rejection, workflows, dashboard, roles, template apply, archive, USR-DIR-001 protection
    auto_dept = org_client.post(
        "/api/v1/organization/departments",
        json={"code": "AUTO", "name": "Research & Innovation", "data_scope": "DEPARTMENT"},
        headers=dir_hdr,
    )
    assert auto_dept.status_code == 201, auto_dept.text
    auto_id = auto_dept.json()["id"]
    assert auto_dept.json()["code"].startswith("RESEARCH")

    # Fake module rejected
    assert org_client.put(
        f"/api/v1/organization/departments/{auto_id}/permissions",
        json={"permissions": [{"module_id": "nonexistent-fake-mod", "permission_level": "VIEW", "data_scope": "DEPARTMENT"}]},
        headers=dir_hdr,
    ).status_code == 400

    # Department Role creation
    role_r = org_client.post(
        f"/api/v1/organization/departments/{auto_id}/roles",
        json={"role_code": "LEAD_SCIENTIST", "role_name": "Lead Scientist", "default_level": "APPROVE"},
        headers=dir_hdr,
    )
    assert role_r.status_code == 201
    assert len(org_client.get(f"/api/v1/organization/departments/{auto_id}/roles", headers=dir_hdr).json()) >= 4

    # Workflow Builder
    wf_r = org_client.put(
        f"/api/v1/organization/departments/{auto_id}/workflows",
        json={
            "workflow_type": "EXPENSE_APPROVAL",
            "name": "R&D Expense Flow",
            "stages": [
                {"stage_order": 1, "stage_name": "Request", "responsible_role": "MEMBER", "approval_required": False, "escalate_after_hours": 24},
                {"stage_order": 2, "stage_name": "Head Signoff", "responsible_role": "HEAD", "approval_required": True, "escalate_after_hours": 48},
            ],
            "notification_recipients": ["HEAD"],
            "is_active": True,
        },
        headers=dir_hdr,
    )
    assert wf_r.status_code == 200 and wf_r.json()["stage_count"] == 2

    # Dashboard config + cross-department dashboard isolation
    dc_r = org_client.put(
        f"/api/v1/organization/departments/{auto_id}/dashboard-config",
        json={"widgets": ["dept_headcount", "dept_workflows", "dept_kpis"], "data_scope": "DEPARTMENT"},
        headers=dir_hdr,
    )
    assert dc_r.status_code == 200
    dd_r = org_client.get(f"/api/v1/organization/departments/{auto_id}/dashboard-data", headers=dir_hdr)
    assert dd_r.status_code == 200 and dd_r.json()["metrics"]["active_workflows"] >= 1
    assert org_client.get(f"/api/v1/organization/departments/{auto_id}/dashboard-data", headers=hr_hdr).status_code == 403

    # Apply template & archive
    tpl_id = tpl.json()["id"]
    app_tpl = org_client.post(f"/api/v1/organization/departments/{auto_id}/apply-template/{tpl_id}", headers=dir_hdr)
    assert app_tpl.status_code == 200 and "sharepoint" in app_tpl.json()["applied_modules"]

    arch = org_client.post(f"/api/v1/organization/departments/{auto_id}/archive", headers=dir_hdr)
    assert arch.status_code == 200 and arch.json()["is_active"] is False

    # Protected USR-DIR-001 cannot be downgraded
    assert org_client.patch(
        "/api/v1/admin/users/USR-DIR-001",
        json={"role": "EMPLOYEE"},
        headers=dir_hdr,
    ).status_code == 400

    # 9. Delegation control (can_delegate=False), department ceiling (individual <= dept), and self-escalation rejection
    # Dept Head cannot modify their own permission authority
    assert org_client.put(
        "/api/v1/organization/users/USR-HR-003/permissions",
        json={"permissions": [{"module_id": "crm", "permission_level": "MANAGE", "data_scope": "DEPARTMENT"}]},
        headers=hr_hdr,
    ).status_code == 403

    # Super Admin sets sharepoint=EDIT (can_delegate=False) and crm=VIEW (can_delegate=True) on MKT
    assert org_client.put(
        f"/api/v1/organization/departments/{mkt_id}/permissions",
        json={
            "permissions": [
                {"module_id": "sharepoint", "permission_level": "EDIT", "data_scope": "DEPARTMENT", "can_delegate": False},
                {"module_id": "crm", "permission_level": "VIEW", "data_scope": "DEPARTMENT", "can_delegate": True},
            ]
        },
        headers=dir_hdr,
    ).status_code == 200

    # HR_HEAD cannot delegate 'sharepoint' because can_delegate=False
    assert org_client.put(
        "/api/v1/organization/users/USR-EMP-001/permissions",
        json={"permissions": [{"module_id": "sharepoint", "permission_level": "VIEW", "data_scope": "DEPARTMENT"}]},
        headers=hr_hdr,
    ).status_code == 403

    # HR_HEAD cannot assign 'crm' at APPROVE when department ceiling is VIEW
    assert org_client.put(
        "/api/v1/organization/users/USR-EMP-001/permissions",
        json={"permissions": [{"module_id": "crm", "permission_level": "APPROVE", "data_scope": "DEPARTMENT"}]},
        headers=hr_hdr,
    ).status_code == 403

    # HR_HEAD CAN assign 'crm' at VIEW (<= department ceiling)
    assert org_client.put(
        "/api/v1/organization/users/USR-EMP-001/permissions",
        json={"permissions": [{"module_id": "crm", "permission_level": "VIEW", "data_scope": "DEPARTMENT"}]},
        headers=hr_hdr,
    ).status_code == 200

    # Even if an individual override has EDIT on crm, effective permission is capped at department ceiling VIEW
    assert org_client.put(
        "/api/v1/organization/users/USR-EMP-001/permissions",
        json={"permissions": [{"module_id": "crm", "permission_level": "EDIT", "data_scope": "DEPARTMENT"}]},
        headers=dir_hdr,
    ).status_code == 200
    emp_me_capped = org_client.get("/api/v1/auth/me", headers=emp_hdr).json()
    assert emp_me_capped["module_permissions"]["crm"]["level"] == "VIEW"

    # /organization/users returns scoped users for Super Admin and Dept Head
    assert org_client.get("/api/v1/organization/users", headers=dir_hdr).status_code == 200
    hr_users = org_client.get("/api/v1/organization/users", headers=hr_hdr)
    assert hr_users.status_code == 200
    assert any(u["user_uid"] == "USR-EMP-001" for u in hr_users.json())


def test_all_organization_routes_rbac_mapping(org_client: TestClient):
    from app.core.security import API_PREFIX_MODULE_MAP

    org_paths = [
        p for p in org_client.app.openapi()["paths"].keys()
        if p.startswith("/api/v1/organization")
    ]
    assert len(org_paths) >= 15

    # Every /api/v1/organization* route must match API_PREFIX_MODULE_MAP -> ["organization", "admin-users"]
    for path in org_paths:
        matched = [
            required
            for prefix, required in API_PREFIX_MODULE_MAP
            if path.startswith(prefix)
        ]
        assert matched, f"Unregistered organization route: {path}"
        assert "organization" in matched[0]

    dir_hdr = _hdr(_login(org_client, "director@asperion.in")["access_token"])
    hr_hdr = _hdr(_login(org_client, "hr@asperion.in")["access_token"])
    fin_hdr = _hdr(_login(org_client, "finance@asperion.in")["access_token"])
    emp_hdr = _hdr(_login(org_client, "employee@asperion.in")["access_token"])
    clt_hdr = _hdr(_login(org_client, "client@zenith.com")["access_token"])
    vnd_hdr = _hdr(_login(org_client, "vendor@nexuscables.in")["access_token"])

    # Create a department for ADMIN delegation test (DELIVERY_HEAD as ADMIN in FINOPS or new dept)
    d_res = org_client.post(
        "/api/v1/organization/departments",
        json={"code": "MAPQA", "name": "Mapping QA Dept", "head_user_uid": "USR-HR-003"},
        headers=dir_hdr,
    )
    assert d_res.status_code == 201
    dept_id = d_res.json()["id"]
    assert org_client.post(
        f"/api/v1/organization/departments/{dept_id}/members",
        json={"user_uid": "USR-DEL-004", "department_role": "ADMIN"},
        headers=dir_hdr,
    ).status_code == 201
    del_hdr = _hdr(_login(org_client, "delivery@asperion.in")["access_token"])

    # Unauthenticated & unauthorized role checks across all GET organization routes
    get_paths = [
        "/api/v1/organization/overview",
        "/api/v1/organization/users",
        "/api/v1/organization/departments",
        f"/api/v1/organization/departments/{dept_id}",
        "/api/v1/organization/templates",
        f"/api/v1/organization/departments/{dept_id}/roles",
        f"/api/v1/organization/departments/{dept_id}/workflows",
        f"/api/v1/organization/departments/{dept_id}/dashboard-config",
        f"/api/v1/organization/departments/{dept_id}/dashboard-data",
        "/api/v1/organization/audit-logs",
    ]
    for path in get_paths:
        assert org_client.get(path).status_code == 401, path
        assert org_client.get(path, headers=emp_hdr).status_code == 403, path
        assert org_client.get(path, headers=clt_hdr).status_code == 403, path
        assert org_client.get(path, headers=vnd_hdr).status_code == 403, path
        assert org_client.get(path, headers=dir_hdr).status_code == 200, path

    # Delegated ADMIN (USR-DEL-004) and Dept HEAD (USR-HR-003) can access their assigned dept,
    # while FINANCE_HEAD (USR-FIN-002) is denied cross-department access (403)
    assert org_client.get(f"/api/v1/organization/departments/{dept_id}", headers=del_hdr).status_code == 200
    assert org_client.get(f"/api/v1/organization/departments/{dept_id}", headers=hr_hdr).status_code == 200
    assert org_client.get(f"/api/v1/organization/departments/{dept_id}", headers=fin_hdr).status_code == 403
    assert org_client.get(f"/api/v1/organization/departments/{dept_id}/dashboard-data", headers=fin_hdr).status_code == 403


def test_dept_head_creates_staff_and_immediate_revocation(org_client: TestClient):
    dir_hdr = _hdr(_login(org_client, "director@asperion.in")["access_token"])
    hr_hdr = _hdr(_login(org_client, "hr@asperion.in")["access_token"])
    fin_hdr = _hdr(_login(org_client, "finance@asperion.in")["access_token"])
    emp_hdr = _hdr(_login(org_client, "employee@asperion.in")["access_token"])

    # Super Admin creates HR-QA dept with HR_HEAD and grants hrms=MANAGE (can_delegate=True) + finance=NO_ACCESS
    dept_r = org_client.post(
        "/api/v1/organization/departments",
        json={
            "code": "HRQA-STAFF",
            "name": "HR QA Staff Dept",
            "head_user_uid": "USR-HR-003",
            "initial_permissions": [
                {"module_id": "hrms", "permission_level": "MANAGE", "data_scope": "DEPARTMENT", "can_delegate": True},
                {"module_id": "finance", "permission_level": "NO_ACCESS", "data_scope": "DEPARTMENT", "is_explicit_deny": True, "can_delegate": False},
            ],
        },
        headers=dir_hdr,
    )
    assert dept_r.status_code == 201, dept_r.text
    dept_id = dept_r.json()["id"]

    # Cross-department & privilege checks on /staff
    assert org_client.post(
        f"/api/v1/organization/departments/{dept_id}/staff",
        json={"full_name": "Bad Cross", "email": "cross@asperion.in", "password": "Password123!"},
        headers=fin_hdr,
    ).status_code == 403
    assert org_client.post(
        f"/api/v1/organization/departments/{dept_id}/staff",
        json={"full_name": "Bad Emp", "email": "bademp@asperion.in", "password": "Password123!"},
        headers=emp_hdr,
    ).status_code == 403
    assert org_client.post(
        f"/api/v1/organization/departments/{dept_id}/staff",
        json={"full_name": "Bad Admin", "email": "badadmin@asperion.in", "password": "Password123!", "department_role": "ADMIN"},
        headers=hr_hdr,
    ).status_code == 403

    # HR_HEAD creates subordinate HR staff account
    staff_r = org_client.post(
        f"/api/v1/organization/departments/{dept_id}/staff",
        json={
            "full_name": "Meera HR Specialist",
            "email": "meera.hrqa@asperion.in",
            "employee_uid": "USR-EMP-HRQA1",
            "designation": "HR Executive",
            "department_role": "MEMBER",
            "password": "HrStaffPass123!",
            "is_active": True,
            "initial_permissions": [
                {"module_id": "hrms", "permission_level": "VIEW", "data_scope": "DEPARTMENT"}
            ],
        },
        headers=hr_hdr,
    )
    assert staff_r.status_code == 201, staff_r.text
    staff_body = staff_r.json()
    assert staff_body["user_uid"] == "USR-EMP-HRQA1"
    assert staff_body["role"] == "EMPLOYEE"
    assert "password" not in staff_body and "password_hash" not in staff_body

    # Duplicate email / employee ID rejected
    assert org_client.post(
        f"/api/v1/organization/departments/{dept_id}/staff",
        json={"full_name": "Dup", "email": "meera.hrqa@asperion.in", "password": "HrStaffPass123!"},
        headers=hr_hdr,
    ).status_code == 400

    # New staff logs in -> sees hrms (VIEW), blocked on finance and organization
    tok_r = org_client.post("/api/v1/auth/login", json={"email": "meera.hrqa@asperion.in", "password": "HrStaffPass123!"})
    assert tok_r.status_code == 200
    st_hdr = _hdr(tok_r.json()["access_token"])
    me = org_client.get("/api/v1/auth/me", headers=st_hdr).json()
    assert "hrms" in me["modules"]
    assert me["module_permissions"]["hrms"]["level"] == "VIEW"
    assert org_client.get("/api/v1/hrms/employees", headers=st_hdr).status_code == 200
    assert org_client.get("/api/v1/finance/summary", headers=st_hdr).status_code == 403
    assert org_client.get("/api/v1/organization/overview", headers=st_hdr).status_code == 403

    # Super Admin revokes hrms on HRQA-STAFF -> immediate denial for new HR staff
    assert org_client.put(
        f"/api/v1/organization/departments/{dept_id}/permissions",
        json={"permissions": [{"module_id": "hrms", "permission_level": "NO_ACCESS", "data_scope": "DEPARTMENT", "is_explicit_deny": True}]},
        headers=dir_hdr,
    ).status_code == 200
    me_after = org_client.get("/api/v1/auth/me", headers=st_hdr).json()
    assert "hrms" not in me_after["modules"]
    assert org_client.get("/api/v1/hrms/employees", headers=st_hdr).status_code == 403


def test_external_accounts_blocked_from_internal_depts_and_ceiling_strict(org_client: TestClient):
    dir_hdr = _hdr(_login(org_client, "director@asperion.in")["access_token"])

    dept_r = org_client.post(
        "/api/v1/organization/departments",
        json={"code": "STRICT-CEIL", "name": "Strict Ceiling Dept", "head_user_uid": "USR-HR-003"},
        headers=dir_hdr,
    )
    assert dept_r.status_code == 201, dept_r.text
    dept_id = dept_r.json()["id"]

    # Client & Vendor cannot be assigned as internal dept head, member, or granted internal module permissions
    for ext_uid in ("USR-CLT-001", "USR-VND-001"):
        assert org_client.post(
            f"/api/v1/organization/departments/{dept_id}/assign-head",
            json={"user_uid": ext_uid},
            headers=dir_hdr,
        ).status_code == 400
        assert org_client.post(
            f"/api/v1/organization/departments/{dept_id}/members",
            json={"user_uid": ext_uid, "department_role": "MEMBER"},
            headers=dir_hdr,
        ).status_code == 400
        assert org_client.put(
            f"/api/v1/organization/users/{ext_uid}/permissions",
            json={"permissions": [{"module_id": "hrms", "permission_level": "VIEW", "data_scope": "DEPARTMENT"}]},
            headers=dir_hdr,
        ).status_code == 403

    # Configure STRICT-CEIL with only hrms=VIEW
    assert org_client.put(
        f"/api/v1/organization/departments/{dept_id}/permissions",
        json={"permissions": [{"module_id": "hrms", "permission_level": "VIEW", "data_scope": "DEPARTMENT"}]},
        headers=dir_hdr,
    ).status_code == 200

    # Add employee to STRICT-CEIL and attempt individual override for 'finance' (outside dept ceiling)
    assert org_client.post(
        f"/api/v1/organization/departments/{dept_id}/members",
        json={"user_uid": "USR-EMP-001", "department_role": "MEMBER"},
        headers=dir_hdr,
    ).status_code == 201
    assert org_client.put(
        "/api/v1/organization/users/USR-EMP-001/permissions",
        json={"permissions": [{"module_id": "finance", "permission_level": "MANAGE", "data_scope": "DEPARTMENT"}]},
        headers=dir_hdr,
    ).status_code == 200

    emp_hdr = _hdr(_login(org_client, "employee@asperion.in")["access_token"])
    me_emp = org_client.get("/api/v1/auth/me", headers=emp_hdr).json()
    assert "finance" not in me_emp["modules"]
    assert org_client.get("/api/v1/finance/summary", headers=emp_hdr).status_code == 403


def test_department_permission_isolation_matrix(org_client: TestClient):
    dir_hdr = _hdr(_login(org_client, "director@asperion.in")["access_token"])
    fin_hdr = _hdr(_login(org_client, "finance@asperion.in")["access_token"])
    hr_hdr = _hdr(_login(org_client, "hr@asperion.in")["access_token"])
    del_hdr = _hdr(_login(org_client, "delivery@asperion.in")["access_token"])
    soc_hdr = _hdr(_login(org_client, "soc@asperion.in")["access_token"])
    emp_hdr = _hdr(_login(org_client, "employee@asperion.in")["access_token"])

    # Director has global SUPER_ADMIN; departments cannot be assigned SUPER_ADMIN
    d_fin = org_client.post(
        "/api/v1/organization/departments",
        json={"code": "ISO-FIN", "name": "Isolated Finance", "head_user_uid": "USR-FIN-002"},
        headers=dir_hdr,
    ).json()["id"]
    assert org_client.put(
        f"/api/v1/organization/departments/{d_fin}/permissions",
        json={"permissions": [{"module_id": "finance", "permission_level": "SUPER_ADMIN", "data_scope": "ORGANIZATION"}]},
        headers=dir_hdr,
    ).status_code == 400

    # Cross-role isolation
    assert org_client.get("/api/v1/hrms/employees", headers=fin_hdr).status_code == 403
    assert org_client.get("/api/v1/finance/invoices", headers=hr_hdr).status_code == 403
    assert org_client.get("/api/v1/cybersecurity/incidents", headers=del_hdr).status_code == 403
    assert org_client.get("/api/v1/finance/invoices", headers=soc_hdr).status_code == 403
    assert org_client.get("/api/v1/admin/users", headers=emp_hdr).status_code == 403
