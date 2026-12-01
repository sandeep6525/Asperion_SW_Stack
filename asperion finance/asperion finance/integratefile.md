# Asperion / YuktiPrep Finance Workbench — Integration & Architecture Guide

This document provides complete technical details, workflows, database schemas, API contracts, and integration steps for embedding or connecting the **Asperion / YuktiPrep Finance Workbench (v1.1 CFO Edition)** into your existing module.

---

## 1. Project Overview & Tech Stack

- **Purpose:** Institutional-grade, double-entry financial accounting, statutory compliance (Ind AS / Indian GST & TDS), treasury, and CFO analytics workbench.
- **Backend (`asperion_finance/finance/`):**
  - **Runtime:** Python 3.11+ (tested on Python 3.13), **100% standard library** (`http.server`, `sqlite3`, `json`, `hashlib`, `hmac`, `decimal`, `csv`) — **no `pip install` required**.
  - **Transport:** Loopback HTTP REST API (`127.0.0.1:8080` by default) with Bearer token authentication, rate limiting, brute-force lockout, and CSP/security headers.
- **Frontend (`asperion_finance/frontend/` → `asperion_finance/web_dist/`):**
  - **Stack:** React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack Query v5, React Router v7, Axios, Recharts, Zustand, Zod.
  - **Serving:** `finance/server.py` automatically serves the prebuilt React app from `web_dist/` (with SPA routing fallback to `index.html`), or falls back to the zero-dependency vanilla UI in `web/` if `web_dist/index.html` is absent.
- **Database:** SQLite (`data/finance.db` by default, configurable via `FINANCE_DB` environment variable) with WAL mode (`finance.db-wal`, `finance.db-shm`).

### Directory Structure

| Path | Role |
|---|---|
| `asperion_finance/finance/server.py` | HTTP server, routing, Bearer auth, RBAC, rate limiting, `/api/integrate/*` sub-ledger postings, static UI serving |
| `asperion_finance/finance/store.py` | SQLite schema initialization, Chart of Accounts (`ACCOUNTS`), 33 register `MODULES`, `DEFAULT_SEGMENTS`, journal posting, reversals, maker-checker transitions, HMAC-SHA256 audit chain, financial statements |
| `asperion_finance/finance/models.py` | Stateless financial calculation engines (`forecast`, `capital`, `unit-economics`, `appraisal`, `debt`, `wacc`, `simulation`, `dcf`, `metrics`, `variance`, `recognition`, `cap-table-waterfall`, `dilution-simulator`, `working-capital`, `ai-compute`, `scenarios`, etc.) |
| `asperion_finance/finance/cfo.py` | 8 CFO v1.1 planning engines (`cfo-three-statement`, `cfo-treasury`, `cfo-workforce`, `cfo-cohorts`, `cfo-fundraise`, `cfo-covenants`, `cfo-allocation`, `cfo-board`) |
| `asperion_finance/finance/connectors.py` | Webhook processing (Razorpay, Stripe, Bank APIs), Tally XML & GSTR-1 JSON exporters, OpenAPI spec generator |
| `asperion_finance/finance/guardrails.py` | Indian statutory format & compliance validators (PAN, GSTIN, IFSC, bank account) |
| `asperion_finance/finance/mcp_server.py` | Model Context Protocol (MCP) JSON-RPC endpoint (`/api/mcp`) |
| `asperion_finance/data/` | `finance.db`, `assumptions.json`, `cfo_examples.json` |
| `asperion_finance/frontend/` & `web_dist/` | React + TypeScript source and compiled production bundle |
| `asperion_finance/web/` | Legacy zero-dependency HTML/JS/CSS fallback UI |
| `asperion_finance/backend/` & `database/` | Empty directory placeholders (all active backend/DB code lives in `finance/`) |
| `asperion_finance/tests/` & `test_*.py` | Unit, HTTP, RBAC, core accounting, treasury, gateway settlement, and integration test suites |

### Full File Structure

