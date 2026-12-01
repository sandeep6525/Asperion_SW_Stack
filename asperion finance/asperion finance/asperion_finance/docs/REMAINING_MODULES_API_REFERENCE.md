# ASPERION FINANCE — REMAINING MODULES API REFERENCE

**Server Architecture:** Python 3.13 HTTPServer + SQLite (WAL Mode)  
**Base URL:** `http://127.0.0.1:8080/api`  
**Authentication:** Bearer `<token>` header required for all authenticated endpoints.

---

## 1. Authentication & System Status

### `POST /api/auth/login`
- **Description:** Authenticates a persona or user credentials.
- **Request Body:** `{ "username": "local-admin", "password": "Admin@Asperion2026!" }` or `{ "user_id": "DEMO-ADMIN", "password": "..." }`
- **Response:** `{ "token": "...", "role": "admin", "username": "local-admin", ... }`

### `GET /api/health`
- **Description:** Reports core ledger integrity, record counts, and Ind AS balance check.
- **Response:**
  ```json
  {
    "status": "healthy",
    "accounting_standard": "Ind AS (Indian Accounting Standards)",
    "ledger_balanced": true,
    "balance_difference": 0.0,
    "records_count": 149,
    "journals_count": 158
  }
  ```

---

## 2. Operations & CFO Analytics

### `GET /api/ai-economics/analytics`
- **Description:** Returns configured AI providers, model rates, usage logs, and calculated unit economics.
- **Access:** All authenticated users (`admin`, `approver`, `analyst`, `founder`, `viewer`, etc.)
- **Response:**
  ```json
  {
    "providers": [ ... ],
    "usage_logs": [ ... ],
    "total_tokens": 56300000,
    "total_spend_inr": 17267.0,
    "total_requests": 22800,
    "cost_per_request_inr": 0.757,
    "monthly_revenue_inr": 1825000.0,
    "ai_cost_percentage_of_revenue": 0.95
  }
  ```

### `GET /api/batch-operations/summary`
- **Description:** Returns batch execution history and total records processed.
- **Access:** Role with `batch_operations.view`
- **Response:**
  ```json
  {
    "batches": [ ... ],
    "total_batches": 3,
    "total_records_processed": 480,
    "successful_records": 480,
    "failed_records": 0,
    "success_rate_pct": 100.0
  }
  ```

### `POST /api/journals/batch`
- **Description:** Atomically validates and posts multiple double-entry journal vouchers.
- **Access:** `admin`, `approver`, `founder`
- **Request Body:** `{ "journals": [ { "reference": "...", "day": "...", "segment": "...", "memo": "...", "lines": [...] } ] }`
- **Response:** `{ "posted_count": 3, "ids": [159, 160, 161] }`

### `GET /api/cfa-metrics`
- **Description:** Computes 8 CFA institutional metrics modules: DuPont 5-stage, EVA, liquidity, solvency, CCC, cash flow quality, Altman Z-Score, and equity multiples.
- **Response:** Full CFA institutional metrics dictionary.

---

## 3. Governance, Risk & Tax

### `GET /api/security/audit-summary`
- **Description:** Returns recent SHA-256 HMAC hash-linked audit entries and verification status.
- **Response:**
  ```json
  {
    "audit_entries": [ ... ],
    "total_audited_events": 284,
    "integrity_check": { "verified": true, "entries_checked": 284 },
    "failed_auth_lockouts": 0,
    "active_sessions_count": 11
  }
  ```

### `POST /api/guardrails/validate`
- **Description:** Validates statutory Indian corporate identifiers.
- **Request Body:** `{ "pan": "ABCDE1234F" }` or `{ "gstin": "27AABCA1234F1Z5" }` or `{ "ifsc": "HDFC0000541" }`
- **Response:** Validation result with `valid: boolean` and descriptive error message.

### `POST /api/reports/assemble`
- **Description:** Assembles formal statutory reporting pack with metadata, P&L, balance sheet, trial balance, and CIN headers.
- **Request Body:** `{ "period": "2026-11", "format": "pnl", "include_kpis": true }`
- **Response:** Assembled report dictionary with metadata, summary, statements, and segments.

### `POST /api/close`
- **Description:** Immutably freezes and locks an accounting period.
- **Access:** Strictly restricted to `admin`
- **Request Body:** `{ "period": "2026-11" }`
- **Response:** `{ "closed": "2026-11" }`

### `POST /api/integrate/gst-payment`
- **Description:** Posts statutory GSTR-3B tax settlement voucher into general ledger.
- **Access:** `admin`, `approver`, `founder`
- **Request Body:**
  ```json
  {
    "gross_output_gst": 20000,
    "itc_utilized": 5000,
    "net_cash_gst_payable": 15000,
    "day": "2026-11-20",
    "memo": "Statutory GST Challan Cash Settlement"
  }
  ```
- **Response:** Journal post confirmation.
