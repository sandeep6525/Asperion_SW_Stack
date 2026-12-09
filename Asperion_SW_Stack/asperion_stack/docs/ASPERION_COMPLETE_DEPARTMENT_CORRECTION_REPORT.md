# Asperion OS — Complete Department Management & RBAC Correction Report

**Date:** 2026-12-08  
**Backups Created:** `backups/asperion_dept_audit_20261208_130633.db`, `backups/asperion_dept_iso_20261208_163915.db`  
**Status:** Implemented & Verified (Uncommitted / Unpushed for Review)

---

## 1. Root Causes Found & Fixed

1. **Missing Core Departments in `departments`:** Created `EXEC-BOARD` (`id=9`), `FIN-ACCOUNTS` (`id=10`), `PMO-DELIVERY` (`id=11`), and `INFOSEC` (`id=12`), linking `USR-DIR-001`, `USR-FIN-002`, `USR-DEL-004`, and `USR-SOC-005` as Department Heads.
2. **Test Department Record (`id=8`, `code='1'`, `name='sandeep'`):** Archived (`is_active=0`), removed invalid `portal-vendor=SUPER_ADMIN` test permission, and reassigned `USR-EMP-0B77E5` (`sandeepkanna@asperion.in`) as `MEMBER` of `PGQA-DEV-001` (`id=7`).
3. **Department `SUPER_ADMIN` Guard (`app/api/organization.py`):** `PUT /api/v1/organization/departments/{dept_id}/permissions` rejects `SUPER_ADMIN` (`HTTP 400`).
4. **Central Permission & Identity Resolver (`app/core/security.py`, `app/api/auth.py`):**
   - `resolve_identity_context` enriches `/auth/login`, `/auth/me`, and `/auth/impersonate` with `department_id`, `department_ids`, `managed_department_ids`, `designation`, `reporting_manager`, `employee_id`, and `is_active`.
   - `resolve_user_permissions_with_departments` excludes `CLIENT`/`VENDOR` from internal department inheritance, prevents `EMPLOYEE` (`MEMBER`-only) from inheriting `organization`, and enforces department ceilings + explicit denies.
   - `get_data_scope_context` & `filter_records_by_scope` provide record-level scope filtering.
5. **Frontend State & UI (`OrganizationView.tsx`, `AuthContext.tsx`, `EmployeePortalView.tsx`, `DashboardView.tsx`):**
   - `loadDeptDetail` clears `members`, `deptPerms`, `draftPerms`, and `dirtyModules` before fetching a newly selected department.
   - `2. Module Access` displays distinct badges for **Global Super Admin Access**, **Department Access**, **Delegated Access**, and **Individual Access**, and excludes `SUPER_ADMIN` from department level dropdowns.
   - `AuthContext.tsx` uses `hasLoadedRef` so `refreshProfile()` never unmounts active views.

---

## 2. Department-Specific Permission Matrix (Verified)

| Dept ID | Code | Name | Head | Configured Rules |
|---|---|---|---|---|
| 1 | `QA-HR` | `QA Human Resources` | `USR-HR-003` (`hr@asperion.in`) | `hrms=MANAGE`, `training=MANAGE`, `organization=EDIT (can_delegate=0)`, `teams=EDIT`, `sharepoint=EDIT`, `vault=EDIT`, `internal-support=EDIT`, `governance=VIEW`, `crm=VIEW`, `dashboard=VIEW` |
| 4 | `PGQA-HR-001` | `PGQA HR Operations` | `USR-HR-003` (`hr@asperion.in`) | `hrms=MANAGE`, `teams=EDIT`, `sharepoint=EDIT`, `internal-support=CREATE`, `portal-employee=CREATE`, `crm=VIEW`, `dashboard=NO_ACCESS (explicit_deny)` |
| 9 | `EXEC-BOARD` | `Executive Board` | `USR-DIR-001` (`director@asperion.in`) | Director has global `SUPER_ADMIN` |
| 10 | `FIN-ACCOUNTS` | `Finance & Accounts` | `USR-FIN-002` (`finance@asperion.in`) | `finance=APPROVE`, `finance-workbench=APPROVE`, `procurement=APPROVE`, `dashboard=VIEW`, `analytics=VIEW`, `vault=VIEW`, `organization=EDIT (can_delegate=0)` |
| 11 | `PMO-DELIVERY` | `PMO & Engineering Delivery` | `USR-DEL-004` (`delivery@asperion.in`) | `pmo=MANAGE`, `sdlc=MANAGE`, `crm=MANAGE`, `strategy=MANAGE`, `operations=EDIT`, `teams=EDIT`, `sharepoint=EDIT`, `dashboard=VIEW`, `organization=EDIT (can_delegate=0)` |
| 12 | `INFOSEC` | `Information Security` | `USR-SOC-005` (`soc@asperion.in`) | `secops=MANAGE`, `infrastructure=MANAGE`, `guardrails=MANAGE`, `iso-standards=MANAGE`, `crypto-tools=MANAGE`, `itsm=MANAGE`, `operations=MANAGE`, `sdlc=VIEW`, `vault=VIEW`, `governance=VIEW`, `dashboard=VIEW`, `organization=EDIT (can_delegate=0)` |

---

## 3. Verification & Regression Results