```text
asperion_finance/
├── CHANGELOG.md
├── Dockerfile
├── MANIFEST.json
├── README.md
├── requirements.txt                  # Standard library only (Python 3.11+)
├── run.bat                           # Windows launcher (python -m finance.server)
├── run.sh                            # Linux/macOS launcher
├── finance.db                        # Empty root placeholder (active DB is data/finance.db)
├── dashboard_shot.png
├── test_backup_lifecycle.py
├── test_core_accounting.py
├── test_enterprise_integration.py
├── test_enterprise_workflows.py
├── test_first_four_modules.py
├── test_gateway_settlement.py
├── test_rbac_suite.py
├── test_remaining_modules.py
├── test_treasury_capital.py
│
├── finance/                          # Core Python backend package
│   ├── __init__.py
│   ├── server.py                     # HTTP server, auth/RBAC, rate-limit, API routes, static UI
│   ├── store.py                      # SQLite schema, COA, 33 modules, journals, audit chain
│   ├── models.py                     # Core financial & scenario calculation engines
│   ├── cfo.py                        # 8 CFO v1.1 planning engines
│   ├── connectors.py                 # Razorpay/Stripe webhooks, Tally XML, GSTR-1 JSON, OpenAPI
│   ├── guardrails.py                 # PAN, GSTIN, IFSC, bank account & guardrail checks
│   └── mcp_server.py                 # Model Context Protocol (MCP) JSON-RPC handler
│
├── data/                             # Runtime persistence & seed inputs
│   ├── finance.db                    # Active SQLite database (+ finance.db-wal, finance.db-shm)
│   ├── assumptions.json              # Default financial model inputs
│   ├── cfo_examples.json             # Illustrative CFO v1.1 model examples
│   └── backups/                      # Timestamped SQLite backup snapshots
│
├── frontend/                         # React 19 + TypeScript + Vite + Tailwind v4 source
│   ├── package.json
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── public/
│   │   ├── favicon.svg
│   │   └── icons.svg
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── App.css
│       ├── index.css
│       ├── vite-env.d.ts
│       ├── app/                      # App shell & routing setup
│       ├── assets/
│       ├── config/
│       ├── components/               # Reusable UI building blocks
│       │   ├── auth/
│       │   ├── charts/
│       │   ├── common/
│       │   ├── data-display/
│       │   ├── financial/
│       │   ├── layout/
│       │   └── ui/
│       ├── features/                 # Domain feature modules
│       │   ├── administration/
│       │   ├── ai-economics/
│       │   ├── architectures/
│       │   ├── audit/
│       │   ├── auth/
│       │   ├── banking/
│       │   ├── batch-operations/
│       │   ├── board-reports/
│       │   ├── business-tech/
│       │   ├── cap-table/
│       │   ├── cfo-workspace/
│       │   ├── controls-close/
│       │   ├── dashboard/
│       │   ├── dashboards/
│       │   ├── finance-registers/
│       │   ├── financial-health/
│       │   ├── gateway-settlement/
│       │   ├── investors/
│       │   ├── ledger/
│       │   ├── planning/
│       │   ├── receivables-payables/
│       │   ├── scenario-testing/
│       │   └── tax-compliance/
│       ├── hooks/
│       │   └── usePermissions.ts
│       ├── layouts/
│       │   ├── AuthLayout/
│       │   ├── MainLayout/
│       │   └── PrintLayout/
│       ├── pages/
│       │   ├── cfo/CfoWorkspacePage.tsx
│       │   ├── dashboard/DashboardPage.tsx
│       │   ├── ledger/LedgerJournalsPage.tsx
│       │   ├── modules/AllModulePages.tsx
│       │   ├── registers/FinanceRegistersPage.tsx
│       │   └── statements/ThreeStatementFinancialsPage.tsx
│       ├── services/
│       │   ├── apiClient.ts
│       │   ├── financeService.ts
│       │   ├── api/ (apiClient.ts, apiEndpoints.ts)
│       │   ├── auth/
│       │   └── export/
│       ├── store/ (AuthContext.tsx, UIContext.tsx)
│       ├── styles/ (global.css, theme.css, tokens.css)
│       ├── types/finance.ts
│       └── utils/formatters.ts
│
├── web_dist/                         # Compiled React production bundle (served by server.py)
│   ├── index.html
│   ├── favicon.svg
│   ├── icons.svg
│   └── assets/ (index-*.css, index-*.js)
│
├── web/                              # Legacy zero-dependency HTML/JS/CSS fallback UI
│   ├── index.html
│   ├── app.js
│   └── style.css
│
├── scripts/                          # Operational & maintenance scripts
│   ├── backup_manager.py
│   ├── seed_treasury.py
│   └── theme_migration_helper.py
│
├── tests/                            # Core test suite
│   ├── test_cfo.py
│   ├── test_finance.py
│   ├── test_http.py
│   ├── e2e/
│   ├── financial-integrity/
│   └── regression/
│
├── docs/                             # Architecture, API, RBAC, and audit documentation
│   ├── ARCHITECTURE.md
│   ├── PROJECT_ARCHITECTURE.md
│   ├── COMPLETE_SYSTEM_DATA_FLOW.md
│   ├── API.md / API_INVENTORY.md
│   ├── CFO_MODELS.md / CFO_WORKSPACE_API_REFERENCE.md
│   └── ... (module & audit reports)
│
├── backend/                          # Empty scaffold folders (src/, tests/)
└── database/                         # Empty scaffold folders (documentation/, migrations/, schemas/, seeds/)
```

