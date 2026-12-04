"""
End-to-End RBAC, Authentication, Tenant Isolation, and SuperAdmin Governance Tests.
Tests all 8 enterprise roles, 401/403 enforcement, logout revocation, and SuperAdmin management.
"""
import secrets
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.database import Base, engine
from app.seed_data import seed_database

client = TestClient(app)


@pytest.fixture(scope="module", autouse=True)
def setup_db():
    Base.metadata.create_all(bind=engine)
    seed_database()


def _login(email: str, password: str = "Password123!") -> dict:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()


def _headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_all_8_roles_login_and_me():
    expected = [
        ("director@asperion.in", "DIRECTOR", "dashboard"),
        ("finance@asperion.in", "FINANCE_HEAD", "finance-workbench"),
        ("hr@asperion.in", "HR_HEAD", "hrms"),
        ("delivery@asperion.in", "DELIVERY_HEAD", "pmo"),
        ("soc@asperion.in", "SOC_LEAD", "secops"),
        ("employee@asperion.in", "EMPLOYEE", "portal-employee"),
        ("client@zenith.com", "CLIENT", "portal-client"),
        ("vendor@nexuscables.in", "VENDOR", "portal-vendor"),
    ]
    for email, role, default_mod in expected:
        data = _login(email)
        assert data["role"] == role
        assert data["default_module"] == default_mod
        assert data["access_token"].startswith("asp_sec_")

        me = client.get("/api/v1/auth/me", headers=_headers(data["access_token"]))
        assert me.status_code == 200
        assert me.json()["email"] == email
        assert me.json()["role"] == role


def test_unauthenticated_and_forged_tokens_return_401():
    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/dashboard/overview").status_code == 401
    assert client.get("/api/v1/admin/users").status_code == 401

    # Spoofed X-User-Email without Bearer token must be rejected
    assert client.get("/api/v1/dashboard/overview", headers={"X-User-Email": "director@asperion.in"}).status_code == 401

    # Forged Bearer token must be rejected
    assert client.get("/api/v1/auth/me", headers=_headers("asp_sec_USR-DIR-001_DIRECTOR.bad_sig")).status_code == 401

    # Expired Bearer token must be rejected
    from app.core.security import create_access_token
    expired_tok, _, _ = create_access_token("USR-DIR-001", "director@asperion.in", "DIRECTOR", token_version=1, expires_minutes=-5)
    assert client.get("/api/v1/auth/me", headers=_headers(expired_tok)).status_code == 401


def test_role_based_403_enforcement():
    emp_tok = _login("employee@asperion.in")["access_token"]
    cli_tok = _login("client@zenith.com")["access_token"]
    vnd_tok = _login("vendor@nexuscables.in")["access_token"]
    hr_tok = _login("hr@asperion.in")["access_token"]
    fin_tok = _login("finance@asperion.in")["access_token"]
    soc_tok = _login("soc@asperion.in")["access_token"]

    # Unauthorized modules return 403
    assert client.get("/api/v1/finance/invoices", headers=_headers(emp_tok)).status_code == 403
    assert client.get("/api/v1/pmo/projects", headers=_headers(cli_tok)).status_code == 403
    assert client.get("/api/v1/hrms/employees", headers=_headers(vnd_tok)).status_code == 403
    assert client.get("/api/v1/cybersecurity/incidents", headers=_headers(hr_tok)).status_code == 403
    assert client.get("/api/v1/admin/users", headers=_headers(fin_tok)).status_code == 403
    assert client.get("/api/v1/hrms/employees", headers=_headers(soc_tok)).status_code == 403

    # Authorized modules return 200
    assert client.get("/api/v1/finance/invoices", headers=_headers(fin_tok)).status_code == 200
    assert client.get("/api/v1/hrms/employees", headers=_headers(hr_tok)).status_code == 200
    assert client.get("/api/v1/cybersecurity/incidents", headers=_headers(soc_tok)).status_code == 200


def test_tenant_and_user_isolation():
    emp_tok = _login("employee@asperion.in")["access_token"]
    cli_tok = _login("client@zenith.com")["access_token"]
    vnd_tok = _login("vendor@nexuscables.in")["access_token"]

    # Employee cannot inspect another employee's record
    r_emp_ok = client.get("/api/v1/portals/employee/dashboard-data?emp_code=ADT-EMP-001", headers=_headers(emp_tok))
    assert r_emp_ok.status_code == 200
    assert len(r_emp_ok.json().get("employees_roster", [])) == 1

    r_emp_denied = client.get("/api/v1/portals/employee/dashboard-data?emp_code=ADT-EMP-002", headers=_headers(emp_tok))
    assert r_emp_denied.status_code == 403

    # Client cannot inspect another client's portal
    r_cli_ok = client.get("/api/v1/portals/client/dashboard-data?client_name=Zenith%20Global", headers=_headers(cli_tok))
    assert r_cli_ok.status_code == 200
    r_cli_denied = client.get("/api/v1/portals/client/dashboard-data?client_name=AcmeCorp", headers=_headers(cli_tok))
    assert r_cli_denied.status_code == 403

    # Vendor cannot inspect another vendor's portal
    r_vnd_ok = client.get("/api/v1/portals/vendor/dashboard-data", headers=_headers(vnd_tok))
    assert r_vnd_ok.status_code == 200
    assert len(r_vnd_ok.json().get("vendors_list", [])) == 1
    r_vnd_denied = client.get("/api/v1/portals/vendor/dashboard-data?vendor_id=999999", headers=_headers(vnd_tok))
    assert r_vnd_denied.status_code == 403


