"""
Regression Tests for Priority 1 & Priority 2 Security Remediation:
- SEC-001: All 9 /api/v1/developer-platform/* endpoints
- SEC-002: All 4 /api/v1/system/* endpoints
- SEC-003: CORS explicit origin allowlist (trusted vs untrusted)
- SEC-004: Production secret enforcement & no hardcoded Password123! in seed config
"""
from datetime import date, timedelta
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.main import app
from app.database import Base, get_db
from app.config import _resolve_secret
from app.core.security import DEFAULT_SEED_USERS, seed_default_users, create_access_token
from app.models.auth import UserAccount

TEST_PW = "RemediatedTest#2026!"


@pytest.fixture()
def sec_client(tmp_path, monkeypatch):
    db_path = tmp_path / "sec_remediation.db"
    engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    db = TestingSession()
    seed_default_users(db, seed_password=TEST_PW)
    db.close()

    monkeypatch.setattr("app.main.SessionLocal", TestingSession)

    def _override_get_db():
        s = TestingSession()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override_get_db
    try:
        with TestClient(app) as client:
            yield client, TestingSession
    finally:
        app.dependency_overrides.pop(get_db, None)
        engine.dispose()


def _login_headers(client: TestClient, email: str) -> dict:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": TEST_PW})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_sec001_all_9_developer_platform_endpoints(sec_client):
    client, _ = sec_client
    h_dir = _login_headers(client, "director@asperion.in")
    h_fin = _login_headers(client, "finance@asperion.in")
    h_hr = _login_headers(client, "hr@asperion.in")
    h_emp = _login_headers(client, "employee@asperion.in")
    h_cli = _login_headers(client, "client@zenith.com")
    h_ven = _login_headers(client, "vendor@nexuscables.in")

    expired_tok, _, _ = create_access_token("USR-DIR-001", "director@asperion.in", "DIRECTOR", 1, expires_minutes=-5)
    h_exp = {"Authorization": f"Bearer {expired_tok}"}
    h_bad = {"Authorization": "Bearer forged.token.value"}

    # 1. Unauthenticated / invalid / expired -> 401 across all 9 endpoints
    endpoints = [
        ("GET", "/api/v1/developer-platform/overview"),
        ("GET", "/api/v1/developer-platform/accounts"),
        ("POST", "/api/v1/developer-platform/accounts"),
        ("GET", "/api/v1/developer-platform/secrets"),
        ("POST", "/api/v1/developer-platform/secrets"),
        ("PATCH", "/api/v1/developer-platform/secrets/1/rotate"),
        ("GET", "/api/v1/developer-platform/tax-challans"),
        ("POST", "/api/v1/developer-platform/tax-challans"),
        ("GET", "/api/v1/developer-platform/tax-summary"),
    ]
    for m, p in endpoints:
        assert client.request(m, p).status_code == 401
        assert client.request(m, p, headers=h_exp).status_code == 401
        assert client.request(m, p, headers=h_bad).status_code == 401

    # 2. Unauthorized roles -> 403 on all 9 endpoints
    for h_unauth in (h_hr, h_emp, h_cli, h_ven):
        for m, p in endpoints:
            assert client.request(m, p, headers=h_unauth).status_code == 403, f"Expected 403 on {m} {p}"

    # 3. FINANCE_HEAD: allowed tax endpoints, denied secrets & accounts -> 403
    assert client.get("/api/v1/developer-platform/tax-challans", headers=h_fin).status_code == 200
    assert client.get("/api/v1/developer-platform/tax-summary", headers=h_fin).status_code == 200
    assert client.get("/api/v1/developer-platform/secrets", headers=h_fin).status_code == 403
    assert client.patch("/api/v1/developer-platform/secrets/1/rotate", headers=h_fin).status_code == 403
    assert client.get("/api/v1/developer-platform/accounts", headers=h_fin).status_code == 403

    # 4. DIRECTOR (SuperAdmin): authorized CRUD + secret rotation
    assert client.get("/api/v1/developer-platform/overview", headers=h_dir).status_code == 200
    acc_res = client.post(
        "/api/v1/developer-platform/accounts",
        headers=h_dir,
        json={
            "account_code": "DEV-ACC-01",
            "platform_name": "GitHub",
            "admin_email": "director@asperion.in",
            "verification_status": "Verified Organization",
        },
    )
    assert acc_res.status_code == 201, acc_res.text
    assert client.get("/api/v1/developer-platform/accounts", headers=h_dir).status_code == 200

    sec_res = client.post(
        "/api/v1/developer-platform/secrets",
        headers=h_dir,
        json={
            "secret_code": "SEC-ENV-01",
            "secret_name": "KMS_ROOT",
            "target_environment": "Production",
            "platform": "AWS",
            "sha256_fingerprint": "abc123",
            "next_rotation_due": str(date.today() + timedelta(days=90)),
        },
    )
    assert sec_res.status_code == 201, sec_res.text
    sid = sec_res.json()["id"]
    assert client.get("/api/v1/developer-platform/secrets", headers=h_dir).status_code == 200
    assert client.patch(f"/api/v1/developer-platform/secrets/{sid}/rotate", headers=h_dir).status_code == 200

    ch_res = client.post(
        "/api/v1/developer-platform/tax-challans",
        headers=h_fin,
        json={
            "challan_code": "CHL-SEC-01",
            "filing_type": "TDS 26Q",
            "statutory_authority": "Income Tax India",
            "tax_period": "Q3-2026",
            "statutory_due_date": str(date.today() + timedelta(days=15)),
            "tax_amount_paid": 25000.0,
        },
    )
    assert ch_res.status_code == 201, ch_res.text


