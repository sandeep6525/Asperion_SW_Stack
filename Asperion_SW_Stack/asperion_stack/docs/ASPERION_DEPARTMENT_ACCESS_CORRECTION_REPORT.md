# Asperion OS — Department Structure, Access Control & Regression Audit Report

**Date:** 2026-12-08  
**Backup Created:** `backups/asperion_dept_audit_20261208_130633.db`  
**Status:** Verified (Uncommitted / Unpushed for Review)

---

## 1. Root Cause Summary

1. **Missing Core Departments in `departments` Table:**  
   `user_accounts` referenced `Executive Board` (`USR-DIR-001`), `Finance & Accounts` (`USR-FIN-002`), `PMO & Engineering Delivery` (`USR-DEL-004`), and `Information Security` (`USR-SOC-005`), but none of those four departments existed in `departments` or `department_members`.
2. **Test Department Record (`id=8`, `code='1'`, `name='sandeep'`):**  
   Created during UI testing on `2026-12-07 11:17:03`. Employee `USR-EMP-0B77E5` (`sandeepkanna@asperion.in`, `Software Engineer`, `Platform Core`) was mistakenly assigned as `HEAD` of department `8`, and `portal-vendor=SUPER_ADMIN` was granted on it.
3. **Stray / Regression Permissions:**  
   - `QA-HR` (`id=1`) had stray `finance` and `finance-workbench` permissions from earlier testing.
   - `PGQA-HR-001` (`id=4`) had `dashboard` set to `NO_ACCESS` (`is_explicit_deny=1`); temporarily setting it to `VIEW` during correction caused `test_all_8_roles_dashboard_and_unauthorized_403` to fail (`EMPLOYEE` got `200` on `/api/v1/dashboard/overview`). Reverted `PGQA-HR-001` `dashboard` back to `NO_ACCESS` (`is_explicit_deny=1`, `can_delegate=0`), restoring `334 passed, 0 failed`.
4. **Backend & Frontend Gaps Fixed Earlier:**  
   - `app/core/security.py`: Excluded `CLIENT`/`VENDOR` from internal department inheritance; deterministic highest-rank merge across multiple active departments (with explicit deny precedence); blocked individual `module_permissions_json` overrides outside configured department permissions.
   - `app/api/organization.py`: Added `head_user_uid` to `GET /departments/{dept_id}`; blocked `CLIENT`/`VENDOR` in `assign-head`, `members`, and `users/{uid}/permissions`; restricted `PUT /departments/{dept_id}/permissions` to Super Admin (fixing undefined `delegatable_ceilings`); cleared `head_name` and synced `user_accounts.department` on member removal.
   - `frontend/src/views/OrganizationView.tsx`: Added `refreshProfile()` after head assignment, member removal, and batch permission save; filtered `CLIENT`/`VENDOR` from internal member dropdowns; handled inactive/missing `selectedDeptId` on load.

---

## 2. Complete 12-Department Table (Read-Only Verified)

**Duplicate Memberships:** `0` (`[]`)  
**External (`CLIENT`/`VENDOR`) Users in Internal Departments:** `0` (`[]`)