- **Full Backend Pytest Suite:** **`337 passed, 8 subtests passed in 106.96s`** (`0` failed, `0` skipped).
- **Frontend Build & Lint:** `npm run build` (`2935` modules, `0` errors) and `npm run lint` (`177` files, `0` errors).
- **Chrome Department Switching (`http://localhost:5175/organization`):** `DEPT_SWITCH_ENABLED_COUNTS: {'FIN-ACCOUNTS': 7, 'QA-HR': 10, 'PMO-DELIVERY': 10, 'INFOSEC': 12}` (`CHROME_DEPT_SWITCH_ISOLATION_PASSED`, screenshot `docs/qa-evidence/org_dept_switch_fin_accounts.png`).
- **Chrome 8-Account E2E:** `CHROME_EMPLOYEE_PORTAL_E2E_PASSED` & `CHROME_ALL_8_ACCOUNTS_E2E_PASSED`.
- **Database & Finance Integrity:** `628` journals, `1,677` lines, `1,382` audit records, `3` closed periods, `0` unbalanced journals (unchanged).

---

## 4. Remaining Issues

- All changes remain uncommitted and unpushed for user review.

---

## 5. Final Live 8-Account Chrome & API Verification Evidence

- **Console Exceptions:** `0` (`CONSOLE_EXCEPTIONS=0`)
- **Account-Wise Live Results (`http://localhost:5175` → `http://127.0.0.1:8888`):**
  - `director@asperion.in` (`DIRECTOR`): `/api/v1/organization/overview=200`, `/api/v1/finance/invoices=200`, `CRUD+ARCHIVE temp dept=201/200/200`
  - `finance@asperion.in` (`FINANCE_HEAD`): `/api/v1/finance/invoices=200`, `/api/v1/hrms/employees=403`
  - `hr@asperion.in` (`HR_HEAD`): `/api/v1/hrms/employees=200`, `/api/v1/finance/invoices=403`
  - `delivery@asperion.in` (`DELIVERY_HEAD`): `/api/v1/pmo/projects=200`, `/api/v1/finance/invoices=403`
  - `soc@asperion.in` (`SOC_LEAD`): `/api/v1/cybersecurity/overview=200`, `/api/v1/finance/invoices=403`
  - `employee@asperion.in` (`EMPLOYEE`): `/api/v1/employees/me=200`, `/api/v1/organization/overview=403`
  - `client@zenith.com` (`CLIENT`): `/api/v1/portals/client/dashboard-data=200`, `/api/v1/employees/me=403`
  - `vendor@nexuscables.in` (`VENDOR`): `/api/v1/portals/vendor/dashboard-data=200`, `/api/v1/employees/me=403`
- **Finance Integrity (Before vs. After):** `journals=628`, `lines=1677`, `audit=1382`, `closed_periods=3`, `unbalanced=0` (unchanged).


---

## Simplified Department Management & 6-Step Wizard Redesign (2026-12-08)

### 1. Summary of Changes
- **File Updated:** `frontend/src/views/OrganizationView.tsx`
- **Main Page Simplified:**
  - Replaced the crowded multi-tab matrix with a clean **Department Management** view.
  - Displays **Active Departments** (`12`), **Total Employees** (`121`), and **Registered Modules** (`30`) KPIs, search + **Show Inactive** filter, **+ Create Department** modal, and a **Manage →** action per department.
- **Guided 6-Step Management Wizard (`Manage →`):**
  1. **1. Info** – Department name, code, description, and active status.
  2. **2. Head** – Assign Department Head (excludes `CLIENT` and `VENDOR`).
  3. **3. Members** – Add/remove team members (prevents duplicates and external accounts).
  4. **4. Modules** – Grouped into understandable categories (`Finance & Accounts`, `Human Resources`, `Engineering & Delivery`, `Information Security`, `Administration`, `Other Modules`).
  5. **5. Levels** – Configure permission level (`NO_ACCESS`, `VIEW`, `CREATE`, `EDIT`, `APPROVE`, `MANAGE`), `Data Scope`, and `Head Can Delegate`.
  6. **6. Review & Save** – Summary of changes with confirmation checkbox and `Confirm & Save`.

### 2. Verification Results
- **Backend RBAC & Department Pytest Suite:**
  - Command: `.\venv\Scripts\pytest.exe tests/test_department_organization_rbac.py tests/test_rbac_security.py -v -W ignore`
  - Result: **12 passed in 18.53s**
- **Frontend Build & Lint:**
  - `npm run build` (`tsc -b && vite build`): **2935 modules, 0 errors**
  - `npm run lint` (`oxlint`): **177 files, 0 errors** (720 warnings)
- **Live Chrome Browser QA (`http://localhost:5175/organization` as `director@asperion.in`):**
  - **Main Page:** PASS (`Department Management`, `ACTIVE DEPARTMENTS: 12`, `TOTAL EMPLOYEES: 121`, `REGISTERED MODULES: 30`, `+ Create Department`, `FIN-ACCOUNTS` with `Manage →`).
  - **6-Step Wizard (`FIN-ACCOUNTS`):** PASS across all 6 steps (`1. Info` → `2. Head` → `3. Members` → `4. Modules` → `5. Levels` → `6. Review & Save`), with **0 JavaScript console errors**.
  - **Behavior Note:** When 0 changes are made in the wizard, Step 6 disables `Confirm & Save (0 changes)` and omits the confirmation checkbox.
  - **UX Note:** At standard desktop viewport heights, the fixed bottom-right `Asperion Swarm Copilot AI` button can overlap the wizard's bottom-right `Next` button.
