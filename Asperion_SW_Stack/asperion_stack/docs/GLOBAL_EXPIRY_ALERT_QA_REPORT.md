# GLOBAL EXPIRY ALERT & RENEWAL QA REPORT

**Date:** 2026-12-16

## 1. Implementation
- **Shared Engine (`app/engines/expiry_engine.py`):** Calendar-month threshold classification (`EXPIRED`, `CRITICAL_1M`, `WARNING_3M`, `WARNING_6M`, `OK`) with month-end and leap-year handling.
- **Backend Endpoints (`app/api/organization.py`):**
  - `GET /api/v1/organization/expiry-alerts`: Aggregates `OrganizationDocument` and `ISOCertificationMaster` expiry statuses (`DIRECTOR` / `SUPER_ADMIN` only).
  - `POST /api/v1/organization/documents/{doc_id}/renew`: Updates dates/file, increments `version`, and recalculates expiry status.
  - `GET /api/v1/organization/documents`: Includes server-computed `expiry_status` and `remaining_days`.
- **Frontend (`frontend/src/views/DocumentsView.tsx`):** Full-row background highlighting (`bg-blue-50`, `bg-orange-50`, `bg-red-50`, `bg-red-100` + `EXPIRED` badge), expiry filter, and **Renew** modal.

## 2. Test Results
- **Expiry Engine (`expiry_engine.py`):** **PASS** (7m=`OK`, 5m=`WARNING_6M`, 2m=`WARNING_3M`, 20d=`CRITICAL_1M`, today=`CRITICAL_1M`, yesterday=`EXPIRED`).
