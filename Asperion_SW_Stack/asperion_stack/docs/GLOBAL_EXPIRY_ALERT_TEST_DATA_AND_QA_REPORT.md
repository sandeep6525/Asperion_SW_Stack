# GLOBAL EXPIRY ALERT — TEST DATA & QA REPORT

**Date:** 2026-12-16

## 1. Test Data Matrix (`tests/test_global_expiry_alerts.py`)
| Test Record | Expiry Offset | Expected Status | Actual Status |
|---|---|---|---|
| `TEST-EXP-001` | +7 months | `OK` | `OK` (PASS) |
| `TEST-EXP-002` | +5 months | `WARNING_6M` | `WARNING_6M` (PASS) |
| `TEST-EXP-003` | +2 months | `WARNING_3M` | `WARNING_3M` (PASS) |
| `TEST-EXP-004` | +20 days | `CRITICAL_1M` | `CRITICAL_1M` (PASS) |
| `TEST-EXP-005` | Today | `CRITICAL_1M` | `CRITICAL_1M` (PASS) |
| `TEST-EXP-006` | Yesterday | `EXPIRED` | `EXPIRED` (PASS) |

## 2. Bug Found & Fixed During QA
- **`app/api/organization.py` (`get_global_expiry_alerts`):** `ISOCertificationMaster` uses `expiry_date` (not `valid_until`). Updated to `getattr(c, "expiry_date", None) or getattr(c, "valid_until", None)`.

## 3. Verification Results
- **`pytest tests/test_global_expiry_alerts.py -q`:** **2 passed** (4.78s) — covers leap-year/month-end math, all 6 expiry states, `/expiry-alerts` aggregation, `/renew` (`version: 2`, `expiry_status: "OK"`), anonymous `401`, and 7 non-Director roles `403`.
- **Frontend Build (`tsc -b && vite build`):** **PASS** (0 errors).
- **Browser QA:** `NOT TESTED` (headless CLI session).