---

## 2. Needed Database Schema (SQLite)

The database is initialized automatically by `finance.store.initialize(conn)` in `asperion_finance/finance/store.py`. You do **not** need manual SQL migrations to get started; pointing `FINANCE_DB` to a file path creates all tables and indexes on startup.

### Tables

1. **`journals`** — Immutable double-entry transaction headers
   ```sql
   CREATE TABLE IF NOT EXISTS journals(
       id INTEGER PRIMARY KEY,
       reference TEXT UNIQUE NOT NULL,
       day TEXT NOT NULL,                  -- YYYY-MM-DD
       entity TEXT NOT NULL,               -- e.g. 'Asperion'
       segment TEXT NOT NULL,              -- e.g. 'Corporate', 'YuktiPrep', 'Services', 'Asperion AI Studio', 'YuktiEnterprise'
       memo TEXT NOT NULL,
       reversal_of INTEGER UNIQUE REFERENCES journals(id)
   );
   ```

2. **`lines`** — Double-entry debit/credit line items (stored in **integer paise**, i.e., `1 INR = 100 paise`)
   ```sql
   CREATE TABLE IF NOT EXISTS lines(
       id INTEGER PRIMARY KEY,
       journal_id INTEGER NOT NULL REFERENCES journals(id),
       account TEXT NOT NULL,              -- Account code from Chart of Accounts (e.g. '1000', '4000')
       debit INTEGER NOT NULL,             -- Integer paise >= 0
       credit INTEGER NOT NULL             -- Integer paise >= 0
   );
   ```

3. **`records`** — Unified register store for all 33 enterprise modules with optimistic locking & maker-checker state
   ```sql
   CREATE TABLE IF NOT EXISTS records(
       id INTEGER PRIMARY KEY,
       module TEXT NOT NULL,               -- One of MODULES (e.g. 'invoice', 'bill', 'budget', 'risk', etc.)
       payload TEXT NOT NULL,              -- JSON object containing module-specific fields
       status TEXT NOT NULL DEFAULT 'draft', -- 'draft' | 'submitted' | 'approved' | 'rejected' | 'completed'
       version INTEGER NOT NULL DEFAULT 1, -- Optimistic concurrency version
       creator TEXT NOT NULL,              -- Actor username
       approver TEXT                       -- Checker username (must differ from creator)
   );
   ```

4. **`audit`** — Append-only, HMAC-SHA256 chained cryptographic audit log
   ```sql
   CREATE TABLE IF NOT EXISTS audit(
       id INTEGER PRIMARY KEY,
       at TEXT NOT NULL,                   -- UTC ISO-8601 timestamp
       actor TEXT NOT NULL,                -- Username
       action TEXT NOT NULL,               -- e.g. 'journal.post', 'record.transition', 'period.close'
       payload TEXT NOT NULL,              -- JSON payload
       prev_hash TEXT,                     -- Hash of previous audit row
       hash TEXT                           -- SHA-256 chain hash
   );
   ```

