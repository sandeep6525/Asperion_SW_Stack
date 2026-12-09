# Asperion OS — Department-Wise Permission Isolation Report

**Date:** 2026-12-08  
**Backup Created:** `backups/asperion_dept_iso_20261208_163915.db`  
**Status:** Verified (Uncommitted / Unpushed for Review)

---

## 1. Root Cause & Fixes

1. **Frontend State Clearing (`OrganizationView.tsx`):** `loadDeptDetail(deptId)` previously did not clear `deptPerms`, `draftPerms`, `dirtyModules`, and `members` before fetching the newly selected department, allowing stale permissions to remain visible briefly when switching departments. Fixed by clearing state immediately at the start of `loadDeptDetail`.
2. **Clear Access Layer Labels (`OrganizationView.tsx`):** Added explicit badges in `2. Module Access` distinguishing **Global Super Admin Access (Director Only)**, **Department Access**, **Delegated Access (Head → Staff)**, and **Individual Access (Staff Overrides)**, and removed `SUPER_ADMIN` from department permission level dropdowns.
3. **Backend `SUPER_ADMIN` Guard (`app/api/organization.py`):** `PUT /api/v1/organization/departments/{dept_id}/permissions` now explicitly rejects `permission_level == "SUPER_ADMIN"` (`HTTP 400`), ensuring `SUPER_ADMIN` is reserved solely for the Director account.
4. **Database Audit (`asperion.db`):** Confirmed `0` `SUPER_ADMIN` rows in `department_permissions`, and each active department has its own independent rule count (`QA-HR`: 11, `FIN-ACCOUNTS`: 7, `PMO-DELIVERY`: 10, `INFOSEC`: 12, `PGQA-HR-001`: 7, `111/sandeepkanna`: 2).

---

## 2. Verification Results

- **Department Isolation & RBAC Tests (`test_department_organization_rbac.py`, `test_rbac_security.py`):** **`12 passed in 26.40s`** (`0` failed), including `test_department_permission_isolation_matrix`.
- **Frontend Build & Lint:** `npm run build` (`2935` modules, `0` errors) and `npm run lint` (`177` files, `0` errors).
- **Database & Finance Integrity:** Preserved (`628` journals, `1,677` lines, `1,382` audit records, `3` closed periods, `0` unbalanced journals).

---

## 3. Remaining Risks

- All changes remain uncommitted and unpushed for user review.
