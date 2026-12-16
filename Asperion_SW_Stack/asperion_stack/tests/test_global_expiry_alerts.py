"""
Isolated QA suite for Global Expiry Alert & Renewal Management System.
Uses StaticPool in-memory SQLite; never touches production/local DB.
"""
import io
from datetime import date, timedelta
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
import app.main as main_mod
import app.database as db_mod
from app.database import Base, get_db
from app.core.security import seed_default_users
from app.models.auth import UserAccount
from app.models.iso_standards import ISOCertificationMaster
from app.engines.expiry_engine import add_calendar_months, classify_expiry


def test_expiry_engine_calendar_and_leap_year():
    assert add_calendar_months(date(2024, 1, 31), 1) == date(2024, 2, 29)  # leap year
    assert add_calendar_months(date(2025, 1, 31), 1) == date(2025, 2, 28)  # non-leap
    assert classify_expiry(None)["expiry_status"] == "NOT_SET"
    assert classify_expiry("invalid-date")["expiry_status"] == "NOT_SET"


def test_global_expiry_alerts_and_renewal_e2e():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)
    db_mod.SessionLocal = TestingSessionLocal
    main_mod.SessionLocal = TestingSessionLocal

    def override_get_db():
        s = TestingSessionLocal()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        db = TestingSessionLocal()
        seed_default_users(db, seed_password="Password123!")
        users = {u.role: u.email for u in db.query(UserAccount).all()}
        db.commit()
        db.close()

        client = TestClient(app)
        assert client.get("/api/v1/organization/expiry-alerts").status_code == 401

        tok = client.post("/api/v1/auth/login", json={"email": users["DIRECTOR"], "password": "Password123!"}).json()["access_token"]
        h = {"Authorization": f"Bearer {tok}"}

        today = date.today()
        cases = [
            ("TEST-EXP-001", add_calendar_months(today, 7), "OK"),
            ("TEST-EXP-002", add_calendar_months(today, 5), "WARNING_6M"),
            ("TEST-EXP-003", add_calendar_months(today, 2), "WARNING_3M"),
            ("TEST-EXP-004", today + timedelta(days=20), "CRITICAL_1M"),
            ("TEST-EXP-005", today, "CRITICAL_1M"),
            ("TEST-EXP-006", today - timedelta(days=1), "EXPIRED"),
        ]
        doc_ids = {}
        for code, exp_dt, expected_status in cases:
            r = client.post(
                "/api/v1/organization/documents",
                headers=h,
                files={"file": (f"{code}.pdf", io.BytesIO(b"%PDF-1.4"), "application/pdf")},
                data={"document_name": code, "document_category": "ISO Certificates", "document_number": code, "expiry_date": exp_dt.isoformat()},
            )
            assert r.status_code == 201, r.text
            doc_ids[code] = r.json()["id"]

        docs = client.get("/api/v1/organization/documents", headers=h).json()
        by_name = {d["document_name"]: d for d in docs}
        for code, _, expected_status in cases:
            assert by_name[code]["expiry_status"] == expected_status, (code, by_name[code])

        alerts = client.get("/api/v1/organization/expiry-alerts", headers=h).json()
        assert alerts["summary"]["expired"] == 1
        assert alerts["summary"]["expiring_1m"] >= 2  # TEST-EXP-004, TEST-EXP-005
        assert alerts["summary"]["expiring_3m"] >= 1
        assert alerts["summary"]["expiring_6m"] >= 1

        # Renew TEST-EXP-006 -> OK & version 2
        r_ren = client.post(
            f"/api/v1/organization/documents/{doc_ids['TEST-EXP-006']}/renew",
            headers=h,
            data={"expiry_date": add_calendar_months(today, 12).isoformat()},
        )
        assert r_ren.status_code == 200 and r_ren.json()["version"] == 2 and r_ren.json()["expiry_status"] == "OK"

        for role in ["FINANCE_HEAD", "HR_HEAD", "DELIVERY_HEAD", "SOC_LEAD", "EMPLOYEE", "CLIENT", "VENDOR"]:
            t = client.post("/api/v1/auth/login", json={"email": users[role], "password": "Password123!"}).json()["access_token"]
            assert client.get("/api/v1/organization/expiry-alerts", headers={"Authorization": f"Bearer {t}"}).status_code == 403
    finally:
        app.dependency_overrides.clear()
