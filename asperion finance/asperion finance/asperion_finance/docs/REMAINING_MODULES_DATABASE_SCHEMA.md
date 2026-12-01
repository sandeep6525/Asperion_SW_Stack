# ASPERION FINANCE — REMAINING MODULES DATABASE SCHEMA

**Database:** SQLite 3 (WAL Mode, `PRAGMA foreign_keys = ON`)  
**Database File:** `data/finance.db`

---

## 1. Core Relational Tables

### 1. `journals`
Primary table storing all balanced accounting vouchers.
```sql
CREATE TABLE IF NOT EXISTS journals (
    id INTEGER PRIMARY KEY,
    reference TEXT UNIQUE NOT NULL,
    day TEXT NOT NULL,
    entity TEXT NOT NULL,
    segment TEXT NOT NULL,
    memo TEXT NOT NULL,
    reversal_of INTEGER UNIQUE REFERENCES journals(id)
);
```

### 2. `lines`
Individual debit and credit postings strictly balancing to zero for each journal.
```sql
CREATE TABLE IF NOT EXISTS lines (
    id INTEGER PRIMARY KEY,
    journal_id INTEGER NOT NULL REFERENCES journals(id),
    account TEXT NOT NULL,
    debit INTEGER NOT NULL,  -- In cents (e.g. 100 = ₹1.00)
    credit INTEGER NOT NULL  -- In cents (e.g. 100 = ₹1.00)
);
```

### 3. `records`
Document store for the 32 registered corporate financial modules.
```sql
CREATE TABLE IF NOT EXISTS records (
    id INTEGER PRIMARY KEY,
    module TEXT NOT NULL,
    payload TEXT NOT NULL,  -- JSON serialized attributes
    status TEXT NOT NULL DEFAULT 'draft',  -- 'draft' | 'submitted' | 'approved' | 'rejected'
    version INTEGER NOT NULL DEFAULT 1,
    creator TEXT NOT NULL,
    approver TEXT
);
```

### 4. `audit`
Cryptographic tamper-evident hash-chained audit log.
```sql
CREATE TABLE IF NOT EXISTS audit (
    id INTEGER PRIMARY KEY,
    at TEXT NOT NULL,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    payload TEXT NOT NULL,
    prev_hash TEXT,
    hash TEXT
);
```

### 5. `closed_periods`
Immutable registry of frozen accounting periods.
```sql
CREATE TABLE IF NOT EXISTS closed_periods (
    period TEXT PRIMARY KEY  -- YYYY-MM
);
```

---

## 2. Dynamic Modules Registry in `records`

| Module Key | Human Label | Schema Payload Structure |
|---|---|---|
| `ai_provider` | AI Providers & Fleet | `{ title, owner, provider, model, input_cost_per_m, output_cost_per_m, monthly_budget, status, api_key_masked, latency_ms, context_window }` |
| `ai_log` | AI Telemetry Log | `{ title, owner, provider, model, prompt_tokens, completion_tokens, total_cost, project, student_requests, date }` |
| `batch_job` | Batch Operations Run | `{ title, owner, batch_id, job_type, total_records, success_count, failed_count, status, approval_status, created_by, executed_at, notes }` |
| `financial_scenario` | Scenario Stress-Test | `{ title, owner, name, type, growth_shock_pct, opex_shock_pct, churn_rate_pct, runway_months, cash_shortfall_inr, created_by, created_at, notes }` |
| `cfa_benchmark` | CFA Core Benchmarks | `{ title, owner, target_roe_pct, target_roic_pct, wacc_pct, min_current_ratio, min_defensive_interval_days, max_debt_to_equity, min_altman_z_score }` |
| `tax_calendar` | Tax & Statutory Calendar | `{ title, owner, act, due_date, status, form_type }` |
| `invoice` | GST Sales Invoices | `{ title, owner, customer_name, gstin, taxable_amount, gst_amount, total_amount, due_date }` |
| `bill` | Trade Payables | `{ title, owner, vendor_name, amount, expense_account, gst_itc_amount, tds_amount, due_date }` |