| ID | Code | Name | Status | Head (UID & Email) | All Members (`uid` / `email` / `dept_role` / `sys_role`) | Configured Module Permissions |
|---|---|---|---|---|---|---|
| 1 | `QA-HR` | `QA Human Resources` | Active | `USR-HR-003` (`hr@asperion.in`) | `USR-HR-003` (`hr@asperion.in`, `HEAD`, `HR_HEAD`); `USR-EMP-QA10061` (`hrstaff.10061@asperion.in`, `MEMBER`, `EMPLOYEE`) | `hrms=MANAGE`, `training=MANAGE`, `organization=EDIT (can_delegate=0)`, `teams=EDIT`, `sharepoint=EDIT`, `vault=EDIT`, `internal-support=EDIT`, `governance=VIEW`, `crm=VIEW`, `dashboard=VIEW` |
| 2 | `QA-MARKETING` | `QA Growth Marketing` | Active | Unassigned | *(None)* | `analytics=NO_ACCESS (explicit_deny)` |
| 3 | `QA-CYBERSECURITY` | `QA Cyber Security` | Active | Unassigned | *(None)* | 29 modules set to `NO_ACCESS (explicit_deny)` |
| 4 | `PGQA-HR-001` | `PGQA HR Operations` | Active | `USR-HR-003` (`hr@asperion.in`) | `USR-HR-003` (`hr@asperion.in`, `HEAD`, `HR_HEAD`); `USR-EMP-001` (`employee@asperion.in`, `MEMBER`, `EMPLOYEE`) | `hrms=MANAGE`, `teams=EDIT`, `sharepoint=EDIT`, `internal-support=CREATE`, `portal-employee=CREATE`, `crm=VIEW`, `dashboard=NO_ACCESS (explicit_deny)` |
| 5 | `PGQA-MKT-001` | `PGQA Marketing` | Active | Unassigned | *(None)* | *(None)* |
| 6 | `PGQA-CYBER-001` | `PGQA Cyber Security` | Active | Unassigned | *(None)* | *(None)* |
| 7 | `PGQA-DEV-001` | `PGQA Engineering` | Active | Unassigned | `USR-EMP-0B77E5` (`sandeepkanna@asperion.in`, `MEMBER`, `EMPLOYEE`) | *(None)* |
| 8 | `1` | `sandeep` | **Inactive** (`is_active=0`) | Cleared (`None`) | *(None)* | *(None — invalid `portal-vendor=SUPER_ADMIN` removed)* |
| 9 | `EXEC-BOARD` | `Executive Board` | Active | `USR-DIR-001` (`director@asperion.in`) | `USR-DIR-001` (`director@asperion.in`, `HEAD`, `DIRECTOR`) | *(Super Admin `DIRECTOR` has `SUPER_ADMIN` across all 31 modules)* |
| 10 | `FIN-ACCOUNTS` | `Finance & Accounts` | Active | `USR-FIN-002` (`finance@asperion.in`) | `USR-FIN-002` (`finance@asperion.in`, `HEAD`, `FINANCE_HEAD`) | `finance=APPROVE`, `finance-workbench=APPROVE`, `procurement=APPROVE`, `dashboard=VIEW`, `analytics=VIEW`, `vault=VIEW`, `organization=EDIT (can_delegate=0)` |
| 11 | `PMO-DELIVERY` | `PMO & Engineering Delivery` | Active | `USR-DEL-004` (`delivery@asperion.in`) | `USR-DEL-004` (`delivery@asperion.in`, `HEAD`, `DELIVERY_HEAD`) | `pmo=MANAGE`, `sdlc=MANAGE`, `crm=MANAGE`, `strategy=MANAGE`, `operations=EDIT`, `teams=EDIT`, `sharepoint=EDIT`, `dashboard=VIEW`, `organization=EDIT (can_delegate=0)` |
| 12 | `INFOSEC` | `Information Security` | Active | `USR-SOC-005` (`soc@asperion.in`) | `USR-SOC-005` (`soc@asperion.in`, `HEAD`, `SOC_LEAD`) | `secops=MANAGE`, `infrastructure=MANAGE`, `guardrails=MANAGE`, `iso-standards=MANAGE`, `crypto-tools=MANAGE`, `itsm=MANAGE`, `operations=MANAGE`, `sdlc=VIEW`, `vault=VIEW`, `governance=VIEW`, `dashboard=VIEW`, `organization=EDIT (can_delegate=0)` |

---

## 3. Permission Consistency & Hierarchy Check

- **`USR-DIR-001` (`DIRECTOR`):** `dept_ids=[9]`, `31` modules at `SUPER_ADMIN`.
- **`USR-FIN-002` (`FINANCE_HEAD`):** `dept_ids=[10]`, `8` modules (`finance=APPROVE`, `finance-workbench=APPROVE`, `procurement=APPROVE`, `analytics=VIEW`, `dashboard=VIEW`, `governance=VIEW`, `organization=EDIT`, `vault=VIEW`).
- **`USR-HR-003` (`HR_HEAD`):** `dept_ids=[4, 1]`, `11` modules (`hrms=MANAGE`, `training=MANAGE`, `organization=EDIT`, `sharepoint=EDIT`, `teams=EDIT`, `internal-support=EDIT`, `vault=EDIT`, `portal-employee=CREATE`, `crm=VIEW`, `dashboard=VIEW`, `governance=VIEW`).
- **`USR-DEL-004` (`DELIVERY_HEAD`):** `dept_ids=[11]`, `10` modules (`pmo=MANAGE`, `sdlc=MANAGE`, `crm=MANAGE`, `strategy=MANAGE`, `operations=EDIT`, `organization=EDIT`, `sharepoint=EDIT`, `teams=EDIT`, `analytics=VIEW`, `dashboard=VIEW`).
- **`USR-SOC-005` (`SOC_LEAD`):** `dept_ids=[12]`, `13` modules (`secops=MANAGE`, `infrastructure=MANAGE`, `guardrails=MANAGE`, `iso-standards=MANAGE`, `crypto-tools=MANAGE`, `itsm=MANAGE`, `operations=MANAGE`, `internal-support=VIEW`, `sdlc=VIEW`, `vault=VIEW`, `governance=VIEW`, `dashboard=VIEW`, `organization=EDIT`).
- **`USR-EMP-001` (`EMPLOYEE`, `PGQA HR Operations`):** `dept_ids=[4]`, `dashboard` blocked (`NO_ACCESS`, `is_explicit_deny=1`), `hrms`, `teams`, `sharepoint`, `internal-support`, `portal-employee`, `crm` allowed within department rules; `finance` and `organization` denied (`403`).
- **`USR-EMP-0B77E5` (`EMPLOYEE`, `PGQA Engineering`):** `dept_ids=[7]`, `5` modules (`internal-support=CREATE`, `portal-employee=CREATE`, `teams=CREATE`, `sharepoint=VIEW`, `training=VIEW`).
- **`USR-CLT-001` (`CLIENT`, `External Client`):** `dept_ids=[]`, `1` module (`portal-client=CREATE`).
- **`USR-VND-001` (`VENDOR`, `External Vendor`):** `dept_ids=[]`, `1` module (`portal-vendor=CREATE`).