5. **`settings`** — Persisted JSON configuration (assumptions, custom segments, custom accounts, custom modules)
   ```sql
   CREATE TABLE IF NOT EXISTS settings(
       key TEXT PRIMARY KEY,               -- e.g. 'assumptions', 'custom_segments'
       payload TEXT NOT NULL               -- JSON object/array
   );
   ```

6. **`closed_periods`** — Hard accounting period locks
   ```sql
   CREATE TABLE IF NOT EXISTS closed_periods(
       period TEXT PRIMARY KEY             -- 'YYYY-MM' (e.g. '2026-11')
   );
   ```

### Indexes

```sql
CREATE INDEX IF NOT EXISTS idx_lines_journal ON lines(journal_id);
CREATE INDEX IF NOT EXISTS idx_lines_account ON lines(account);
CREATE INDEX IF NOT EXISTS idx_journals_day ON journals(day);
CREATE INDEX IF NOT EXISTS idx_journals_segment ON journals(segment);
CREATE INDEX IF NOT EXISTS idx_records_module ON records(module);
CREATE INDEX IF NOT EXISTS idx_records_status ON records(status);
CREATE INDEX IF NOT EXISTS idx_audit_at ON audit(at);
```

### Core Data Invariants
- **Integer Paise Precision:** All monetary values are converted to integer paise (`1/100` INR) before DB insertion to prevent floating-point rounding drift.
- **Double-Entry Balance:** Every journal requires $\sum \text{Debits} = \sum \text{Credits}$ before commit; unbalanced entries are rejected with HTTP `400`.
- **Idempotent Unique References:** `journals.reference` is `UNIQUE`, preventing duplicate postings on retries.
- **Period Locking:** Posting to a `day` whose `YYYY-MM` exists in `closed_periods` is rejected unless unlocked by an admin.
- **Single-Transaction Atomicity:** Business writes and `audit` log entries commit in the same SQLite transaction; errors trigger rollback.

### Default Chart of Accounts (`ACCOUNTS` in `finance/store.py`)
- **Assets (`1xxx`):** `1000` Cash in Bank & Aggregated Reserves, `1001` HDFC Primary Current, `1002` ICICI Gateway Escrow, `1003` SBI Statutory Tax Remittance, `1010` Treasury Liquid Overnight Yield, `1100` Trade Receivables, `1110` Payment Gateway In-Transit, `1200` Prepayments & Advances, `1300` GST Input Tax Credit (ITC), `1500` Computer Equipment & Hardware, `1590` Accumulated Depreciation (`contra_asset`).
- **Liabilities (`2xxx`):** `2000` Trade Payables (Creditors), `2100` Deferred Subscription Revenue, `2200` Corporate Tax Payable, `2210` Output GST Payable, `2220` TDS Payable (Sec 194J/C/192), `2230` PF & ESI Statutory Payable, `2300` Debt & Borrowings.
- **Equity (`3xxx`):** `3000` Share Capital, `3100` Share Premium, `3200` Opening Reserves.
- **Revenue (`4xxx`):** `4000` Subscription Revenue, `4100` Services Revenue, `4200` Bank Interest & Treasury Income.
- **Expenses (`5xxx`):** `5000` AI & Cloud Costs, `5010` Payment Gateway Charges, `5100` Salaries & Employee Benefits, `5200` Marketing & Student Acquisition, `5300` Administration & Operations, `5310` Legal & Professional / CA Fees, `5320` Software & SaaS Subscriptions, `5400` Interest & Bank Charges, `5500` Depreciation.

---

## 3. Full System Workflows

