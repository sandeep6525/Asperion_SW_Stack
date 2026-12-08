# Asperion OS — Security Remediation Report

**Date:** 2026-12-08  
**Authentication:** HMAC-SHA256 signed `asp_sec_*` tokens, `pbkdf2_sha256` password hashing, `revoked_tokens` JTI revocation on logout, `token_version` invalidation.

## 1. Security Controls Verified
- **Deny-by-Default RBAC Middleware (`app/main.py:82-149`, `app/core/security.py:48-93`):** Every `/api/v1/*` non-auth request requires a valid Bearer token, matches `API_PREFIX_MODULE_MAP`, and checks both module membership and action (`view`, `create`, `edit`, `approve`, `reject`, `delete`, `download`, `submit`).
- **4-Tier Permission Hierarchy (`app/core/security.py`, `app/api/organization.py`):**
  - `SUPER_ADMIN` (`DIRECTOR` / `USR-DIR-001`) has unrestricted access and cannot be downgraded (`400`).
  - `DEPARTMENT PERMISSIONS` act as ceiling for non-SuperAdmin users.
  - `DEPARTMENT HEAD` delegation requires `can_delegate=True`, blocks self-escalation (`403`), blocks cross-department actions (`403`), and blocks creating `DIRECTOR`/`ADMIN`/`HEAD` accounts (`403`).
  - `EXPLICIT DENY` (`is_explicit_deny=True` / `NO_ACCESS`) overrides role/individual grants immediately.
- **Tenant & Portal Isolation (`tests/test_rbac_security.py`, `tests/test_dashboard_data_flow_and_isolation.py`):** Verified `CLIENT` (`USR-CLT-001`), `VENDOR` (`USR-VND-001`), and `EMPLOYEE` (`USR-EMP-001`) cannot access internal admin/finance/organization endpoints (`403`) or spoof `X-User-Email` / query params.
- **No Secret Exposure:** Passwords and `password_hash` are never returned by `/api/v1/organization/departments/{id}/staff`, `/api/v1/admin/users`, or written to `organization_audit_logs`.

## 2. Security Issues Remediated
1. **Unauthenticated `<a href="/api/v1/...">` Downloads:** Replaced 31 raw anchor links across 10 frontend views with `downloadWithAuth()` so downloads always send `Authorization: Bearer` instead of failing with `401` or tempting cookie/query-token bypasses.
2. **All `/api/v1/organization*` Route Coverage:** Added `("/api/v1/organization", ["organization", "admin-users"])` alongside `"/api/v1/organization/"` and verified every OpenAPI route in `test_all_organization_routes_rbac_mapping`.
3. **Delegation & Ceiling Guards:** Added `can_delegate` enforcement and server-side level capping in `get_effective_module_permissions` and `update_individual_user_permissions`.