---

## 4. API Security Verification Results (Live Server `127.0.0.1:8888`)

| Check | Expected | Actual | Result |
|---|---|---|---|
| Unauthenticated `GET /api/v1/organization/overview` | `401` | `401` | PASS |
| `CLIENT` `GET /api/v1/organization/overview` | `403` | `403` | PASS |
| `VENDOR` `GET /api/v1/organization/overview` | `403` | `403` | PASS |
| `CLIENT` `GET /api/v1/hrms/employees` | `403` | `403` | PASS |
| `VENDOR` `GET /api/v1/finance/invoices` | `403` | `403` | PASS |
| `HR_HEAD` cross-dept `GET /api/v1/organization/departments/10` | `403` | `403` | PASS |
| `FINANCE_HEAD` cross-dept `GET /api/v1/organization/departments/1` | `403` | `403` | PASS |
| `HR_HEAD` `PUT /api/v1/organization/departments/1/permissions` | `403` | `403` | PASS |
| `EMPLOYEE` `GET /api/v1/finance/invoices` | `403` | `403` | PASS |
| `EMPLOYEE` `GET /api/v1/organization/overview` | `403` | `403` | PASS |
| `DIRECTOR` `GET /api/v1/organization/overview` | `200` | `200` | PASS |
| `DIRECTOR` `GET /api/v1/finance/invoices` | `200` | `200` | PASS |
| `DIRECTOR` `GET /api/v1/hrms/employees` | `200` | `200` | PASS |
| `DIRECTOR` `GET /api/v1/cybersecurity/overview` | `200` | `200` | PASS |

---

## 5. Full Regression Test Results

- **Full Backend Pytest Suite:**  
  `.\venv\Scripts\pytest.exe tests/ -q -W ignore`  
  **Result:** `334 passed, 8 subtests passed in 79.02s` (`0` failed, `0` skipped).
- **Frontend Build:**  
  `npm run build` (`tsc -b && vite build`)  
  **Result:** `2934` modules transformed, `0` errors.
- **Frontend Lint:**  
  `npm run lint` (`oxlint`)  
  **Result:** `176` files checked, `0` errors, `717` warnings.
- **Chrome E2E (`http://localhost:5175` → `http://127.0.0.1:8888`):**  
  `verify_dept_access_e2e.py` exited `0` (`CHROME_ALL_8_ACCOUNTS_E2E_PASSED`):
  - Verified all 12 departments load cleanly for Super Admin with `dept 8` inactive.
  - Verified assigning/revoking module permissions persists across browser reload (`Page.reload`) and logout/login.
  - Verified assigning head & adding/removing member on `PGQA-CYBER-001` (restored cleanly).
  - Verified all 8 accounts (`DIRECTOR`, `HR_HEAD`, `FINANCE_HEAD`, `DELIVERY_HEAD`, `SOC_LEAD`, `EMPLOYEE`, `CLIENT`, `VENDOR`) with expected department, `200` allowed routes, and `403` restricted routes.

---

## 6. Finance Data Integrity Comparison (`asperion.db`)

| Metric | Before Testing | After Testing | Status |
|---|---|---|---|
| `journals` | `628` | `628` | Unchanged |
| `lines` | `1,677` | `1,677` | Unchanged |
| `audit` | `1,382` | `1,382` | Unchanged |
| `closed_periods` | `3` | `3` | Unchanged |
| `unbalanced_journals` | `0` | `0` | Valid (`0` unbalanced) |

---

## 7. Remaining Issues

1. **Member Inheritance of `organization` Module (`USR-EMP-QA10061`):**  
   In `resolve_user_permissions_with_departments`, `QA-HR` (`id=1`) has `DepartmentPermission(module_id='organization', permission_level='EDIT', can_delegate=0)`. Because department permissions apply to all department members regardless of `department_role`, `USR-EMP-QA10061` (`EMPLOYEE`, `department_role='MEMBER'`) resolves `"organization": "EDIT"` in `module_permissions`. Consider restricting `organization` inheritance to `HEAD`/`ADMIN` department roles (or non-`EMPLOYEE` system roles) in a follow-up if `EMPLOYEE` members should not inherit `organization` from their department.
2. **PostgreSQL 17 Migration:**  
   Live migration from `asperion.db` to PostgreSQL 17 (`asperion_production`) remains pending user-supplied `postgres` credentials / `DATABASE_URL`.
3. **Git State:**  
   All changes remain uncommitted and unpushed for review.