def test_sec002_all_4_system_endpoints(sec_client):
    client, _ = sec_client
    h_dir = _login_headers(client, "director@asperion.in")
    h_soc = _login_headers(client, "soc@asperion.in")
    h_fin = _login_headers(client, "finance@asperion.in")
    h_emp = _login_headers(client, "employee@asperion.in")
    h_cli = _login_headers(client, "client@zenith.com")
    h_ven = _login_headers(client, "vendor@nexuscables.in")

    sys_eps = [
        ("GET", "/api/v1/system/health-status"),
        ("POST", "/api/v1/system/trigger-self-heal"),
        ("POST", "/api/v1/system/autoupdate/toggle?enable=false"),
        ("POST", "/api/v1/system/sync-all"),
    ]
    for m, p in sys_eps:
        assert client.request(m, p).status_code == 401
        for h_unauth in (h_fin, h_emp, h_cli, h_ven):
            assert client.request(m, p, headers=h_unauth).status_code == 403

    # SOC_LEAD can read health-status, cannot invoke admin mutations
    assert client.get("/api/v1/system/health-status", headers=h_soc).status_code == 200
    assert client.post("/api/v1/system/trigger-self-heal", headers=h_soc).status_code == 403
    assert client.post("/api/v1/system/autoupdate/toggle?enable=false", headers=h_soc).status_code == 403
    assert client.post("/api/v1/system/sync-all", headers=h_soc).status_code == 403

    # DIRECTOR (SuperAdmin) can invoke all 4
    for m, p in sys_eps:
        assert client.request(m, p, headers=h_dir).status_code == 200


def test_sec003_cors_trusted_vs_untrusted_origins(sec_client):
    client, _ = sec_client
    r_ok = client.options(
        "/api/v1/auth/login",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"},
    )
    assert r_ok.headers.get("access-control-allow-origin") == "http://localhost:5173"

    r_bad = client.options(
        "/api/v1/auth/login",
        headers={"Origin": "https://evil.untrusted.example", "Access-Control-Request-Method": "POST"},
    )
    assert "access-control-allow-origin" not in r_bad.headers


def test_sec004_secret_management_and_no_hardcoded_seed_passwords(monkeypatch, tmp_path):
    # 1. No hardcoded 'password' or 'Password123!' in DEFAULT_SEED_USERS
    for u in DEFAULT_SEED_USERS:
        assert "password" not in u

    # 2. Production mode rejects missing or weak secrets
    import app.config as cfg
    monkeypatch.setattr(cfg, "_IS_PROD", True)
    monkeypatch.delenv("SECRET_KEY", raising=False)
    with pytest.raises(RuntimeError):
        _resolve_secret("SECRET_KEY", min_len=32)

    monkeypatch.setenv("SECRET_KEY", "dev-weak-change-in-prod-1234567890123456")
    with pytest.raises(RuntimeError):
        _resolve_secret("SECRET_KEY", min_len=32)

    # 3. Production seed_default_users skips weak/missing ASPERION_SEED_PASSWORD
    db_path = tmp_path / "prod_seed_check.db"
    engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    monkeypatch.setattr(cfg.settings, "ENVIRONMENT", "production")
    monkeypatch.delenv("ASPERION_SEED_PASSWORD", raising=False)
    db = TestingSession()
    seed_default_users(db)
    assert db.query(UserAccount).count() == 0
    db.close()
    engine.dispose()
