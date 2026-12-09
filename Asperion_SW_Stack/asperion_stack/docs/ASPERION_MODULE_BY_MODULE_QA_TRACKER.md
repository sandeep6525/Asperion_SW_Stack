# ASPERION – MODULE-BY-MODULE QA TRACKER

**Date:** 2026-12-09  
**Process:** Sequential Module-by-Module Testing (`Module 1 → Test → Fix → Retest → Approve → Module 2`)

---

## Module 1: `dashboard` (Executive MIS) — **PASS**
- **Frontend Files:** `frontend/src/views/DashboardView.tsx`
- **Backend Endpoints Tested:** `GET /api/v1/analytics/overview`
- **Access-Level Results (Live API):**
  - `DIRECTOR` (`director@asperion.in`): `200 OK`
  - `FINANCE_HEAD` (`finance@asperion.in`): `200 OK`
  - `HR_HEAD` (`hr@asperion.in`): `403 Forbidden`
  - `EMPLOYEE` (`employee@asperion.in`): `403 Forbidden`
  - `CLIENT` (`client@zenith.com`): `403 Forbidden`
  - `VENDOR` (`vendor@nexuscables.in`): `403 Forbidden`
  - Unauthenticated: `401 Unauthorized`
- **Failures Discovered:** None.
- **Final Status:** **PASS**

---

## Next Up
- **Module 2:** `organization` (Organization & Department Management) — `NOT TESTED` (in this sequential tracker)

---

## Module 2: `organization` (Organization & Department Management) — **PASS**
- **Frontend Files:** `frontend/src/views/OrganizationView.tsx`
- **Backend Routers:** `app/api/organization.py`
- **Endpoints Tested:**
  - `GET /api/v1/organization/departments`
  - `GET /api/v1/organization/overview`
  - `GET /api/v1/organization/departments/1`
  - Full CRUD, head assignment, member assignment/removal, individual permissions, and ceiling enforcement via `tests/test_department_organization_rbac.py`
- **Access-Level Results (Live API):**
  - `DIRECTOR` (`director@asperion.in`): `list=200 | overview=200 | dept/1=200`
  - `FINANCE_HEAD` (`finance@asperion.in`): `list=200 | overview=200 | dept/1=403` (isolated from HR dept)
  - `HR_HEAD` (`hr@asperion.in`): `list=200 | overview=200 | dept/1=200` (own HR dept)
  - `EMPLOYEE` (`employee@asperion.in`): `list=403 | overview=403 | dept/1=403`
  - `CLIENT` (`client@zenith.com`): `list=403 | overview=403 | dept/1=403`
  - `VENDOR` (`vendor@nexuscables.in`): `list=403 | overview=403 | dept/1=403`
  - Unauthenticated: `list=401`
- **Automated Pytest:** `.\venv\Scripts\pytest.exe tests/test_department_organization_rbac.py -v -W ignore` → **5 passed in 14.69s**
- **Browser QA (from previous step):** `http://localhost:5175/organization` → **PASS** (`0` JS console errors, 6-step wizard verified).
- **Final Status:** **PASS**

---

## Next Up
- **Module 3:** `hrms` (HRMS & Employee Management) — `NOT TESTED`
