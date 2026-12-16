# ASPERION OS 2.0 — APPLICATION MANAGEMENT QA REPORT

**Date:** 2026-12-15

## 1. Files Changed
- `asperion_stack/app/models/organization.py`: Added `RegisteredApplication` (`applications` table) and `ApplicationSubmenu` (`application_submenus` table with unique constraint `uq_app_submenu_code`).
- `asperion_stack/app/api/organization.py`: Added `/api/v1/organization/applications` (`GET`, `POST`, `PATCH`, `POST /toggle-status`) and `/api/v1/organization/applications/{app_id}/submenus` (`POST`, `PATCH`).
- `asperion_stack/frontend/src/views/ApplicationManagementView.tsx`: Created full Application Management UI (list table, search/filter, Add/Edit Application modal, Enable/Disable toggle, Submenu management modal).
- `asperion_stack/frontend/src/App.tsx`: Wired `/application-management` route to `ApplicationManagementView`.

## 2. RBAC & Security
- `POST /applications`, `PATCH /applications/{app_id}`, `POST /applications/{app_id}/toggle-status`, `POST /submenus`, `PATCH /submenus/{sub_id}` enforce `DIRECTOR` / `SUPER_ADMIN` role (`403` otherwise).
- `GET /applications` returns only `Active` applications and submenus to non-admin roles.

## 3. Build, Lint & Test Results
- **Frontend Build (`tsc -b && vite build`):** **PASSED** (0 errors, 3.34s).
- **Frontend Lint (`oxlint`):** **PASSED** (0 errors, 727 warnings).
- **Browser QA:** `NOT TESTED` (requires live server + authenticated browser session).
