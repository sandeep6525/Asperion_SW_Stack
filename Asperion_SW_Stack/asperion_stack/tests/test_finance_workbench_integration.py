"""
End-to-end integration tests for the Finance Workbench (CFO Edition) module
integrated into Asperion Enterprise OS via FastAPI proxy -> isolated Finance HTTP service.
"""
import json
import tempfile
import threading
from http.server import HTTPServer
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app


@pytest.fixture(scope="module")
def finance_sidecar():
    import app.finance_engine.server as fin_server
    from app.finance_engine.store import initialize

    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmpdir:
        db_path = str(Path(tmpdir) / "test_finance_workbench.db")
        orig_db = fin_server.DB
        orig_root = fin_server.ROOT
        orig_url = settings.FINANCE_SERVICE_URL

        fin_server.DB = db_path
        fin_server.ROOT = Path(__file__).resolve().parents[1] / "app" / "finance_data"
        initialize(db_path)

        server = HTTPServer(("127.0.0.1", 0), fin_server.Handler)
        server.users = {
            "asperion-admin": {"token": settings.FINANCE_ADMIN_TOKEN, "role": "admin"},
            "asperion-approver": {"token": settings.FINANCE_APPROVER_TOKEN, "role": "approver"},
            "asperion-analyst": {"token": settings.FINANCE_ANALYST_TOKEN, "role": "analyst"},
            "asperion-founder": {"token": settings.FINANCE_FOUNDER_TOKEN, "role": "founder"},
            "asperion-viewer": {"token": settings.FINANCE_VIEWER_TOKEN, "role": "viewer"},
        }
        port = server.server_port
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()

        settings.FINANCE_SERVICE_URL = f"http://127.0.0.1:{port}"
        try:
            yield f"http://127.0.0.1:{port}"
        finally:
            server.shutdown()
            server.server_close()
            fin_server.DB = orig_db
            fin_server.ROOT = orig_root
            settings.FINANCE_SERVICE_URL = orig_url


@pytest.fixture(scope="module")
def client(finance_sidecar):
    return TestClient(app)


def _auth_header(client, email: str) -> dict:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": "Password123!"})
    assert resp.status_code == 200, resp.text
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_rbac_and_token_isolation(client):
    # Director -> admin
    r_dir = client.get("/api/v1/finance-workbench/actor", headers=_auth_header(client, "director@asperion.in"))
    assert r_dir.status_code == 200
    assert r_dir.json()["finance_role"] == "admin"

    # Finance Head -> approver
    r_fin = client.get("/api/v1/finance-workbench/actor", headers=_auth_header(client, "finance@asperion.in"))
    assert r_fin.status_code == 200
    assert r_fin.json()["finance_role"] == "approver"

    # Delivery Head -> 403 on finance-workbench (RBAC enforced)
    r_del = client.get("/api/v1/finance-workbench/actor", headers=_auth_header(client, "delivery@asperion.in"))
    assert r_del.status_code == 403

    # Employee -> 403 on finance-workbench (RBAC enforced)
    r_emp = client.get("/api/v1/finance-workbench/actor", headers=_auth_header(client, "employee@asperion.in"))
    assert r_emp.status_code == 403

    # External client -> 403 Forbidden
    r_ext = client.get("/api/v1/finance-workbench/state", headers=_auth_header(client, "client@zenith.com"))
    assert r_ext.status_code == 403

    # State endpoint must NEVER leak Bearer tokens or demo passwords
    r_state = client.get("/api/v1/finance-workbench/state", headers=_auth_header(client, "director@asperion.in"))
    assert r_state.status_code == 200
    raw_text = json.dumps(r_state.json())
    assert settings.FINANCE_ADMIN_TOKEN not in raw_text
    assert settings.FINANCE_APPROVER_TOKEN not in raw_text
    assert "demo_password" not in raw_text


def test_double_entry_and_idempotency(client):
    # Unbalanced journal must fail with 400
    bad = client.post(
        "/api/v1/finance-workbench/journals",
        headers=_auth_header(client, "director@asperion.in"),
        json={
            "reference": "TEST-UNBAL-001",
            "day": "2026-12-01",
            "entity": "Asperion",
            "segment": "Corporate",
            "memo": "Unbalanced test",
            "lines": [
                {"account": "1000", "debit": 500, "credit": 0},
                {"account": "4000", "debit": 0, "credit": 400},
            ],
        },
    )
    assert bad.status_code == 400

    # Balanced journal succeeds
    payload = {
        "reference": "TEST-BAL-001",
        "day": "2026-12-01",
        "entity": "Asperion",
        "segment": "Corporate",
        "memo": "Balanced SaaS receipt",
        "lines": [
            {"account": "1000", "debit": 11800, "credit": 0},
            {"account": "4000", "debit": 0, "credit": 10000},
            {"account": "2210", "debit": 0, "credit": 1800},
        ],
    }
    ok = client.post(
        "/api/v1/finance-workbench/journals",
        headers=_auth_header(client, "director@asperion.in"),
        json=payload,
    )
    assert ok.status_code == 200

    # Duplicate idempotent reference must be rejected
    dup = client.post(
        "/api/v1/finance-workbench/journals",
        headers=_auth_header(client, "director@asperion.in"),
        json=payload,
    )
    assert dup.status_code == 400


