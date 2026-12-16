# ITSM & CMDB + OPERATIONS & BCP/DR — BUTTON FUNCTIONAL QA REPORT

**Date:** 2026-12-16

## 1. ITSM & CMDB Operations (`app/api/itsm.py` & `frontend/src/views/ITSMView.tsx`)
| Action / Button | API Endpoint | Method | Status |
|---|---|---|---|
| Register CI Node | `/api/v1/itsm/cmdb/nodes` | POST | Wired |
| Edit CI | `/api/v1/itsm/cmdb/nodes/{ci_id}` | PATCH | Wired |
| Sync Now | `/api/v1/itsm/sync` | POST | Wired |
| New Change Request | `/api/v1/itsm/changes` | POST | Wired |
| Approve / Reject (CAB) | `/api/v1/itsm/changes/{change_id}/cab-review` | POST | Wired |
| Problem KEDB & 5-Whys | `/api/v1/itsm/problems` | GET / POST / PATCH | Wired |
| Self-Healing Runbooks | `/api/v1/itsm/runbook-fixes/{fix_id}/execute` | POST | Wired |
| Draft Procurement LOI | `/api/v1/itsm/procurement-lois` | POST / PATCH | Wired |

## 2. Operations & BCP/DR Ledger (`app/api/enterprise_operations.py` & `frontend/src/views/OperationsView.tsx`)
| Action / Button | API Endpoint | Method | Status |
|---|---|---|---|
| Verify Cryptographic Chain | `/api/v1/operations/ledger/verify` | POST | Wired |
| Create Hot Snapshot | `/api/v1/operations/bcp-dr/snapshots/create` | POST | Wired |
| Snapshot Restore Drill | `/api/v1/operations/bcp-dr/snapshots/{snapshot_id}/test-restore` | POST | Wired |
| Checkpoint & Vacuum | `/api/v1/operations/telemetry/vacuum` | POST | Wired |
| DPDP Consent Register | `/api/v1/operations/dpdp/consents` | GET / POST | Wired |
| SRE Telemetry & SLA Matrix | `/api/v1/operations/telemetry/live` | GET | Wired |
