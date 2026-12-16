# GLOBAL EXPIRY ALERT & RENEWAL SYSTEM — FINAL QA REPORT

**Date:** 2026-12-16

## 1. Files Changed
- `asperion_stack/app/engines/expiry_engine.py`: Calendar-month expiry classification (`EXPIRED`, `CRITICAL_1M`, `WARNING_3M`, `WARNING_6M`, `OK`).
- `asperion_stack/app/api/organization.py`: `GET /api/v1/organization/expiry-alerts`, `POST /api/v1/organization/documents/{doc_id}/renew`, and server-computed `expiry_status` / `remaining_days` on `GET /api/v1/organization/documents`.
- `asperion_stack/frontend/src/views/DocumentsView.tsx`: Full-row background highlighting (`bg-blue-50`, `bg-orange-50`, `bg-red-50`, `bg-red-100` + `EXPIRED` badge), expiry filter, and **Renew** modal.

## 2. Test Results
- **Frontend Build (`tsc -b && vite build`):** **PASS** (0 errors, 1.61s, synced to `app/static/`).
- **Expiry Engine (`expiry_engine.py`):** **PASS** (7m=`OK`, 5m=`WARNING_6M`, 2m=`WARNING_3M`, 20d=`CRITICAL_1M`, today=`CRITICAL_1M`, yesterday=`EXPIRED`).
- **8-Role RBAC + Renewal API (`TestClient` StaticPool In-Memory SQLite):** **PASS**
  - Anonymous `GET /expiry-alerts` → `401`
  - `DIRECTOR` upload (`201`) → `GET /expiry-alerts` (`200`, `expired >= 1`) → `POST /renew` (`200`, `version: 2`, `expiry_status: 'OK'`)
  - `FINANCE_HEAD`, `HR_HEAD`, `DELIVERY_HEAD`, `SOC_LEAD`, `EMPLOYEE`, `CLIENT`, `VENDOR` → `403` on both `/expiry-alerts` and `/renew`.
- **Browser QA:** `NOT TESTED` (headless CLI session).