def test_maker_checker_workflow(client):
    # Finance Head creates a draft bill record
    created = client.post(
        "/api/v1/finance-workbench/records/bill",
        headers=_auth_header(client, "finance@asperion.in"),
        json={"title": "Cloud Hosting Dec", "owner": "Finance Head", "party": "AWS India", "amount": 45000, "day": "2026-12-01"},
    )
    assert created.status_code == 200
    rec = created.json()
    rec_id = rec["id"]

    # Finance Head submits draft
    sub = client.post(
        f"/api/v1/finance-workbench/transition/{rec_id}",
        headers=_auth_header(client, "finance@asperion.in"),
        json={"version": rec.get("version", 1), "status": "submitted"},
    )
    assert sub.status_code == 200
    sub_rec = sub.json()

    # Delivery Head cannot access Finance Workbench (403)
    bad_app = client.post(
        f"/api/v1/finance-workbench/transition/{rec_id}",
        headers=_auth_header(client, "delivery@asperion.in"),
        json={"version": sub_rec.get("version", 2), "status": "approved"},
    )
    assert bad_app.status_code == 403

    # Director (admin) approves (maker != checker)
    app_res = client.post(
        f"/api/v1/finance-workbench/transition/{rec_id}",
        headers=_auth_header(client, "director@asperion.in"),
        json={"version": sub_rec.get("version", 2), "status": "approved"},
    )
    assert app_res.status_code == 200
    assert app_res.json()["status"] == "approved"


def test_cfo_engine_period_lock_audit_and_exports(client):
    # Viewer cannot close period
    v_close = client.post(
        "/api/v1/finance-workbench/close",
        headers=_auth_header(client, "employee@asperion.in"),
        json={"period": "2026-11"},
    )
    assert v_close.status_code == 403

    # Director can close period
    d_close = client.post(
        "/api/v1/finance-workbench/close",
        headers=_auth_header(client, "director@asperion.in"),
        json={"period": "2026-11"},
    )
    assert d_close.status_code == 200

    # Posting into closed period fails
    closed_post = client.post(
        "/api/v1/finance-workbench/journals",
        headers=_auth_header(client, "director@asperion.in"),
        json={
            "reference": "TEST-CLOSED-001",
            "day": "2026-11-15",
            "entity": "Asperion",
            "segment": "Corporate",
            "memo": "Closed month attempt",
            "lines": [
                {"account": "1000", "debit": 100, "credit": 0},
                {"account": "4000", "debit": 0, "credit": 100},
            ],
        },
    )
    assert closed_post.status_code == 400

    # CFO calculation engine (using cfo_examples['cfo-treasury'])
    state_res = client.get(
        "/api/v1/finance-workbench/state",
        headers=_auth_header(client, "finance@asperion.in"),
    )
    assert state_res.status_code == 200
    treasury_input = state_res.json()["cfo_examples"]["cfo-treasury"]

    calc = client.post(
        "/api/v1/finance-workbench/calculate/cfo-treasury",
        headers=_auth_header(client, "finance@asperion.in"),
        json=treasury_input,
    )
    assert calc.status_code == 200
    assert "rows" in calc.json() and "lowest_cash" in calc.json()

    # Audit chain verification
    verify = client.get(
        "/api/v1/finance-workbench/audit/verify",
        headers=_auth_header(client, "director@asperion.in"),
    )
    assert verify.status_code == 200
    assert verify.json()["verified"] is True

    # Trial balance CSV export
    csv_res = client.get(
        "/api/v1/finance-workbench/export",
        headers=_auth_header(client, "director@asperion.in"),
    )
    assert csv_res.status_code == 200
    assert "Account" in csv_res.text or "1000" in csv_res.text


def test_all_25_menu_endpoints_work(client):
    """Verify every backend endpoint used across the 25 Finance Workbench menus."""
    headers = _auth_header(client, "director@asperion.in")
    get_routes = [
        "/api/v1/finance-workbench/health",
        "/api/v1/finance-workbench/state",
        "/api/v1/finance-workbench/cfa-metrics",
        "/api/v1/finance-workbench/tax/hub",
        "/api/v1/finance-workbench/controls/hub",
        "/api/v1/finance-workbench/architectures-and-strategies",
        "/api/v1/finance-workbench/integration-matrix",
        "/api/v1/finance-workbench/ai-economics/analytics",
        "/api/v1/finance-workbench/batch-operations/summary",
        "/api/v1/finance-workbench/security/audit-summary",
        "/api/v1/finance-workbench/gateways",
        "/api/v1/finance-workbench/gateway/transactions",
        "/api/v1/finance-workbench/segments",
        "/api/v1/finance-workbench/connectors",
        "/api/v1/finance-workbench/audit",
        "/api/v1/finance-workbench/audit/verify",
        "/api/v1/finance-workbench/openapi.json",
    ]
    for route in get_routes:
        res = client.get(route, headers=headers)
        assert res.status_code == 200, f"{route} returned {res.status_code}: {res.text}"