def test_logout_revokes_session_token():
    tok = _login("hr@asperion.in")["access_token"]
    assert client.get("/api/v1/auth/me", headers=_headers(tok)).status_code == 200
    assert client.post("/api/v1/auth/logout", headers=_headers(tok)).status_code == 200
    assert client.get("/api/v1/auth/me", headers=_headers(tok)).status_code == 401


def test_superadmin_user_management_and_impersonation():
    dir_tok = _login("director@asperion.in")["access_token"]
    hr_tok = _login("hr@asperion.in")["access_token"]

    # Non-SuperAdmin cannot impersonate
    assert client.post(
        "/api/v1/auth/impersonate",
        json={"target_email": "director@asperion.in"},
        headers=_headers(hr_tok),
    ).status_code == 403

    # Create a new user sharing FINANCE_HEAD role
    test_email = f"fin.analyst.{secrets.token_hex(3)}@asperion.in"
    create_resp = client.post(
        "/api/v1/admin/users",
        json={
            "email": test_email,
            "name": "Second Finance Analyst",
            "password": "TempPassword123!",
            "role": "FINANCE_HEAD",
            "title": "Treasury Controller",
            "department": "Finance",
        },
        headers=_headers(dir_tok),
    )
    assert create_resp.status_code == 200, create_resp.text
    uid = create_resp.json()["user_uid"]

    # New user can log in
    new_tok = _login(test_email, "TempPassword123!")["access_token"]
    assert client.get("/api/v1/finance/invoices", headers=_headers(new_tok)).status_code == 200

    # Password reset invalidates old session token
    assert client.post(
        f"/api/v1/admin/users/{uid}/reset-password",
        json={"new_password": "NewPassword456!"},
        headers=_headers(dir_tok),
    ).status_code == 200
    assert client.get("/api/v1/auth/me", headers=_headers(new_tok)).status_code == 401

    # Deactivate user blocks login
    assert client.patch(
        f"/api/v1/admin/users/{uid}",
        json={"is_active": False},
        headers=_headers(dir_tok),
    ).status_code == 200
    assert client.post("/api/v1/auth/login", json={"email": test_email, "password": "NewPassword456!"}).status_code == 403

    # Director can impersonate and it is recorded in audit logs
    imp = client.post(
        "/api/v1/auth/impersonate",
        json={"target_email": "finance@asperion.in", "reason": "Pytest verification"},
        headers=_headers(dir_tok),
    )
    assert imp.status_code == 200
    assert imp.json()["impersonated_by"] == "director@asperion.in"

    logs = client.get("/api/v1/admin/users/audit-logs?limit=20", headers=_headers(dir_tok))
    assert logs.status_code == 200
    assert any(l["event_type"] == "ADMIN_IMPERSONATION" for l in logs.json())


def test_granular_permission_levels_same_role_and_escalation_guard():
    dir_tok = _login("director@asperion.in")["access_token"]

    # Registry endpoint returns centralized modules, levels, actions, and scopes
    reg = client.get("/api/v1/auth/registry", headers=_headers(dir_tok))
    assert reg.status_code == 200
    assert len(reg.json()["modules"]) >= 29
    assert "SUPER_ADMIN" in reg.json()["permission_levels"]
    assert "ORGANIZATION" in reg.json()["data_scopes"]

    # Create two users sharing DELIVERY_HEAD role with different granular permissions
    view_only_email = f"pmo.viewer.{secrets.token_hex(3)}@asperion.in"
    c1 = client.post(
        "/api/v1/admin/users",
        json={
            "email": view_only_email,
            "name": "PMO ReadOnly Analyst",
            "password": "TempPassword123!",
            "role": "DELIVERY_HEAD",
            "department": "PMO",
            "team": "Audit",
            "data_scope": "TEAM",
            "module_permissions": {
                "pmo": {"level": "VIEW", "actions": ["view"], "scope": "TEAM"},
            },
        },
        headers=_headers(dir_tok),
    )
    assert c1.status_code == 200, c1.text
    uid1 = c1.json()["user_uid"]

    v_tok = _login(view_only_email, "TempPassword123!")["access_token"]
    # Can VIEW pmo
    assert client.get("/api/v1/pmo/projects", headers=_headers(v_tok)).status_code == 200
    # VIEW does NOT grant CREATE -> 403 on POST
    assert client.post(
        "/api/v1/pmo/intakes",
        json={"intake_code": "INTK-DENY-1", "project_name": "Blocked"},
        headers=_headers(v_tok),
    ).status_code == 403
    # Non-SuperAdmin cannot elevate their own permissions
    assert client.patch(
        f"/api/v1/admin/users/{uid1}",
        json={"role": "DIRECTOR"},
        headers=_headers(v_tok),
    ).status_code == 403

    # Reset permissions restores role defaults
    rst = client.post(f"/api/v1/admin/users/{uid1}/reset-permissions", headers=_headers(dir_tok))
    assert rst.status_code == 200
    assert rst.json()["has_custom_modules"] is False
