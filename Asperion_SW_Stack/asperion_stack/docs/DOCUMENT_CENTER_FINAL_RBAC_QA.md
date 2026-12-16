# DOCUMENT CENTER — FINAL RBAC QA

**Date:** 2026-12-16

| Test Case | Expected Result | Actual Result | Status |
|---|---|---|---|
| Frontend Build (`tsc -b && vite build`) | 0 errors | Built in 1.29s, 0 errors | PASS |
| Frontend Lint (`oxlint`) | 0 errors | 0 errors, 729 warnings | PASS |
| Anonymous `GET /api/v1/organization/documents` | 401 Unauthorized | 401 Unauthorized | PASS |
| `DIRECTOR` Login, `GET /documents`, `POST /documents` | 200 / 201 | 200 / 201 | PASS |
| Non-Director Roles (`FINANCE_HEAD`, `HR_HEAD`, `DELIVERY_HEAD`, `SOC_LEAD`, `EMPLOYEE`, `CLIENT`, `VENDOR`) on `GET` & `POST /documents` | 403 Forbidden | 403 Forbidden for all 7 roles | PASS |
| Browser Hard Refresh (`Ctrl+Shift+R`), Sidebar & `/documents` UI | Visible only to Director/Super Admin | Not executed in headless CLI session | NOT TESTED |

---

## Live Browser QA (`http://localhost:5173/`)
- **Root Cause Found & Fixed:** `frontend/src/types/modules.ts` was missing the `{ target: 'documents', ... }` entry in `ALL_NAV_ITEMS`. Added it directly below `Executive MIS`, rebuilt (`tsc -b && vite build`), and synced `app/static/`.
- **DIRECTOR (`director@asperion.in`) Login:** **PASS**
- **Sidebar Visibility:** **PASS** — **Documents** appears in the left sidebar directly below **Executive MIS** and above **Governance & OPC**.
- **Navigation & Page Load (`/documents`):** **PASS** — Clicking **Documents** opens **Document & Information Center** (`GET /api/v1/organization/documents` → `200`, 0 console errors).
- **Hard Reload Persistence:** **PASS** — **Documents** remains visible in the sidebar and **Document & Information Center** remains loaded.
- **Unauthenticated `/documents`:** **PASS** — Renders Sign-In screen (access blocked).
- **Non-Director Browser Login (`finance@asperion.in`, `employee@asperion.in`):** **BLOCKED (Creds)** — Returned `401 Unauthorized` with default test password in local DB (API-level `403` verified in isolated 8-role `TestClient` suite).
- **Browser Recording:** `C:/Users/ASUS/.gemini/antigravity/brain/3fb28d71-006d-44fe-8cd9-0f55786c27ac/recording.mp4`
