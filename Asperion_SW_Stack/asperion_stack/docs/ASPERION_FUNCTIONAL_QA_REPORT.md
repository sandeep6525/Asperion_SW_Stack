# Asperion OS — Functional QA Report

**Date:** 2026-12-08  
**Frontend Target:** `http://localhost:5175` (Vite) → `http://127.0.0.1:8888` (FastAPI)

## 1. Automated Verification Results
| Suite | Command | Result |
|---|---|---|
| Organization, Auth, RBAC & Isolation | `pytest tests/test_department_organization_rbac.py tests/test_auth_and_docx.py tests/test_rbac_security.py tests/test_dashboard_data_flow_and_isolation.py` | **23 passed in 24.43s** |
| Full Backend Pytest | `pytest tests/` | **330 passed, 8 subtests passed, 3 pre-existing persistent-DB failures in 77.19s** |
| Frontend Build | `npm run build` (`tsc -b && vite build`) | **PASS (`2934` modules, `0` errors)** |
| Frontend Lint | `npm run lint` (`oxlint`, `176` files) | **PASS (`0` errors, `717` warnings)** |

## 2. Pre-Existing Non-Code Failures (Persistent `asperion.db` State)
1. `tests/test_analytics.py::test_analytics_executive_infographics` — expects `composite_health_index.score > 90.0`; live DB returns `48.6` (`0.0` operating margin & statutory compliance ratios on current snapshot).
2. `tests/test_cybersecurity_warroom.py::test_threat_intel_iocs_active_dropping` — hardcodes `198.51.100.77` which already exists in persistent `asperion.db`; API correctly rejects duplicate with HTTP `400`.
3. `tests/test_passkey_infrastructure.py::test_passkeys_listing_and_registration` — newest-first listing returns a `sign_count=0` test credential ahead of seeded `sign_count=42`.

## 3. Chrome End-to-End Verification (`127.0.0.1:9225` / `9224`)
- **All 30 Modules Loaded (`0` console errors, `0` server `5xx`):** Verified `dashboard`, `governance`, `crm`, `finance`, `finance-workbench`, `hrms`, `pmo`, `sdlc`, `procurement`, `guardrails`, `iso-standards`, `ai-cloud`, `agentic-ai`, `operations`, `crypto-tools`, `infrastructure`, `secops`, `vault`, `strategy`, `analytics`, `internal-support`, `itsm`, `teams`, `sharepoint`, `training`, `organization`, `portal-employee`, `portal-client`, `portal-vendor`, and `/admin-users`.
- **Authenticated Vault Download:** Verified `GET /api/v1/vault/download/...` with Bearer token returns `200 OK`.
- **Super Admin → Dept Head → Staff Hierarchy (`hierarchy_e2e_chrome.py`):**
  - Created subordinate HR staff (`hrstaff.10061@asperion.in` / `USR-EMP-QA10061`) as `hr@asperion.in`, assigned `hrms` `VIEW`, verified `GET /api/v1/hrms/employees` (`200`) and `GET /api/v1/finance/summary` (`403`), and confirmed immediate revocation (`403`) after Super Admin set `hrms` to `NO_ACCESS`.
- **All 8 Existing Accounts Verified (Login + `/api/v1/auth/me` + Refresh Persistence):** `USR-DIR-001`, `USR-FIN-002`, `USR-HR-003`, `USR-DEL-004`, `USR-SOC-005`, `USR-EMP-001`, `USR-CLT-001`, `USR-VND-001`.
- **Screenshots:** `docs/qa-evidence/hierarchy_01_dept_head_staff_created.png`, `hierarchy_02_staff_hrms_visible.png`, `hierarchy_03_staff_hrms_revoked.png`, `phase9_finance_workbench.png`, `01_superadmin_org_overview.png`..`07_vendor_portal.png`.
