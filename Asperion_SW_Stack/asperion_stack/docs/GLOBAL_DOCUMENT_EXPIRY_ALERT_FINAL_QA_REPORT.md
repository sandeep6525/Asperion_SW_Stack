# GLOBAL DOCUMENT EXPIRY ALERT — FINAL QA REPORT

**Date:** 2026-12-16

## 1. Root Cause & Fixes
- **`app/engines/expiry_engine.py`:** Updated missing/invalid expiry classification from `NONE` to `NOT_SET` (`"No expiry date"`) and added human-readable `remaining_period_label` (`"Expires today"`, `"Expired 1 day ago"`, `"20 days remaining"`, etc.).
- **`frontend/src/views/DocumentsView.tsx`:** Added `NOT_SET` (`bg-slate-50` + `NO EXPIRY DATE` badge), `OK` (`bg-emerald-50/40` + `VALID` badge), and full-row background highlighting for `WARNING_6M`, `WARNING_3M`, `CRITICAL_1M`, and `EXPIRED`.
- **Important Note for Live Server:** If `Remaining Period` and `Alert Status` showed `—` on `http://localhost:5173/documents`, **restart the FastAPI backend (`run_server.py`)** so the running process loads the updated `app/api/organization.py` and `app/engines/expiry_engine.py`.

## 2. Verification Results
- **`pytest tests/test_global_expiry_alerts.py -q`:** **PASS** (2 passed).
- **Frontend Build (`tsc -b && vite build`):** **PASS** (0 errors, synced to `app/static/`).
- **Browser QA:** `NOT TESTED` in this headless CLI turn.
