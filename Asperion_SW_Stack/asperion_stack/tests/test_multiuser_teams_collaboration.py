"""
Asperion OS — Isolated Multi-User, Employee, Teams & Collaboration E2E Tests.
Uses an isolated temporary SQLite database (tmp_path) so real asperion.db is never modified.
"""
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import date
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
def isolated_client(tmp_path_factory):
    db_dir = tmp_path_factory.mktemp("multiuser_db")
    db_path = db_dir / "test_multiuser.db"
    test_engine = create_engine(
        f"sqlite:///{db_path}",
        connect_args={"check_same_thread": False},
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    orig_engine = app_db.engine
    orig_session_local = app_db.SessionLocal
    orig_main_session = app_main.SessionLocal
    orig_auth_session = app_auth.SessionLocal
    orig_seed_session = app_seed.SessionLocal
    orig_seed_engine = app_seed.engine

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
    orig_seed_pw = os.environ.get("ASPERION_SEED_PASSWORD")
    os.environ["ASPERION_SEED_PASSWORD"] = "TestMultiUserPass123!"
    app_seed.seed_database()

    with TestClient(app) as c:
        yield c

    if orig_seed_pw is None:
        os.environ.pop("ASPERION_SEED_PASSWORD", None)
    else:
        os.environ["ASPERION_SEED_PASSWORD"] = orig_seed_pw

    app.dependency_overrides.clear()
    app_db.engine = orig_engine
    app_db.SessionLocal = orig_session_local
    app_main.SessionLocal = orig_main_session
    app_auth.SessionLocal = orig_auth_session
    app_seed.SessionLocal = orig_seed_session
    app_seed.engine = orig_seed_engine


def _login(client: TestClient, email: str, password: str = "TestMultiUserPass123!") -> dict:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, f"Login failed for {email}: {resp.text}"
    return resp.json()


def _hdr(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_phase1_multiuser_creation_roles_permissions_and_lifecycle(isolated_client: TestClient):
    director_login = _login(isolated_client, "director@asperion.in")
    dir_hdr = _hdr(director_login["access_token"])

    # Create 3 employees in Engineering, 3 in HR, 3 in Finance + 1 extra Client + 1 extra Vendor
    created_users = []
    specs = [
        ("eng1@asperion.in", "Eng One", "EMPLOYEE", "Software Engineer", "Engineering", "Platform Core", None, None),
        ("eng2@asperion.in", "Eng Two", "EMPLOYEE", "Team Lead", "Engineering", "Platform Core", ["portal-employee", "teams", "hrms"], {"hrms": {"level": "VIEW", "actions": ["view"]}}),
        ("eng3@asperion.in", "Eng Three", "EMPLOYEE", "QA Engineer", "Engineering", "QA Guild", None, None),
        ("hr1@asperion.in", "HR Assoc 1", "EMPLOYEE", "HR Executive", "People & HR", "HR Ops", None, None),
        ("hr2@asperion.in", "HR Assoc 2", "EMPLOYEE", "Recruiter", "People & HR", "Talent", None, None),
        ("hr3@asperion.in", "HR Assoc 3", "EMPLOYEE", "HRBP", "People & HR", "HR Ops", None, None),
        ("fin1@asperion.in", "Fin Assoc 1", "EMPLOYEE", "Accountant", "Finance", "FP&A", None, None),
        ("fin2@asperion.in", "Fin Assoc 2", "EMPLOYEE", "Payroll Analyst", "Finance", "Payroll", None, None),
        ("fin3@asperion.in", "Fin Assoc 3", "EMPLOYEE", "Tax Specialist", "Finance", "Compliance", None, None),
        ("client2@acme.com", "Acme Stakeholder", "CLIENT", "VP Engineering", "External Client", "Acme Corp", None, None),
        ("vendor2@cloudops.in", "CloudOps Vendor", "VENDOR", "Account Director", "External Vendor", "CloudOps", None, None),
    ]
    for email, name, role, title, dept, team, custom_mods, mod_perms in specs:
        payload = {
            "email": email,
            "name": name,
            "role": role,
            "title": title,
            "department": dept,
            "team": team,
            "password": "TempUserPass123!",
        }
        if custom_mods is not None:
            payload["custom_modules"] = custom_mods
        if mod_perms is not None:
            payload["module_permissions"] = mod_perms
        r = isolated_client.post("/api/v1/admin/users", json=payload, headers=dir_hdr)
        assert r.status_code in (200, 201), f"Failed creating {email}: {r.text}"
        created_users.append(r.json())

    # Verify same-role differing permissions: eng1 vs eng2 (both EMPLOYEE)
    eng1_tok = _login(isolated_client, "eng1@asperion.in", "TempUserPass123!")["access_token"]
    eng2_tok = _login(isolated_client, "eng2@asperion.in", "TempUserPass123!")["access_token"]

    me1 = isolated_client.get("/api/v1/auth/me", headers=_hdr(eng1_tok)).json()
    me2 = isolated_client.get("/api/v1/auth/me", headers=_hdr(eng2_tok)).json()
    assert me1["department"] == "Engineering"
    assert me1["team"] == "Platform Core"
    assert "hrms" not in me1["modules"]
    assert "hrms" in me2["modules"]

    # eng1 denied HRMS; eng2 allowed HRMS
    assert isolated_client.get("/api/v1/hrms/employees", headers=_hdr(eng1_tok)).status_code == 403
    assert isolated_client.get("/api/v1/hrms/employees", headers=_hdr(eng2_tok)).status_code == 200

    # Non-admin cannot access /admin/users
    assert isolated_client.get("/api/v1/admin/users", headers=_hdr(eng1_tok)).status_code == 403

    # Deactivation revokes active session & blocks login
    eng3_uid = next(u["user_uid"] for u in created_users if u["email"] == "eng3@asperion.in")
    eng3_tok = _login(isolated_client, "eng3@asperion.in", "TempUserPass123!")["access_token"]
    deact = isolated_client.patch(
        f"/api/v1/admin/users/{eng3_uid}",
        json={"is_active": False},
        headers=dir_hdr,
    )
    assert deact.status_code == 200
    assert deact.json()["is_active"] is False
    assert isolated_client.get("/api/v1/auth/me", headers=_hdr(eng3_tok)).status_code in (401, 403)
    assert isolated_client.post(
        "/api/v1/auth/login", json={"email": "eng3@asperion.in", "password": "TempUserPass123!"}
    ).status_code in (401, 403)

    # Reactivate + password reset invalidates old token & old password
    assert isolated_client.patch(
        f"/api/v1/admin/users/{eng3_uid}",
        json={"is_active": True},
        headers=dir_hdr,
    ).status_code == 200
    eng3_tok_before_reset = _login(isolated_client, "eng3@asperion.in", "TempUserPass123!")["access_token"]
    rp = isolated_client.post(
        f"/api/v1/admin/users/{eng3_uid}/reset-password",
        json={"new_password": "NewResetPass456!"},
        headers=dir_hdr,
    )
    assert rp.status_code == 200
    assert isolated_client.get("/api/v1/auth/me", headers=_hdr(eng3_tok_before_reset)).status_code == 401
    assert isolated_client.post(
        "/api/v1/auth/login", json={"email": "eng3@asperion.in", "password": "TempUserPass123!"}
    ).status_code == 401
    eng3_new = _login(isolated_client, "eng3@asperion.in", "NewResetPass456!")
    assert isolated_client.get("/api/v1/auth/me", headers=_hdr(eng3_new["access_token"])).status_code == 200

    # Logout revokes token
    assert isolated_client.post("/api/v1/auth/logout", headers=_hdr(eng3_new["access_token"])).status_code == 200
    assert isolated_client.get("/api/v1/auth/me", headers=_hdr(eng3_new["access_token"])).status_code == 401


def test_phase2_employee_management_and_isolation(isolated_client: TestClient):
    hr_tok = _login(isolated_client, "hr@asperion.in")["access_token"]
    hr_hdr = _hdr(hr_tok)

    emp_payload = {
        "emp_code": "ASP-EMP-901",
        "full_name": "Kiran Rao",
        "official_email": "kiran.rao@asperion.in",
        "phone": "+91-9880011223",
        "designation": "Senior Platform Engineer",
        "department": "Engineering",
        "employment_type": "FULL_TIME",
        "date_of_joining": str(date.today()),
        "reporting_manager": "PMO Delivery Lead",
        "work_location": "Horamavu HQ",
        "annual_ctc": 1800000.0,
    }
    create_emp = isolated_client.post("/api/v1/hrms/employees", json=emp_payload, headers=hr_hdr)
    assert create_emp.status_code == 200, create_emp.text
    emp_id = create_emp.json()["id"]

    prof = isolated_client.get(f"/api/v1/hrms/employees/{emp_id}/profile", headers=hr_hdr)
    assert prof.status_code == 200
    prof_data = prof.json()
    assert prof_data["employee"]["emp_code"] == "ASP-EMP-901"
    assert prof_data["salary_structure"]["annual_ctc"] == 1800000.0

    # Leave creation + HR approval
    leave_resp = isolated_client.post(
        "/api/v1/hrms/leaves",
        json={
            "employee_id": emp_id,
            "leave_type": "CASUAL_LEAVE",
            "start_date": "2026-12-10",
            "end_date": "2026-12-11",
            "total_days": 2.0,
            "reason": "Family event",
        },
        headers=hr_hdr,
    )
    assert leave_resp.status_code == 200, leave_resp.text
    leave_id = leave_resp.json()["id"]
    appr = isolated_client.patch(
        f"/api/v1/hrms/leaves/{leave_id}/status",
        json={"status": "APPROVED", "approved_by": "People Operations Lead"},
        headers=hr_hdr,
    )
    assert appr.status_code == 200
    assert appr.json()["status"] == "APPROVED"

    # External roles (Client & Vendor) must not access HRMS employees or payroll
    for ext_email in ("client@zenith.com", "vendor@nexuscables.in"):
        ext_tok = _login(isolated_client, ext_email)["access_token"]
        assert isolated_client.get("/api/v1/hrms/employees", headers=_hdr(ext_tok)).status_code == 403
        assert isolated_client.get("/api/v1/hrms/payroll-records", headers=_hdr(ext_tok)).status_code == 403


def test_phase4_to_9_teams_messaging_security_and_concurrency(isolated_client: TestClient):
    dir_tok = _login(isolated_client, "director@asperion.in")["access_token"]
    emp_tok = _login(isolated_client, "employee@asperion.in")["access_token"]
    hr_tok = _login(isolated_client, "hr@asperion.in")["access_token"]
    fin_tok = _login(isolated_client, "finance@asperion.in")["access_token"]
    client_tok = _login(isolated_client, "client@zenith.com")["access_token"]
    vendor_tok = _login(isolated_client, "vendor@nexuscables.in")["access_token"]

    # Unauthenticated access rejected
    assert isolated_client.get("/api/v1/communications/channels").status_code == 401
    # External roles and roles without 'teams' permission rejected from internal Teams
    assert isolated_client.get("/api/v1/communications/channels", headers=_hdr(client_tok)).status_code == 403
    assert isolated_client.get("/api/v1/communications/channels", headers=_hdr(vendor_tok)).status_code == 403
    assert isolated_client.get("/api/v1/communications/channels", headers=_hdr(fin_tok)).status_code == 403

    # Create channel
    ch_resp = isolated_client.post(
        "/api/v1/communications/channels",
        json={
            "name": "e2e-collab-guild",
            "display_name": "E2E Collaboration Guild",
            "description": "Cross-functional test channel",
            "channel_type": "PUBLIC_CHANNEL",
            "topic": "Verification",
        },
        headers=_hdr(dir_tok),
    )
    assert ch_resp.status_code == 200, ch_resp.text
    ch_id = ch_resp.json()["id"]

    # Sender-spoofing prevention: employee attempts to spoof director@asperion.in
    spoof_msg = isolated_client.post(
        f"/api/v1/communications/channels/{ch_id}/messages",
        json={
            "content": "Spoof attempt message",
            "sender_name": "Director Varadi Vijay",
            "sender_email": "director@asperion.in",
            "sender_role": "Director & Founder",
        },
        headers=_hdr(emp_tok),
    )
    assert spoof_msg.status_code == 200, spoof_msg.text
    msg_data = spoof_msg.json()
    assert msg_data["sender_email"] == "employee@asperion.in"
    assert msg_data["sender_email"] != "director@asperion.in"
    msg_id = msg_data["id"]

    # Threaded reply by HR Head (permitted on teams)
    reply = isolated_client.post(
        f"/api/v1/communications/channels/{ch_id}/messages",
        json={"content": "HR acknowledged", "parent_id": msg_id},
        headers=_hdr(hr_tok),
    )
    assert reply.status_code == 200
    assert reply.json()["parent_id"] == msg_id
    assert reply.json()["sender_email"] == "hr@asperion.in"

    # Reaction & Pin
    react = isolated_client.post(
        f"/api/v1/communications/messages/{msg_id}/reactions",
        json={"emoji": "👍", "user_name": "People Operations Lead"},
        headers=_hdr(hr_tok),
    )
    assert react.status_code == 200
    assert "👍" in react.json()["reactions"]

    pin = isolated_client.patch(f"/api/v1/communications/messages/{msg_id}/pin", headers=_hdr(dir_tok))
    assert pin.status_code == 200
    assert pin.json()["is_pinned"] is True

    # Presence spoofing prevention: HR Head (has 'edit' on teams) tries updating director's presence
    pres = isolated_client.patch(
        "/api/v1/communications/presence?user_email=director@asperion.in",
        json={"status": "OFFLINE", "status_message": "Spoofed"},
        headers=_hdr(hr_tok),
    )
    assert pres.status_code == 200
    assert pres.json()["email"] == "hr@asperion.in"

    # Employee (CREATE-only on teams) gets 403 on PATCH endpoints like /presence and /pin
    assert isolated_client.patch(
        "/api/v1/communications/presence",
        json={"status": "AWAY"},
        headers=_hdr(emp_tok),
    ).status_code == 403

    # Notifications endpoint works for internal users
    notif = isolated_client.get("/api/v1/internal-support/notifications", headers=_hdr(emp_tok))
    assert notif.status_code == 200

    # Concurrent multi-user login & message burst
    emails = ["director@asperion.in", "finance@asperion.in", "hr@asperion.in", "delivery@asperion.in", "soc@asperion.in"]

    def _login_task(em: str):
        r = isolated_client.post("/api/v1/auth/login", json={"email": em, "password": "TestMultiUserPass123!"})
        return r.status_code

    with ThreadPoolExecutor(max_workers=5) as pool:
        login_codes = list(pool.map(_login_task, emails * 2))
    assert all(code == 200 for code in login_codes)

    def _post_task(idx: int):
        r = isolated_client.post(
            f"/api/v1/communications/channels/{ch_id}/messages",
            json={"content": f"Concurrent burst msg #{idx}"},
            headers=_hdr(dir_tok),
        )
        return r.status_code

    with ThreadPoolExecutor(max_workers=5) as pool:
        post_codes = list(pool.map(_post_task, range(10)))
    assert all(code == 200 for code in post_codes)


def test_phase4_5_6_org_teams_acls_edits_and_attachments(isolated_client: TestClient):
    hr_tok = _login(isolated_client, "hr@asperion.in")["access_token"]
    emp_tok = _login(isolated_client, "employee@asperion.in")["access_token"]
    del_tok = _login(isolated_client, "delivery@asperion.in")["access_token"]
    dir_tok = _login(isolated_client, "director@asperion.in")["access_token"]
    hr_hdr = _hdr(hr_tok)
    emp_hdr = _hdr(emp_tok)
    del_hdr = _hdr(del_tok)
    dir_hdr = _hdr(dir_tok)

    # 1. Department, Designation, Team CRUD & Employee Transfer / Activity / Deactivate
    dept_r = isolated_client.post(
        "/api/v1/hrms/departments",
        json={"code": "PLAT", "name": "Platform Engineering", "description": "Core Platform"},
        headers=hr_hdr,
    )
    assert dept_r.status_code == 201, dept_r.text
    dept_id = dept_r.json()["id"]

    desig_r = isolated_client.post(
        "/api/v1/hrms/designations",
        json={"code": "SPE", "title": "Staff Platform Engineer", "department_name": "Platform Engineering", "grade_level": "L5"},
        headers=hr_hdr,
    )
    assert desig_r.status_code == 201, desig_r.text

    emp_r = isolated_client.post(
        "/api/v1/hrms/employees",
        json={
            "emp_code": "ASP-EMP-990",
            "full_name": "Meera Nair",
            "official_email": "meera.nair@asperion.in",
            "designation": "Staff Platform Engineer",
            "department": "Platform Engineering",
            "employment_type": "FULL_TIME",
            "date_of_joining": str(date.today()),
            "annual_ctc": 2200000.0,
        },
        headers=hr_hdr,
    )
    assert emp_r.status_code == 200, emp_r.text
    emp_id = emp_r.json()["id"]

    team_r = isolated_client.post(
        "/api/v1/hrms/teams",
        json={
            "code": "CORE-API",
            "name": "Core API Guild",
            "department_id": dept_id,
            "department_name": "Platform Engineering",
            "leader_employee_id": emp_id,
        },
        headers=hr_hdr,
    )
    assert team_r.status_code == 201, team_r.text
    team_id = team_r.json()["id"]
    assert len(isolated_client.get(f"/api/v1/hrms/teams/{team_id}/members", headers=hr_hdr).json()) == 1

    # Search, Transfer & Activity Log
    search_r = isolated_client.get("/api/v1/hrms/employees/search?q=Meera", headers=hr_hdr)
    assert search_r.status_code == 200 and len(search_r.json()) == 1

    xfer = isolated_client.post(
        f"/api/v1/hrms/employees/{emp_id}/transfer",
        json={"department": "Cloud & SecOps", "designation": "Principal Architect", "reason": "Promotion"},
        headers=hr_hdr,
    )
    assert xfer.status_code == 200
    act = isolated_client.get(f"/api/v1/hrms/employees/{emp_id}/activity", headers=hr_hdr).json()
    assert any(a["action"] == "TRANSFERRED" for a in act)

    dept_rep = isolated_client.get("/api/v1/hrms/reports/departments", headers=hr_hdr)
    assert dept_rep.status_code == 200 and len(dept_rep.json()) >= 1

    deact = isolated_client.post(
        f"/api/v1/hrms/employees/{emp_id}/deactivate",
        json={"reason": "Test separation", "status": "Separated"},
        headers=hr_hdr,
    )
    assert deact.status_code == 200 and deact.json()["employment_status"] == "Separated"

    # 2. Private Channel ACLs & Group Member Add/Remove
    priv_r = isolated_client.post(
        "/api/v1/communications/channels",
        json={
            "name": "hr-emp-private",
            "display_name": "HR & Employee Private",
            "channel_type": "PRIVATE_CHANNEL",
            "member_emails": ["employee@asperion.in"],
        },
        headers=hr_hdr,
    )
    assert priv_r.status_code == 200, priv_r.text
    priv_id = priv_r.json()["id"]

    # Delivery Lead (non-member) blocked from private channel
    assert isolated_client.get(f"/api/v1/communications/channels/{priv_id}/messages", headers=del_hdr).status_code == 403
    assert isolated_client.post(
        f"/api/v1/communications/channels/{priv_id}/messages",
        json={"content": "Intrusion"},
        headers=del_hdr,
    ).status_code == 403

    # Add Delivery Lead -> allowed; Director removes -> blocked again (HR_HEAD lacks 'delete' action on teams)
    assert isolated_client.post(
        f"/api/v1/communications/channels/{priv_id}/members",
        json={"user_email": "delivery@asperion.in", "role": "MEMBER"},
        headers=hr_hdr,
    ).status_code == 201
    assert isolated_client.get(f"/api/v1/communications/channels/{priv_id}/messages", headers=del_hdr).status_code == 200
    assert isolated_client.delete(
        f"/api/v1/communications/channels/{priv_id}/members/delivery@asperion.in",
        headers=dir_hdr,
    ).status_code == 200
    assert isolated_client.get(f"/api/v1/communications/channels/{priv_id}/messages", headers=del_hdr).status_code == 403

    # 3. Direct Message 1:1 & Read Receipts
    dm_r = isolated_client.post(
        "/api/v1/communications/channels/dm",
        json={"target_email": "hr@asperion.in"},
        headers=emp_hdr,
    )
    assert dm_r.status_code == 200, dm_r.text
    dm_id = dm_r.json()["id"]
    assert isolated_client.get(f"/api/v1/communications/channels/{dm_id}/messages", headers=del_hdr).status_code == 403

    m_r = isolated_client.post(
        f"/api/v1/communications/channels/{dm_id}/messages",
        json={"content": "Hello Employee, secret DM"},
        headers=hr_hdr,
    )
    assert m_r.status_code == 200
    m_id = m_r.json()["id"]

    # Ownership check on edit (Delivery Lead non-member & non-author gets 403; HR author with EDIT succeeds)
    assert isolated_client.patch(
        f"/api/v1/communications/messages/{m_id}",
        json={"content": "Tampered"},
        headers=del_hdr,
    ).status_code == 403
    edited = isolated_client.patch(
        f"/api/v1/communications/messages/{m_id}",
        json={"content": "Hello Employee, edited DM"},
        headers=hr_hdr,
    )
    assert edited.status_code == 200 and edited.json()["is_edited"] is True

    # Search & Read receipt
    srch = isolated_client.get(f"/api/v1/communications/messages/search?q=edited&channel_id={dm_id}", headers=hr_hdr)
    assert srch.status_code == 200 and len(srch.json()) == 1
    assert isolated_client.post(f"/api/v1/communications/channels/{dm_id}/read", headers=hr_hdr).status_code == 200

    # 4. Secure File Attachment Upload & Download ACL
    bad_up = isolated_client.post(
        f"/api/v1/communications/channels/{dm_id}/attachments",
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
        headers=emp_hdr,
    )
    assert bad_up.status_code == 400

    good_up = isolated_client.post(
        f"/api/v1/communications/channels/{dm_id}/attachments",
        files={"file": ("policy.txt", b"Asperion Policy v1", "text/plain")},
        headers=emp_hdr,
    )
    assert good_up.status_code == 200, good_up.text
    att_id = good_up.json()["id"]
    assert isolated_client.get(f"/api/v1/communications/attachments/{att_id}/download", headers=hr_hdr).status_code == 200
    assert isolated_client.get(f"/api/v1/communications/attachments/{att_id}/download", headers=del_hdr).status_code == 403

    # Soft delete message (Director has 'delete' action on teams)
    del_m = isolated_client.delete(f"/api/v1/communications/messages/{m_id}", headers=dir_hdr)
    assert del_m.status_code == 200 and del_m.json()["status"] == "deleted"

    # 5. Legacy _resolve_actor & X-User-Email header removed
    assert isolated_client.patch(
        "/api/v1/internal-support/tickets/1",
        json={"status": "Resolved"},
        headers={"X-User-Email": "director@asperion.in"},
    ).status_code == 401
