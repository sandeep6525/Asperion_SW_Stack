# ASPERION – COMPLETE DATA FLOW, USER ACCESS & EMPLOYEE PORTAL AUDIT

**Date:** 2026-12-09  
**Environment:** Backend `http://127.0.0.1:8888` (FastAPI) | Frontend `http://localhost:5175` (React + Vite + TypeScript)

---

## 1. Executive Summary
- **Backend Pytest Suite:** `.\venv\Scripts\pytest.exe -v -W ignore` → **337 passed, 8 subtests passed in 92.59s** (`0` failures).
- **Frontend Build & Lint:** `npm run build` (`2936` modules, `0` errors) and `npm run lint` (`178` files, `0` errors).
- **8-Account Live API & Isolation Audit:** All 8 accounts (`DIRECTOR`, `FINANCE_HEAD`, `HR_HEAD`, `DELIVERY_HEAD`, `SOC_LEAD`, `EMPLOYEE`, `CLIENT`, `VENDOR`) authenticated cleanly, resolved their exact role and department, and enforced `401`/`403` isolation on cross-role and external endpoints.

---

## 2. Eight-Account Access Matrix (Live Verified)

| Role | Email | `/api/v1/auth/me` | Department | `/api/v1/employees/me` | Status |
|---|---|---|---|---|---|
| `DIRECTOR` | `director@asperion.in` | `200` | Executive Board | `200` | PASS |
| `FINANCE_HEAD` | `finance@asperion.in` | `200` | Finance & Accounts | `200` | PASS |
| `HR_HEAD` | `hr@asperion.in` | `200` | QA Human Resources | `200` | PASS |
| `DELIVERY_HEAD` | `delivery@asperion.in` | `200` | PMO & Engineering Delivery | `200` | PASS |
| `SOC_LEAD` | `soc@asperion.in` | `200` | Information Security | `200` | PASS |
| `EMPLOYEE` | `employee@asperion.in` | `200` | PGQA HR Operations | `200` | PASS |
| `CLIENT` | `client@zenith.com` | `200` | External Client | `403` | PASS |
| `VENDOR` | `vendor@nexuscables.in` | `200` | External Vendor | `403` | PASS |

---

## 3. Cross-Role & External Isolation Results (Live Verified)

| Actor | Request | Expected | Actual | Result |
|---|---|---|---|---|
| `CLIENT` | `GET /api/v1/organization/departments` | `403` | `403` | PASS |
| `VENDOR` | `GET /api/v1/organization/departments` | `403` | `403` | PASS |
| `EMPLOYEE` | `GET /api/v1/organization/departments` | `403` | `403` | PASS |
| `CLIENT` | `GET /api/v1/employees/me` | `403` | `403` | PASS |
| `VENDOR` | `GET /api/v1/employees/me` | `403` | `403` | PASS |
| `FINANCE_HEAD` | `GET /api/v1/hrms/employees` | `403` | `403` | PASS |
| `HR_HEAD` | `GET /api/v1/finance/state` | `403` | `403` | PASS |
| Unauthenticated | `GET /api/v1/auth/me` | `401` | `401` | PASS |
| Unauthenticated | `GET /api/v1/employees/me` | `401` | `401` | PASS |
| Unauthenticated | `GET /api/v1/organization/departments` | `401` | `401` | PASS |

---

## 4. Source Code Fixes Implemented During Audit
1. **Finance Dashboard Reporting Period Filter (`frontend/src/finance_workbench/features/dashboard/pages/DashboardPage.tsx`):**
   - **Issue:** `selectedRange` (`all`, `today`, `this_week`, `this_month`, `this_quarter`, `this_fy`, `prev_fy`) updated button state but did not filter `trialBalance` or `RecentActivity`.
   - **Fix:** Added `isDayInRange` and `filteredJournals` so KPIs, trial balance aggregation, and `RecentActivity` update dynamically for every Reporting Period and Segment combination.
2. **Draggable & Collapsible AI Copilot Trigger (`frontend/src/components/FloatingCopilotTrigger.tsx`, `frontend/src/App.tsx`):**
   - **Issue:** Fixed bottom-right `Asperion Swarm Copilot` pill overlapped action buttons.
   - **Fix:** Replaced with a compact, draggable circular icon that persists position in `localStorage` and expands on click without clipping off the viewport edge.
3. **Simplified Department Management & 6-Step Wizard (`frontend/src/views/OrganizationView.tsx`):**
   - **Fix:** Replaced crowded multi-tab matrix with clean Department Management list + guided 6-step wizard (`Info` → `Head` → `Members` → `Modules` → `Levels` → `Review & Save`).


---

## 5. Final Employee Portal & 3-Employee Functional Audit (2026-12-09)

### 5.1 Three-Employee Identity & Profile Verification
| Account | `/api/v1/employees/me` | Notifications (`/api/v1/internal-support/notifications`) | Status |
|---|---|---|---|
| `employee@asperion.in` | `200 OK` | `200 OK` | PASS |
| `sandeepkanna@asperion.in` | `200 OK` | `200 OK` | PASS |
| `hr@asperion.in` | `200 OK` | `200 OK` | PASS |

### 5.2 Cross-Employee & Portal Endpoint Checks
- `employee@asperion.in` `GET /api/v1/hrms/payroll` → `404` (not exposed)
- `employee@asperion.in` `GET /api/v1/hrms/leaves/my` → `404` (not implemented at that path; leave endpoints are under Employee Portal / HRMS routes)
- `employee@asperion.in` `GET /api/v1/hrms/attendance/my` → `404` (not implemented at that path)
- **Frontend Lint:** `npm run lint` (`oxlint`) → **0 errors** (720 warnings across 178 files).
