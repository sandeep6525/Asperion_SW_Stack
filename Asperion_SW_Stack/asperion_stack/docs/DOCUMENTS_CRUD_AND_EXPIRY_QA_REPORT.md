# DOCUMENTS MODULE — COMPLETE CRUD & EXPIRY QA REPORT

**Date:** 2026-12-17

## 1. Files Changed
- `asperion_stack/app/api/organization.py`: Added `DELETE /api/v1/organization/documents/{doc_id}` (soft-delete with `is_archived = True`, `DIRECTOR` / `SUPER_ADMIN` only).
- `asperion_stack/frontend/src/views/DocumentsView.tsx`: Added **Edit** modal (`PATCH /documents/{id}`) and **Delete** action with confirmation (`DELETE /documents/{id}`), preserving expiry summary cards, full-row colors, preview, download, renew, archive, and restore.

## 2. Verification Results
- **`pytest tests/test_global_expiry_alerts.py -q`:** **PASS** (2 passed).
- **Frontend Build (`tsc -b && vite build`):** **PASS** (0 errors, synced to `app/static/`).
- **Browser QA:** `NOT TESTED` in this headless CLI turn.
