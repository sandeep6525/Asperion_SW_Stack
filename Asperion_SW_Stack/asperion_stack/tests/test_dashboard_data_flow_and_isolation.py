"""
Comprehensive 8-role data-flow, SQL accuracy, chart validation, and portal isolation tests.
Uses read-only SQL cross-checks against the live session and an isolated temporary SQLite DB
for empty-data/filter tests so asperion.db is never contaminated.
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func
from sqlalchemy.orm import sessionmaker

from app.main import app
from app.database import Base, SessionLocal, get_db
from app.core.security import seed_default_users
from app.models.finance import Invoice, APBill, PurchaseOrder, CashFlowEntry
from app.models.hrms import Employee, SalaryStructure
from app.models.pmo import Project
from app.models.cybersecurity import SecurityIncident
from app.models.procurement import Vendor, GoodsReceivedNote


ROLE_ACCOUNTS = {
    "DIRECTOR": ("director@asperion.in", "Password123!", "dashboard"),
    "FINANCE_HEAD": ("finance@asperion.in", "Password123!", "finance-workbench"),
    "HR_HEAD": ("hr@asperion.in", "Password123!", "hrms"),
    "DELIVERY_HEAD": ("delivery@asperion.in", "Password123!", "pmo"),
    "SOC_LEAD": ("soc@asperion.in", "Password123!", "secops"),
    "EMPLOYEE": ("employee@asperion.in", "Password123!", "portal-employee"),
    "CLIENT": ("client@zenith.com", "Password123!", "portal-client"),
    "VENDOR": ("vendor@nexuscables.in", "Password123!", "portal-vendor"),
}


@pytest.fixture()
def db_session():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _login(client: TestClient, role: str) -> str:
    email, password, expected_mod = ROLE_ACCOUNTS[role]
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, f"Login failed for {role}: {res.text}"
    body = res.json()
    assert body["role"] == role
    assert body["default_module"] == expected_mod
    return body["access_token"]


def test_all_8_roles_dashboard_and_unauthorized_403():
    with TestClient(app) as client:
        tokens = {role: _login(client, role) for role in ROLE_ACCOUNTS}

        # DIRECTOR has enterprise-wide access
        r_dir = client.get("/api/v1/dashboard/overview", headers={"Authorization": f"Bearer {tokens['DIRECTOR']}"})
        assert r_dir.status_code == 200

        # FINANCE_HEAD: allowed finance & analytics, denied HRMS & SecOps
        h_fin = {"Authorization": f"Bearer {tokens['FINANCE_HEAD']}"}
        assert client.get("/api/v1/analytics/financial-charts", headers=h_fin).status_code == 200
        assert client.get("/api/v1/finance/invoices", headers=h_fin).status_code == 200
        assert client.get("/api/v1/hrms/employees", headers=h_fin).status_code == 403
        assert client.get("/api/v1/cybersecurity/incidents", headers=h_fin).status_code == 403

        # HR_HEAD: allowed HRMS, denied finance & SecOps
        h_hr = {"Authorization": f"Bearer {tokens['HR_HEAD']}"}
        assert client.get("/api/v1/hrms/employees", headers=h_hr).status_code == 200
        assert client.get("/api/v1/finance/invoices", headers=h_hr).status_code == 403
        assert client.get("/api/v1/cybersecurity/incidents", headers=h_hr).status_code == 403

        # DELIVERY_HEAD: allowed PMO, denied finance & HRMS
        h_pmo = {"Authorization": f"Bearer {tokens['DELIVERY_HEAD']}"}
        assert client.get("/api/v1/pmo/projects", headers=h_pmo).status_code == 200
        assert client.get("/api/v1/finance/invoices", headers=h_pmo).status_code == 403
        assert client.get("/api/v1/hrms/employees", headers=h_pmo).status_code == 403

        # SOC_LEAD: allowed SecOps, denied finance & HRMS
        h_soc = {"Authorization": f"Bearer {tokens['SOC_LEAD']}"}
        assert client.get("/api/v1/cybersecurity/incidents", headers=h_soc).status_code == 200
        assert client.get("/api/v1/finance/invoices", headers=h_soc).status_code == 403
        assert client.get("/api/v1/hrms/employees", headers=h_soc).status_code == 403

        # External & Employee portals: denied internal executive dashboards
        for role in ("EMPLOYEE", "CLIENT", "VENDOR"):
            h_ext = {"Authorization": f"Bearer {tokens[role]}"}
            assert client.get("/api/v1/dashboard/overview", headers=h_ext).status_code == 403
            assert client.get("/api/v1/analytics/financial-charts", headers=h_ext).status_code == 403


def test_dashboard_and_charts_match_sql_truth(db_session):
    with TestClient(app) as client:
        tok = _login(client, "DIRECTOR")
        headers = {"Authorization": f"Bearer {tok}"}

        # 1. Dashboard overview vs independent SQL
        ov = client.get("/api/v1/dashboard/overview", headers=headers).json()
        kpis = ov["kpis"]

        sql_invoiced = float(db_session.query(func.coalesce(func.sum(Invoice.total_invoice_value), 0.0)).scalar() or 0.0)
        sql_received = float(db_session.query(func.coalesce(func.sum(Invoice.amount_received), 0.0)).scalar() or 0.0)
        sql_ar = float(db_session.query(func.coalesce(func.sum(Invoice.outstanding_balance), 0.0)).scalar() or 0.0)
        sql_ap = float(
            db_session.query(func.coalesce(func.sum(APBill.net_payable), 0.0))
            .filter(APBill.approval_status != "Paid")
            .scalar() or 0.0
        )
        sql_active_emp = db_session.query(Employee).filter(Employee.employment_status == "Active").count()
        sql_active_proj = db_session.query(Project).filter(Project.status.in_(["In Progress", "Planning"])).count()
        sql_open_inc = db_session.query(SecurityIncident).filter(SecurityIncident.status.notin_(["Closed", "Recovered"])).count()

        assert abs(kpis["financials"]["total_invoiced_inr"] - sql_invoiced) < 0.01
        assert abs(kpis["financials"]["collections_received_inr"] - sql_received) < 0.01
        assert abs(kpis["financials"]["accounts_receivable_outstanding_inr"] - sql_ar) < 0.01
        assert abs(kpis["financials"]["accounts_payable_due_inr"] - sql_ap) < 0.01
        assert kpis["people_hrms"]["active_headcount"] == sql_active_emp
        assert kpis["delivery_pmo"]["active_projects"] == sql_active_proj
        assert kpis["secops"]["active_security_incidents"] == sql_open_inc

        # 2. Financial charts AR/AP aging totals match SQL outstanding AR and unpaid AP
        fin_ch = client.get("/api/v1/analytics/financial-charts", headers=headers).json()
        ar_sum = sum(fin_ch["aging_analysis"]["accounts_receivable"])
        ap_sum = sum(fin_ch["aging_analysis"]["accounts_payable"])
        assert abs(ar_sum - sql_ar) < 1.0
        assert abs(ap_sum - sql_ap) < 1.0

        # 3. Talent charts active headcount matches SQL
        tal_ch = client.get("/api/v1/analytics/talent-charts", headers=headers).json()
        assert sum(tal_ch["department_headcount"]["counts"]) == sql_active_emp

        # 4. SecOps charts incident count matches SQL
        sec_ch = client.get("/api/v1/analytics/secops-charts", headers=headers).json()
        sql_total_inc = db_session.query(SecurityIncident).count()
        assert sec_ch["certin_sla_status"]["total_incidents_recorded"] == sql_total_inc


def test_portal_deep_link_isolation_and_spoof_protection(db_session):
    with TestClient(app) as client:
        tok_emp = _login(client, "EMPLOYEE")
        tok_cli = _login(client, "CLIENT")
        tok_ven = _login(client, "VENDOR")
        tok_fin = _login(client, "FINANCE_HEAD")

        # Employee cannot view another employee's ID card HTML
        r_emp_other = client.get(
            "/api/v1/portals/employee/id-card-html?emp_code=ADT-EMP-999",
            headers={"Authorization": f"Bearer {tok_emp}"},
        )
        assert r_emp_other.status_code == 403

        # Client cannot view another client's Statement of Account
        r_cli_other = client.get(
            "/api/v1/portals/client/statement-of-account?client_name=Other%20Corp",
            headers={"Authorization": f"Bearer {tok_cli}"},
        )
        assert r_cli_other.status_code == 403

        # Client cannot view another client's invoice HTML if one exists
        other_inv = db_session.query(Invoice).filter(~Invoice.customer_name.ilike("%Zenith%")).first()
        if other_inv:
            r_inv = client.get(
                f"/api/v1/portals/client/invoices/{other_inv.id}/html",
                headers={"Authorization": f"Bearer {tok_cli}"},
            )
            assert r_inv.status_code == 403

        # Vendor cannot view another vendor's PO document if one exists
        other_po = db_session.query(PurchaseOrder).filter(~PurchaseOrder.vendor_name.ilike("%Nexus%")).first()
        if other_po:
            r_po = client.get(
                f"/api/v1/portals/vendor/po/document?po_number={other_po.po_number}",
                headers={"Authorization": f"Bearer {tok_ven}"},
            )
            assert r_po.status_code == 403

        # Spoofing X-User-Email as director while authenticated as FINANCE_HEAD must not bypass JWT actor or granular export action
        r_exp = client.get(
            "/api/v1/analytics/export-report?format=json",
            headers={"Authorization": f"Bearer {tok_fin}", "X-User-Email": "director@asperion.in"},
        )
        assert r_exp.status_code == 403

        # Conversely, DIRECTOR with spoofed X-User-Email=finance@asperion.in still resolves as DIRECTOR from JWT
        tok_dir = _login(client, "DIRECTOR")
        r_dir_exp = client.get(
            "/api/v1/analytics/export-report?format=json",
            headers={"Authorization": f"Bearer {tok_dir}", "X-User-Email": "finance@asperion.in"},
        )
        assert r_dir_exp.status_code == 200
        assert r_dir_exp.json()["exported_by"]["role"] == "DIRECTOR"


def test_empty_database_charts_do_not_fabricate_data(tmp_path):
    empty_db_path = tmp_path / "empty_test.db"
    engine = create_engine(f"sqlite:///{empty_db_path}", connect_args={"check_same_thread": False})
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    empty_pw = "EmptyChartFixture#2026!"
    s = TestingSession()
    seed_default_users(s, seed_password=empty_pw)
    s.close()

    def _override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db
    try:
        with TestClient(app) as client:
            r_login = client.post("/api/v1/auth/login", json={"email": "director@asperion.in", "password": empty_pw})
            assert r_login.status_code == 200, r_login.text
            tok = r_login.json()["access_token"]
            headers = {"Authorization": f"Bearer {tok}"}

            fin = client.get("/api/v1/analytics/financial-charts", headers=headers).json()
            assert len(fin["cashflow_time_series"]["labels"]) == 13
            assert sum(fin["cashflow_time_series"]["inflows"]) == 0.0
            assert sum(fin["cashflow_time_series"]["outflows"]) == 0.0
            assert sum(fin["aging_analysis"]["accounts_receivable"]) == 0.0
            assert sum(fin["aging_analysis"]["accounts_payable"]) == 0.0

            tal = client.get("/api/v1/analytics/talent-charts", headers=headers).json()
            assert tal["department_headcount"]["labels"] == []
            assert tal["department_headcount"]["counts"] == []
            assert tal["ctc_components_breakdown"]["labels"] == []

            sec = client.get("/api/v1/analytics/secops-charts", headers=headers).json()
            assert sum(sec["threat_vectors"]["counts"]) == 0
            assert sec["certin_sla_status"]["total_incidents_recorded"] == 0
            assert sec["iam_security_posture"]["total_credentials"] == 0
    finally:
        app.dependency_overrides.pop(get_db, None)
        engine.dispose()
