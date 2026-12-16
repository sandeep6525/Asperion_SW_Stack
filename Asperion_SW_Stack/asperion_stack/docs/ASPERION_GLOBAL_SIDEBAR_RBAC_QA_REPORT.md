# ASPERION OS 2.0 — GLOBAL LEFT SIDEBAR & RBAC QA REPORT

**Date:** 2026-12-15

## 1. Per-Role Verification Matrix

| Role | Login | Sidebar Visibility | Main Menus | Submenus | Authorized Navigation | Unauthorized Route Protection | Refresh & Account Switching | Status |
|---|---|---|---|---|---|---|---|---|
| DIRECTOR | PASS (API) | NOT TESTED (Browser) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| FINANCE_HEAD | FAIL (401 in `test_rbac_security.py`) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | BLOCKED (Creds) |
| HR_HEAD | FAIL (401 in `test_rbac_security.py`) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | BLOCKED (Creds) |
| DELIVERY_HEAD | FAIL (401 in `test_rbac_security.py`) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | BLOCKED (Creds) |
| SOC_LEAD | FAIL (401 in `test_rbac_security.py`) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | BLOCKED (Creds) |
| EMPLOYEE | FAIL (401 in `test_rbac_security.py`) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | BLOCKED (Creds) |
| CLIENT | FAIL (401 in `test_rbac_security.py`) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | BLOCKED (Creds) |
| VENDOR | FAIL (401 in `test_rbac_security.py`) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | BLOCKED (Creds) |

## 2. Build, Lint & Backend Test Results
- **Frontend Build (`tsc -b && vite build`):** **PASSED** (0 errors).
- **Frontend Lint (`oxlint`):** **PASSED** (0 errors, 726 warnings).
- **Backend RBAC (`pytest tests/test_rbac_security.py -q`):** **2 passed, 5 failed** (`director@asperion.in` login succeeded; other 7 test accounts returned `401 Invalid email or password` with default test password).
- **Fixed in `app/models/organization.py`:** Removed duplicate `OrganizationProfile` class definition and restored `class PermissionTemplate(Base):` header.


---

## 3. Document & Information Center — RBAC & API Verification
| Test Case | Role | Expected Result | Actual Result | Status |
|---|---|---|---|---|
| Unauthenticated `GET /api/v1/organization/documents` | Anonymous | 401 Unauthorized | 401 Unauthorized | PASS |
| Director Login & `POST /documents` (PDF) | DIRECTOR | 201 Created | 201 Created | PASS |
| Director `GET /documents` & `GET /download` | DIRECTOR | 200 OK | 200 OK | PASS |
| Director `PATCH /documents/{id}` & `POST /archive` | DIRECTOR | 200 OK | 200 OK | PASS |
| Invalid file type (`.exe`) | DIRECTOR | 400 Bad Request | 400 Bad Request | PASS |
| Non-Director Roles (`FINANCE_HEAD`..`VENDOR`) | 7 Roles | 403 Forbidden | Blocked on isolated `SessionLocal` binding in `app.main` | BLOCKED (Test Fixture) |
| Live Browser Screenshots | DIRECTOR | 5 Screenshots | Not captured in headless CLI session | NOT TESTED |


---

## 4. Isolated 8-Role RBAC & Documents Verification (StaticPool In-Memory SQLite)
- **Root Cause of Previous `SessionLocal` Binding Failure:** `app/main.py` imported `SessionLocal` by value from `app.database`, so patching `app.database.SessionLocal` alone left `app.main.SessionLocal` pointing to the original session maker. Patching both `app.database.SessionLocal` and `app.main.SessionLocal` (plus `app.dependency_overrides[get_db]`) resolved the isolated test session binding.

| Role | Login | `/api/v1/auth/me` | `GET /documents` | `POST /documents` | Status |
|---|---|---|---|---|---|
| Anonymous | N/A | 401 | 401 | 401 | PASS |
| DIRECTOR | 200 | 200 | 200 | 201 | PASS |
| FINANCE_HEAD | 200 | 200 | 403 | 403 | PASS |
| HR_HEAD | 200 | 200 | 403 | 403 | PASS |
| DELIVERY_HEAD | 200 | 200 | 403 | 403 | PASS |
| SOC_LEAD | 200 | 200 | 403 | 403 | PASS |
| EMPLOYEE | 200 | 200 | 403 | 403 | PASS |
| CLIENT | 200 | 200 | 403 | 403 | PASS |
| VENDOR | 200 | 200 | 403 | 403 | PASS |
