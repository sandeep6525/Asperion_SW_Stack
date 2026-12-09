# Asperion OS — RBAC Endpoint Audit & Registration Report

**Date:** 2026-12-08  
**Status:** Verified (Uncommitted / Unpushed for Review)

---

## 1. Root Cause of `/api/v1/employees/me` Error

1. **Stale Backend Process on Port 8000:**  
   The frontend dev server at `http://localhost:5173` proxies `/api` to `http://127.0.0.1:8000` by default. While `/api/v1/employees/me`, `/api/v1/employees/`, and `/api/v1/employees` were registered in `app/core/security.py` (`API_PREFIX_MODULE_MAP`) and active on the updated backend on port `8888` (`http://localhost:5175`), the older backend process on port `8000` had not been restarted, so `rbac_auth_middleware` rejected `/api/v1/employees/me` as unregistered.

---

## 2. Endpoint Registration & Permission Mappings

In `app/core/security.py` (`API_PREFIX_MODULE_MAP`):

- `("/api/v1/employees/me", ["portal-employee", "hrms", "organization", "dashboard", "finance", "pmo", "secops"])`
- `("/api/v1/employees/", ["hrms", "organization", "portal-employee", "finance", "pmo", "secops"])`
- `("/api/v1/employees", ["hrms", "organization", "portal-employee", "finance", "pmo", "secops"])`

In `app/core/permissions.py` (`MODULE_PERMISSION_REGISTRY`):

- `portal-employee` `allowed_roles`: `["DIRECTOR", "FINANCE_HEAD", "HR_HEAD", "DELIVERY_HEAD", "SOC_LEAD", "EMPLOYEE"]`, `data_scope`: `"OWN"`.
- `CLIENT` and `VENDOR` have only `portal-client` / `portal-vendor` and are blocked (`403`) at both `rbac_auth_middleware` and `_reject_external` in `app/api/employees.py`.

---

## 3. Complete OpenAPI Route Audit

- **Total `/api/v1/*` Operations Audited:** `541` (`GET`, `POST`, `PUT`, `PATCH`, `DELETE` across all routers)
- **Mapped Non-Auth Operations:** `535`
- **Public/Auth Operations (`/api/v1/auth/*`):** `6`
- **Unregistered Operations Found:** **`0`**

---

## 4. Role-Wise API & Chrome E2E Results

- **`GET /api/v1/employees/me`:**
  - `DIRECTOR`, `FINANCE_HEAD`, `HR_HEAD`, `DELIVERY_HEAD`, `SOC_LEAD`, `EMPLOYEE`: `200 OK` (each receives only their own token-derived profile).
  - `CLIENT`, `VENDOR`: `403 Forbidden`.
  - Unauthenticated: `401 Unauthorized`.
- **RBAC & Profile Test Suites:**
  - `test_department_organization_rbac.py`, `test_rbac_security.py`, `test_employee_profiles_rbac.py`: **`12 passed in 27.91s`** (`0` failed).
  - Full backend suite: **`336 passed, 8 subtests passed in 99.72s`** (`0` failed).
  - Frontend build (`npm run build`): `2935` modules, **`0` errors**.
  - Frontend lint (`npm run lint`): `177` files, **`0` errors**.

---

## 5. Remaining Notes

- If running the frontend on `http://localhost:5173`, restart the backend process on port `8000` so it loads the updated `app/core/security.py` (`API_PREFIX_MODULE_MAP`), or use `http://localhost:5175` (connected to `127.0.0.1:8888`).
- All changes remain uncommitted and unpushed for review.
