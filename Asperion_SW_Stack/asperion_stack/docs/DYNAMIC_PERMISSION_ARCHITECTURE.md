# Asperion OS — Dynamic Permission Architecture

## 1. Super Admin Protection (`USR-DIR-001` / `DIRECTOR`)
- `DIRECTOR` (`USR-DIR-001`) always resolves `SUPER_ADMIN` (`GLOBAL` scope, `["all"]` + all 30 registered modules).
- `PATCH /api/v1/admin/users/USR-DIR-001` blocks role downgrade (`400 Bad Request`) and self-deactivation.

## 2. Permission Levels, Scopes & Registry Validation (`app/core/permissions.py`)
- **Levels:** `NO_ACCESS` < `VIEW` < `CREATE` < `EDIT` < `APPROVE` < `MANAGE` < `SUPER_ADMIN` (system-only for `DIRECTOR`).
- **Data Scopes:** `OWN`, `ASSIGNED`, `TEAM`, `DEPARTMENT`, `ORGANIZATION`, `GLOBAL`.
- **Registry Validation:** `PUT /departments/{id}/permissions` and `PUT /users/{uid}/permissions` validate every `module_id` against `REGISTRY_BY_ID` (`400 Bad Request` on unknown/fake modules).

## 3. Inheritance & Anti-Escalation (`app/core/security.py`, `app/api/organization.py`)
1. `DIRECTOR` (`SUPER_ADMIN`) bypasses normal department restrictions.
2. Non-`DIRECTOR` users resolve: Role Defaults → Active Department Permissions → User Overrides.
3. Explicit DENY (`is_explicit_deny=True` or `NO_ACCESS` at department level) cannot be overridden by delegated admins or user overrides.
4. Non-`DIRECTOR` users can never receive `SUPER_ADMIN` level (`403` on grant; capped to `MANAGE` if encountered).
5. Cross-department isolation enforces `DepartmentMember.department_role in ("HEAD", "ADMIN")` for mutations and department membership for `/dashboard-data` (`403 Forbidden` across departments).
