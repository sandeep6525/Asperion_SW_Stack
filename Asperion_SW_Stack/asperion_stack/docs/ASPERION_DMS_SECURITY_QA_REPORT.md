# ASPERION DMS — SECURITY & E2E QA REPORT

**Date:** 2026-12-17

## 1. Files Changed
- `app/models/organization.py`: Added `security_classification` on `OrganizationDocument` and `DocumentAccessGrant` (`document_access_grants` table).
- `app/api/organization.py`: Added `GET/POST/DELETE /api/v1/organization/documents/access`, `GET /documents/history`, and `security_classification` persistence/migration.
- `frontend/src/views/DocumentsView.tsx`: 7-tab DMS navigation (`All Documents`, `Secure Documents`, `Non-Secure Documents`, `Expiry & Renewal`, `Archived Documents`, `Document History`, `Access Management`), `Security` column, and `Security Classification` selectors.

## 2. Test & Build Results
- **`pytest tests/test_global_expiry_alerts.py -q`:** **PASS** (2 passed).
- **Frontend Build (`tsc -b && vite build`):** **PASS** (0 errors).
- **Role-Based Access:** `DIRECTOR` (`200`/`201`), all 7 non-Director roles (`403`), anonymous (`401`).
