# Asperion OS — Department & Dynamic RBAC Integration Test Report

**Date:** 2026-12-07  
**Browser Target:** `http://localhost:5175` (proxying to FastAPI backend `http://127.0.0.1:8888`) and `http://localhost:5173` (restarted backend on `http://127.0.0.1:8050`)  
**Chrome QA Instance:** Dedicated Chrome (`127.0.0.1:9223`, isolated profile `C:\Temp\asperion-qa-9223`)  
**Active Database:** Local SQLite (`asperion.db`) — PostgreSQL execution awaits user-supplied `.env` / `DATABASE_URL` credentials.

## 1. Automated Verification Summary
| Check | Scope | Latest Result |
|---|---|---|
| `pytest tests/test_department_organization_rbac.py tests/test_auth_and_docx.py tests/test_rbac_security.py` | 18 tests (Super Admin auto-code, fake module rejection, roles, workflows, dashboard config & isolation, templates, archive, `USR-DIR-001` protection, `can_delegate=False`, dept ceiling `individual <= dept`, self-escalation `403`, `/organization/users`, all `/api/v1/organization*` OpenAPI route RBAC mapping, 8-role RBAC) | **PASS** (`18 passed in 16.43s`) |
| `npm run build` | `tsc -b && vite build` (`2933` modules) | **PASS** (`0` errors) |
| `npm run lint` | `oxlint` (`175` files) | **PASS** (`0` errors, `717` warnings) |
| Full `pytest tests/` | 332 items | `327 passed, 8 subtests passed, 5 pre-existing non-RBAC failures in 73.51s` |

### Pre-Existing Non-RBAC Failures (Documented Separately)
1. `tests/test_analytics.py::test_analytics_secops_charts` (`assert 0.0 > 0` on `passkey_adoption_pct`)
2. `tests/test_analytics.py::test_analytics_executive_infographics` (`assert 48.6 > 90.0` on `composite_health_index`)
3. `tests/test_cybersecurity_warroom.py::test_threat_intel_iocs_active_dropping` (`400: IOC '198.51.100.77' is already registered`)
4. `tests/test_passkey_infrastructure.py::test_passkeys_listing_and_registration` (`assert 0 >= 1` on `founder_pk.sign_count`)
5. `tests/test_sdlc_engineering.py::test_sdlc_architecture_decision_records` (`assert 'Proposed' == 'Accepted'`)

## 2. Live Chrome Browser Verification (CDP QA)
- **Unified Navigation:** Confirmed `"User & Role Governance"` removed from sidebar, `"Org, Departments & RBAC"` present, top-bar `Users` button navigates to Organization Management, `/admin-users` compatibility route renders cleanly, and `0` console errors / `0` server `5xx` responses.
- **Super Admin (`director@asperion.in` / `USR-DIR-001`):**
  - Verified all 9 unified tabs (`Organization Overview`, `Departments`, `Department Members`, `Department Heads`, `Module Permission Matrix`, `Staff Access Management`, `Department Workflow`, `Department Dashboard`, `Audit History`).
  - Created and persisted QA departments `PGQA-HR-001`, `PGQA-MKT-001`, `PGQA-CYBER-001`, `PGQA-DEV-001` across browser refresh.
  - Tested Activate/Deactivate toggle (`PGQA-DEV-001`), assigned `USR-HR-003` as head of `PGQA-HR-001` (fixed `OrganizationView.tsx` `handleAssignHead` to `POST /api/v1/organization/departments/{id}/assign-head`), added `USR-EMP-001` as `MEMBER`, configured `crm=VIEW` (`Can Delegate=true`) & `sharepoint=EDIT` (`Can Delegate=false`), saved `LEAVE_APPROVAL` workflow, and verified `Audit History`.
- **Department Head Delegation (`hr@asperion.in` / `USR-HR-003`):**
  - Confirmed Super-Admin-only tabs/forms (`Department Heads`, `Create Dynamic Department`, `Create User Account`) are hidden.
  - Confirmed `USR-HR-003` is excluded from target staff dropdown (self-escalation blocked in UI & `403` via API).
  - Verified `403` for non-delegatable module (`sharepoint`), `403` for exceeding department ceiling (`crm=APPROVE`), `200` within ceiling (`crm=VIEW`), and `403` for cross-department access.
- **Staff Access (`employee@asperion.in` / `USR-EMP-001`):**
  - Confirmed `crm` granted at `VIEW`, direct `/organization` URL blocked, `/api/v1/organization/overview` (`403`), `/api/v1/admin/users` (`403`), and `/api/v1/crm-enterprise/pipeline-summary` (`200`).
- **All 8 Existing Accounts Verified in Chrome (Login + `/api/v1/auth/me` + Refresh Persistence):**
  - `director@asperion.in` (`DIRECTOR`, `USR-DIR-001`)
  - `finance@asperion.in` (`FINANCE_HEAD`, `USR-FIN-002`)
  - `hr@asperion.in` (`HR_HEAD`, `USR-HR-003`)
  - `delivery@asperion.in` (`DELIVERY_HEAD`, `USR-DEL-004`)
  - `soc@asperion.in` (`SOC_LEAD`, `USR-SOC-005`)
  - `employee@asperion.in` (`EMPLOYEE`, `USR-EMP-001`)
  - `client@zenith.com` (`CLIENT`, `USR-CLT-001`)
  - `vendor@nexuscables.in` (`VENDOR`, `USR-VND-001`)

## 3. Screenshot Evidence (`docs/qa-evidence/`)
- `01_superadmin_org_overview.png`
- `02_superadmin_dept_heads.png`
- `03_superadmin_permission_matrix.png`
- `04_superadmin_audit_history.png`
- `05_dept_head_delegation.png`
- `06_employee_blocked_org.png`
- `07_client_portal.png`
- `07_vendor_portal.png`

## 4. Remaining Issues / Notes
- PostgreSQL live migration & verification remains pending user-supplied `.env` / `DATABASE_URL` credentials.
- `5` pre-existing non-RBAC backend test failures documented above remain outside this module.
