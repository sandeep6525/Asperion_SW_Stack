# Asperion OS — Super Admin → Department Head → Staff Hierarchy E2E Report

**Date:** 2026-12-08  
**Live Target:** `http://localhost:5175` (Vite) → `http://127.0.0.1:8888` (FastAPI)  
**Active Database:** Local SQLite (`asperion.db`) — PostgreSQL migration/verification remains pending user-supplied `DATABASE_URL` credentials.

## 1. Implemented Hierarchy & Controls
- **Super Admin (`DIRECTOR` / `USR-DIR-001`):** Creates/edits/activates/deactivates departments, assigns/changes Department Heads, configures module permissions (`NO_ACCESS`/`VIEW`/`CREATE`/`EDIT`/`APPROVE`/`MANAGE`), data scopes, and `Can Delegate` flags from `MODULE_PERMISSION_REGISTRY`.
- **Department Head (`HEAD` / `ADMIN`):**
  - Dedicated **Create Subordinate Staff Account** form in **Staff Accounts** calling `POST /api/v1/organization/departments/{dept_id}/staff`.
  - Automatically locks department to the logged-in Department Head's department; blocks cross-department creation (`403`), blocks creating `DIRECTOR`/`SUPER_ADMIN`/`ADMIN`/`HEAD` (`403`), enforces unique email & employee ID (`400`), hashes passwords with `pbkdf2_sha256`, and never returns passwords/hashes in API responses or audit logs.
  - Delegates only modules marked `can_delegate=True` and never above the department permission ceiling (`403` otherwise); cannot modify self (`403`).
- **Staff (`EMPLOYEE`):** Loads department inheritance + individual overrides; sidebar and direct URLs/APIs enforce effective permissions and immediate revocation.

## 2. Live Chrome E2E Verification (`hierarchy_e2e_chrome.py`)
1. **Super Admin (`director@asperion.in` / `USR-DIR-001`):** Verified/configured `QA-HR` with `USR-HR-003` as Department Head and granted `HRMS & CTC Engine` (`hrms`) at `MANAGE` with `Can Delegate = True`.
2. **Department Head (`hr@asperion.in` / `USR-HR-003`):**
   - Created subordinate staff account `Meera HR QA` (`hrstaff.10061@asperion.in`, `USR-EMP-QA10061`) in `QA-HR`.
   - Assigned `hrms` (`VIEW`) permission to `USR-EMP-QA10061`.
   - Evidence: `docs/qa-evidence/hierarchy_01_dept_head_staff_created.png`
3. **New HR Staff Login (`hrstaff.10061@asperion.in` / `USR-EMP-QA10061`):**
   - Verified `HRMS` visible in sidebar and `GET /api/v1/hrms/employees` → `200 OK`.
   - Verified unauthorized Finance (`GET /api/v1/finance/summary` → `403`) and Organization (`GET /api/v1/organization/overview` → `403`) blocked.
   - Evidence: `docs/qa-evidence/hierarchy_02_staff_hrms_visible.png`
4. **Immediate Revocation (`director@asperion.in`):**
   - Revoked `hrms` (`Block / Explicit Deny`) on `QA-HR`.
   - Re-logged in as `hrstaff.10061@asperion.in`: `hrms` removed from `/api/v1/auth/me` modules and `GET /api/v1/hrms/employees` → `403 Forbidden`.
   - Evidence: `docs/qa-evidence/hierarchy_03_staff_hrms_revoked.png`
5. **All 8 Existing Accounts Verified in Chrome:** `USR-DIR-001`, `USR-FIN-002`, `USR-HR-003`, `USR-DEL-004`, `USR-SOC-005`, `USR-EMP-001`, `USR-CLT-001`, `USR-VND-001` — `0` console errors, `0` server `5xx` responses.

## 3. Automated Test & Build Results
| Check | Result |
|---|---|
| `pytest tests/test_department_organization_rbac.py tests/test_auth_and_docx.py tests/test_rbac_security.py` | **19 passed in 20.11s** (includes `test_dept_head_creates_staff_and_immediate_revocation` & `test_all_organization_routes_rbac_mapping`) |
| `npm run build` (`tsc -b && vite build`, `2933` modules) | **PASS (`0` errors)** |
| `npm run lint` (`oxlint`, `175` files) | **PASS (`0` errors, `717` warnings)** |
| Full `pytest tests/` (baseline prior to `/staff` test addition) | `327 passed, 8 subtests passed, 5 pre-existing non-RBAC failures` (`test_analytics.py` [2], `test_cybersecurity_warroom.py` [1], `test_passkey_infrastructure.py` [1], `test_sdlc_engineering.py` [1]) |
