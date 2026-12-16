# EXPIRY TEST DATA — LIVE DATABASE & BROWSER VERIFICATION

**Date:** 2026-12-16

## 1. Root Cause
- Previous expiry tests ran against an isolated in-memory SQLite database (`sqlite:///:memory:`), so those test records were not present in the live application database.

## 2. Live Database Insertion (`INSERTED=6`)
Inserted 6 active (`is_archived = false`) QA test documents via `POST /api/v1/organization/documents` with valid PDFs stored in `uploads/org_documents/`:
- `EXPIRY TEST - 7 MONTHS` (`QA-EXP-7M`) → `OK`
- `EXPIRY TEST - 5 MONTHS` (`QA-EXP-5M`) → `WARNING_6M` (Blue row)
- `EXPIRY TEST - 2 MONTHS` (`QA-EXP-2M`) → `WARNING_3M` (Orange row)
- `EXPIRY TEST - 20 DAYS` (`QA-EXP-20D`) → `CRITICAL_1M` (Full red row)
- `EXPIRY TEST - EXPIRES TODAY` (`QA-EXP-TODAY`) → `CRITICAL_1M` (Full red row)
- `EXPIRY TEST - EXPIRED` (`QA-EXP-PAST`) → `EXPIRED` (Red row + `EXPIRED` badge)

## 3. Browser QA
- `NOT TESTED` in this headless turn — refresh `http://localhost:5173/documents` as Director to view all 6 highlighted rows.
