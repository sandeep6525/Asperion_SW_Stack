# Asperion OS — Unified Dynamic Architecture

**Date:** 2026-12-08  
**Backup Created:** `backups/asperion_full_arch_20261208_143821.db`  
**Status:** Implemented & Verified (Uncommitted / Unpushed for Review)

---

## 1. Central Identity System

Every authenticated session (`POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/impersonate`, and `rbac_auth_middleware`) resolves the user strictly from the signed token (`asp_sec_*`) and database via `resolve_identity_context(db, user)` and `resolve_user_permissions_with_departments(db, user)` in `app/core/security.py`:

- `user_uid` / `id`
- `name`
- `email`
- `role` (`DIRECTOR`, `FINANCE_HEAD`, `HR_HEAD`, `DELIVERY_HEAD`, `SOC_LEAD`, `EMPLOYEE`, `CLIENT`, `VENDOR`)
- `department_id` & `department` (primary active department)
- `department_ids` (all active `DepartmentMember` department IDs)
- `managed_department_ids` (departments where `department_role` is `HEAD`, `ADMIN`, or `MANAGER`)
- `designation` (`Employee.designation` or `UserAccount.title`)
- `reporting_manager` (`Employee.reporting_manager` or `Department.head_name`)
- `employee_id` (`Employee.emp_code` or `UserAccount.user_uid`)
- `module_permissions` & `authorized_modules`
- `data_scope` (`OWN`, `ASSIGNED`, `TEAM`, `DEPARTMENT`, `ORGANIZATION`, `GLOBAL`)
- `is_active`

Frontend `AuthContext.tsx` consumes this identity and exposes `useAuth()`, `useModuleAccess(moduleId)`, `<PermissionGate>`, and `<ScopeContextBar>` (`frontend/src/components/PermissionGate.tsx`).

---

## 2. Central Authorization & Data-Scope Engine

- **Permission Levels:** `NO_ACCESS` < `VIEW` < `CREATE` < `EDIT` < `APPROVE` < `MANAGE` < `SUPER_ADMIN`
- **Data Scopes:** `OWN`, `ASSIGNED`, `TEAM`, `DEPARTMENT`, `ORGANIZATION`, `GLOBAL`
- **Permission Hierarchy:** `SUPER ADMIN` → `DEPARTMENT PERMISSIONS` → `DEPARTMENT HEAD DELEGATED PERMISSIONS` → `INDIVIDUAL STAFF PERMISSIONS`
- **Core Enforcement Rules (`app/core/security.py` & `app/main.py`):**
  1. `rbac_auth_middleware` enforces JWT validation, token revocation (`RevokedToken`), `token_version` invalidation, and `API_PREFIX_MODULE_MAP` prefix + HTTP-method action checks (`view`, `create`, `edit`, `delete`).
  2. Explicit denies (`is_explicit_deny=True` or `NO_ACCESS`) always win across department inheritance and individual overrides.
  3. Individual overrides cannot grant modules or levels above the user's configured department ceiling.
  4. `CLIENT` and `VENDOR` accounts are excluded from internal department inheritance and blocked (`403`) from all internal endpoints.
  5. `EMPLOYEE` (`MEMBER`-only) accounts do not inherit the `organization` admin module from department rules.
  6. `get_data_scope_context(db, actor, module_id)` and `filter_records_by_scope(...)` provide uniform record-level filtering by `OWN`, `TEAM`, `DEPARTMENT`, `ORGANIZATION`, and `GLOBAL`.

---

## 3. Unified Data Flow

```
Frontend Action
  → Authenticated API Request (Bearer token)
  → rbac_auth_middleware (401/403 prefix & action check)
  → Endpoint Dependency & Role/Dept Authority Check
  → get_data_scope_context / filter_records_by_scope
  → SQLAlchemy DB Operation
  → Audit Logging (OrganizationAuditLog / Finance Audit / AuthAudit)
  → JSON Response
  → Frontend State & AuthContext Refresh (refreshProfile)
```

---

## 4. Role-Aware Dashboards & Dynamic Profiles

- **Executive MIS (`app/api/dashboard.py` & `DashboardView.tsx`):** Computes live SQL KPIs and returns **only** the pillars authorized for the logged-in user's role/modules (`financials`, `people_hrms`, `delivery_pmo`, `governance_compliance`, `secops`, `procurement`, `infrastructure`).
- **Unified Employee Profiles (`app/api/employees.py` & `EmployeePortalView.tsx`):** Replaces hardcoded `ADT-EMP-001` defaults with `/api/v1/employees/me`, `/api/v1/employees` (role & department scoped), `/api/v1/employees/{id}`, and `/api/v1/employees/{id}/audit-logs`.
- **Client & Vendor Portals (`app/api/portals.py`, `ClientPortalView.tsx`, `VendorPortalView.tsx`):** Strictly scoped to `tenant_scope` (`Zenith Global` / `VEN-002`) with `403` isolation on cross-tenant requests.