### A. Authentication & RBAC Workflow
1. All `/api/*` endpoints (except `/api/health`, `/api/openapi.json`, `/api/users`, `/api/auth/login`, `/api/auth/demo-login`) require `Authorization: Bearer <TOKEN>`.
2. Tokens are validated using constant-time `secrets.compare_digest`. Non-loopback IPs have rate limiting (300 reads/min, 120 writes/min) and brute-force lockout (10 failed attempts in 5 minutes).
3. **Production User Configuration:** Set the `FINANCE_USERS` environment variable to a JSON object mapping usernames to `{ "token": "<secret>", "role": "<role>" }`:
   - `admin`: Full access — ledger posting, records, approvals, period close/unlock, settings.
   - `approver`: Ledger posting, record approvals, integrations.
   - `analyst`: Models, assumptions, creating/editing/submitting draft records, completing approved records.
   - `founder`: Executive cap table, approvals, integrated postings.
   - `viewer`: Read-only state, reports, audit verification, CSV/statutory exports.

### B. Register & Maker-Checker Approval Workflow
Used across all 33 modules (`budget`, `invoice`, `bill`, `bank_reconciliation`, `tax_calendar`, `fixed_asset`, `funding_pipeline`, `risk`, `control`, `close_task`, `subscription`, `cost_allocation`, `bank_account`, `investor`, `investor_update`, `payout_batch`, `stakeholder_view`, `business_plan`, `capital_milestone`, `pricing_tier`, `acquisition_funnel`, `compute_delivery`, `people_operations`, `architecture_spec`, `strategic_objective`, `implementation_mechanism`, `cfa_benchmark`, `gateway_escrow`, `ai_provider`, `ai_log`, `batch_job`, `planning_calc`, `financial_scenario`).

1. **Create Draft:** `POST /api/records/{module}` (with `title`, `owner`, and module fields) → inserts into `records` with `status = 'draft'`, `version = 1`, `creator = <actor>`.
2. **Edit Draft:** `POST /api/records/update/{id}` → allowed only while `status == 'draft'`.
3. **State Transitions (`POST /api/transition/{id}`):** Requires `{ "version": <current_version>, "status": "<target>" }`:
   - `draft` → `submitted` (Maker submits)
   - `submitted` → `approved` or `rejected` (Checker reviews; **enforces `actor != creator`**)
   - `approved` → `completed`
   - `rejected` / `completed` → terminal states.
   - Stale `version` returns validation error (`Stale version; reload`).

### C. Double-Entry Journal & Sub-Ledger Integration Workflow
1. **Direct Posting:** `POST /api/journals` (roles: `admin`, `approver`) validates account codes, closed periods, positive amounts, and $\sum \text{Debits} = \sum \text{Credits}$, then inserts `journals` + `lines` + `audit`.
2. **Batch Posting:** `POST /api/journals/batch` posts multiple balanced journals atomically.
3. **Automated Sub-Ledger Postings (`POST /api/integrate/{type}`):**
   - `invoice`: Dr `1100` (Total) | Cr `4000`/`4100` (Taxable) + Cr `2210` (Output GST)
   - `bill`: Dr Expense (`5000`–`5500`) + Dr `1300` (GST ITC) | Cr `2220` (TDS) + Cr `2000` (Net Payable)
   - `bill-payment`: Dr `2000` | Cr Bank (`1000`–`1003`)
   - `invoice-collection`: Dr Bank | Cr `1100`
   - `tds-payment`: Dr `2220` | Cr `1000`
   - `gst-payment`: Dr `2210` | Cr `1300` (ITC utilized) + Cr `1000` (Cash paid)
   - `gateway-settlement`: Dr `1000` (Net) + Dr `5010` (Fee) + Dr `1300` (GST on fee) | Cr `1100`/`1110` (Gross)
   - `subscription`: Dr `1000` | Cr `2100` (Deferred Revenue)
   - `revenue-recognition`: Dr `2100` | Cr `4000` (Subscription Revenue)
   - `depreciation`: Dr `5500` | Cr `1590` (Accumulated Depreciation)
   - `capital`: Dr `1000` | Cr `3000` (Share Capital) + Cr `3100` (Share Premium)
   - `bank-transfer`, `bank-charge`, `bank-interest`, `payout-batch`

