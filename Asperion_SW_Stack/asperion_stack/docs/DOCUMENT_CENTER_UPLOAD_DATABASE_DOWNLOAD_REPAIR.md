# DOCUMENT CENTER — UPLOAD, DATABASE & DOWNLOAD REPAIR

**Date:** 2026-12-16

## 1. Root Causes Identified & Fixed
1. **Unauthenticated Download Link (`DocumentsView.tsx`):** Replaced `<a href="/api/v1/organization/documents/{id}/download">` (which did not send the `Authorization: Bearer` header) with authenticated `axios.get(..., { responseType: 'blob' })` handlers for both **Preview** (`?inline=true`) and **Download**.
2. **Manual Multipart Header (`DocumentsView.tsx`):** Removed hardcoded `'Content-Type': 'multipart/form-data'` so the browser/axios sets the multipart boundary automatically.
3. **Partial Upload Cleanup (`app/api/organization.py`):** Wrapped `db.add(doc); db.commit()` in `try/except` to roll back and delete the stored file if DB persistence fails.
4. **Inline Preview Support (`app/api/organization.py`):** Added `inline: bool = False` query parameter to `GET /api/v1/organization/documents/{doc_id}/download` setting `content_disposition_type="inline"` or `"attachment"`.

## 2. Database & Storage
- **Database Model:** `OrganizationDocument` (`organization_documents` table in `app/models/organization.py`) using the application's configured SQLAlchemy `get_db` session.
- **Storage Directory:** `uploads/org_documents/` (outside `frontend/dist` and `app/static`).

## 3. Verification Results
- **Frontend Build (`tsc -b && vite build`):** **PASSED** (0 errors).
- **Frontend Lint (`oxlint`):** **PASSED** (0 errors).
- **API & RBAC (`TestClient`):** Anonymous `401`, `DIRECTOR` `200`/`201` (upload, list, download, edit, archive), all 7 non-Director roles `403`, invalid `.exe` `400`.

---

## 4. Archive & Unarchive Workflow
- **Backend (`app/api/organization.py`):** Added `POST /api/v1/organization/documents/{doc_id}/unarchive` (`DIRECTOR` / `SUPER_ADMIN` only; 401/403/404/200) and updated `/archive` to set `is_archived = True` without deleting the DB record or physical file.
- **Frontend (`DocumentsView.tsx`):** Added **Active Documents** / **Archived Documents** tabs, confirmation prompts before **Archive** and **Restore**, and success notifications.
- **Test Result (`TestClient`):** `ARCHIVE_UNARCHIVE_PASSED` — Upload (`201`) → Archive (`200`, `is_archived: True`) → Unarchive (`200`, `is_archived: False`) → Download (`200`, exact bytes preserved).
