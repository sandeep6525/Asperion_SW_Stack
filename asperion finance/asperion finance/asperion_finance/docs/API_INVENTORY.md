# API INVENTORY: Asperion Finance Workbench

## 1. Authentication & Security
- **Header Format**: `Authorization: Bearer <token>`
- **Identity Resolution**: `GET /api/users` returns all registered user personas and bearer tokens on loopback.
- **Role Enforcement**: Every request resolves the calling `actor` and `role` before executing database queries or modifications.

---

## 2. API Endpoints Catalog

### A. State, Accounts & Hierarchy
| Method | Endpoint | Description | Permitted Roles |
|--------|----------|-------------|-----------------|
| `GET` | `/api/state` | Returns the entire runtime state: actor, role, user profile, accounts, modules, records, statements (P&L, BS, CF, TB, ratios), segments, assumptions, CFO examples, journals, and closed periods. | All authenticated |
| `GET` | `/api/health` | Health check endpoint returning system status, Ind AS status, ledger integrity, record counts, and uptime. | Public / Loopback |
| `GET` | `/api/users` | List of system personas and local tokens for development and switching. | Public / Loopback |
| `GET` | `/api/accounts` | Detailed Chart of Accounts (code, name, kind, description). | All authenticated |
| `POST` | `/api/accounts` | Add a new account to the Chart of Accounts. | Admin, Approver, Founder |
| `GET` | `/api/segments` | List of business segments. | All authenticated |
| `POST` | `/api/segments` | Add a new business segment. | Admin, Approver, Founder |
| `GET` | `/api/modules` | List of all 27 registered enterprise modules. | All authenticated |
| `POST` | `/api/modules` | Add a custom register module. | Admin, Approver, Founder |
| `POST` | `/api/assumptions` | Persist global financial assumptions (development spend, burn, capital). | All authenticated |
| `POST` | `/api/seed` | Reset and seed full sample business records and journals for demonstration. | Admin, Approver, Founder |

### B. Double-Entry General Ledger & Journals
| Method | Endpoint | Description | Permitted Roles |
|--------|----------|-------------|-----------------|
| `POST` | `/api/journals` | Post a balanced double-entry journal entry. Validates $\sum \text{Debit} = \sum \text{Credit}$ and verifies period is not locked. | Admin, Approver, Founder |
| `POST` | `/api/journals/batch` | Post an array of double-entry journals atomically in a single transaction. | Admin, Approver, Founder |
| `GET` | `/api/export` | Export the current trial balance as CSV (`text/csv`). | All authenticated |
| `POST` | `/api/close` | Lock an accounting period (`YYYY-MM`). Rejects subsequent journal entries in that period. | Admin only |

### C. 27 Enterprise Operating Registers
| Method | Endpoint | Description | Permitted Roles |
|--------|----------|-------------|-----------------|
| `POST` | `/api/records/{module}` | Create a draft record in any of the 27 register modules. | All authenticated (Stakeholders restricted to stakeholder modules) |
| `POST` | `/api/records/batch` | Bulk insert records into a specified register module. | All authenticated |
| `POST` | `/api/records/update/{id}`| Update record payload and increment optimistic version. | All authenticated |
| `POST` | `/api/records/delete/{id}`| Delete a draft record. | Creator or Approver/Admin |
| `POST` | `/api/transition/{id}` | Maker-checker status transition (`draft` $\rightarrow$ `submitted` $\rightarrow$ `approved` / `rejected` $\rightarrow$ `completed`). | Approval requires Admin, Approver, or Founder |

### D. Sub-Ledger Posting Integrations
| Method | Endpoint | Integrated Posting Description |
|--------|----------|--------------------------------|
| `POST` | `/api/integrate/invoice` | Generates balanced journal: Dr 1100 (AR), Cr 4000/4100 (Rev), Cr 2210 (GST). |
| `POST` | `/api/integrate/bill` | Generates balanced journal: Dr 5000+ (Exp), Dr 1300 (ITC), Cr 2000 (AP), Cr 2220 (TDS). |
| `POST` | `/api/integrate/bill-payment` | Dr 2000 (AP), Cr 1000 (Bank). |
| `POST` | `/api/integrate/tds-payment` | Dr 2220 (TDS Payable), Cr 1000 (Bank). |
| `POST` | `/api/integrate/gst-payment` | Dr 2210 (GST Output), Cr 1300 (ITC), Cr 1000 (Bank). |
| `POST` | `/api/integrate/gateway-settlement` | Dr 1000 (Bank net), Dr 5010 (Gateway fee), Dr 1300 (ITC on fee), Cr 1100 (AR gross). |
| `POST` | `/api/integrate/subscription` | Dr 1000 (Bank), Cr 2100 (Deferred Revenue). |
| `POST` | `/api/integrate/revenue-recognition` | Dr 2100 (Deferred Revenue), Cr 4000 (Subscription Revenue). |
| `POST` | `/api/integrate/depreciation` | Dr 5500 (Depreciation Expense), Cr 1590 (Accumulated Depreciation). |
| `POST` | `/api/integrate/capital` | Dr 1000 (Bank), Cr 3000 (Share Capital), Cr 3100 (Securities Premium). |
| `POST` | `/api/integrate/bank-transfer` | Dr Destination Bank Account, Cr Source Bank Account. |
| `POST` | `/api/integrate/bank-charge` | Dr 5400 (Bank Charges), Cr Bank Account. |
| `POST` | `/api/integrate/bank-interest` | Dr Bank Account, Cr 4200 (Interest Income). |
| `POST` | `/api/integrate/payout-batch` | Dr Expense/Payable Account, Cr Bank Account. |

### E. 50 Analytical Engines
| Method | Endpoint | Engine Group | Purpose |
|--------|----------|--------------|---------|
| `POST` | `/api/calculate/{engine_key}` | Planning & Corporate | Executes any of the 50 registered algorithms (e.g. `cfo-three-statement`, `cfo-treasury`, `cap-table-waterfall`, `dcf`, `wacc`, `scenarios`, `ai-compute`, `aging-analysis`, etc.) with provided JSON input. |

### F. Compliance, Reports & Connectors
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/connectors` | Lists active external connectors (Razorpay, Stripe, HDFC Bank, ICICI, GSTN, Tally). |
| `GET` | `/api/connectors/export?target=tally` | Exports double-entry journals in standard Tally XML format. |
| `GET` | `/api/connectors/export?target=gstn` | Exports GSTR-1 compliant JSON payload for statutory e-filing. |
| `POST` | `/api/guardrails/validate` | Validates PAN, GSTIN, IFSC, or Bank Account numbers against regulatory checksum rules. |
| `GET` | `/api/guardrails` | Returns complete system guardrails compliance report. |
| `GET` | `/api/audit` | Returns immutable audit log records. |
| `GET` | `/api/audit/verify` | Recomputes and verifies HMAC-SHA256 Merkle chain integrity across all audit records. |
| `POST` | `/api/reports/assemble` | Generates structured board, MOR, or statutory report packages. |
| `POST` | `/api/webhooks/{provider}` | Webhook listener for payment capture, gateway settlements, and bank sweeps. |
| `POST` | `/api/mcp` | Model Context Protocol server messaging interface for AI finance agents. |