### D. Financial Planning & CFO Engines Workflow
- `POST /api/calculate/{engine}` executes stateless calculations without writing to the ledger.
- Core engines: `forecast`, `capital`, `unit-economics`, `appraisal`, `debt`, `wacc`, `simulation`, `dcf`, `metrics`, `variance`, `recognition`, `cap-table-waterfall`, `dilution-simulator`, `working-capital`, `ai-compute`, `scenarios`.
- CFO v1.1 engines: `cfo-three-statement`, `cfo-treasury`, `cfo-workforce`, `cfo-cohorts`, `cfo-fundraise`, `cfo-covenants`, `cfo-allocation`, `cfo-board`.
- Inputs can be persisted via `POST /api/assumptions` into `settings` (`key = 'assumptions'`).

### E. Period Close, Audit Verification & Statutory Exports
- **Close Period:** `POST /api/close` (`{ "period": "YYYY-MM" }`, admin only) locks the month in `closed_periods`. `POST /api/unlock-period` unlocks it.
- **Verify Audit Chain:** `GET /api/audit/verify` recomputes and verifies the SHA-256 hash chain across all `audit` rows.
- **Exports:** `GET /api/export` (Trial Balance CSV), `GET /api/connectors/export` (Tally XML / GSTR-1 JSON).
- **Webhooks:** `POST /api/webhooks/{provider}` verifies HMAC signatures (`X-Razorpay-Signature`, `Stripe-Signature`, `X-Webhook-Signature`) and stages/processes payment events.

---

## 4. How to Integrate Into Your Existing Module

### Option 1: Sidecar / Microservice Integration (Recommended)
Run `asperion_finance` as an isolated service and communicate over HTTP REST + Bearer Token:
1. Copy `asperion_finance/finance/` and `asperion_finance/data/` (or point `FINANCE_DB` to your persistent storage path).
2. Configure `FINANCE_USERS` in your environment with a strong random service token for your existing module:
   ```sh
   export FINANCE_DB="/path/to/your/finance.db"
   export FINANCE_USERS='{"your-module":{"token":"YOUR_LONG_RANDOM_SECRET","role":"admin"},"checker":{"token":"CHECKER_SECRET","role":"approver"}}'
   python -m finance.server
   ```
3. From your existing module, call the REST API (`http://127.0.0.1:8080/api/...`) with `Authorization: Bearer YOUR_LONG_RANDOM_SECRET`:
   - Sync invoices/bills/collections via `POST /api/integrate/invoice`, `/api/integrate/bill`, `/api/integrate/gateway-settlement`.
   - Read live Trial Balance, P&L, Balance Sheet, and register state via `GET /api/state`.
   - Run forecasts/KPIs via `POST /api/calculate/{engine}`.
4. **Adapter Rule:** Always pass an idempotent, unique `reference` per business transaction so retries never double-post.

### Option 2: Direct Python Library Integration
If your existing module is written in Python 3.11+:
1. Add `asperion_finance/` to your `PYTHONPATH` (or copy the `finance/` package into your codebase).
2. Import the pure calculation engines or database store directly:
   ```python
   from finance.store import connect, initialize, post, statements, create_record, transition
   from finance.models import ENGINES

   conn = connect("path/to/finance.db")
   initialize(conn)

   # Run stateless calculation
   forecast_result = ENGINES["forecast"]({...})

   # Post a balanced journal inside a transaction
   with conn:
       post(conn, {
           "reference": "INV-2026-001",
           "day": "2026-12-01",
           "entity": "Asperion",
           "segment": "YuktiPrep",
           "memo": "Subscription invoice",
           "lines": [
               {"account": "1100", "debit": 1180.0, "credit": 0},
               {"account": "4000", "debit": 0, "credit": 1000.0},
               {"account": "2210", "debit": 0, "credit": 180.0},
           ],
       }, actor="your-module")
   ```

---

## 5. Running & Verification Commands

- **Start the server (Windows):**
  ```powershell
  cd asperion_finance
  py -m finance.server
  ```
- **Run unit & integration tests:**
  ```powershell
  cd asperion_finance
  py -m unittest discover -s tests -v
  ```
- **Backup SQLite safely (while running):** Use Python `sqlite3.Connection.backup()` rather than copying `finance.db` alone while WAL writes are active.
