# Data Flow Verification Matrix
**Asperion Corporate Finance & Operations Workbench**  
*Date of Verification: 18 November 2026*  
*Scope: Modules 1–4 End-to-End Pipeline*

---

## 1. Pipeline Verification Summary

Every interaction across the first four modules follows an authenticated, typed, and permission-checked data pipeline.

| Module | UI Component | API Endpoint | HTTP Method | Auth Role Perms | Backend Logic | Database Table(s) | Response Model | Frontend State Binding |
|---|---|---|---|---|---|---|---|---|
| **M1: Overview** | `FinancialKPIs` | `/api/state` | GET | `VIEW_DASHBOARD` | `statements(c)` | `journals`, `lines`, `accounts` | `AppState.statements` | 10 KPI Cards, `healthScore` |
| **M1: Overview** | `MetricDetailModal` | Client derivation | — | `VIEW_DASHBOARD` | Accounts breakdown | `accounts`, `lines` | Detailed formula dict | Drilldown dialog |
| **M1: Overview** | `DashboardFilters` | `/api/segments`, `/api/state` | GET | `VIEW_DASHBOARD` | Segment filter | `journals`, `lines` | Segment `trial_balance` | Re-filtered KPIs & charts |
| **M1: Overview** | `CashFlowChart` | `/api/state` | GET | `VIEW_DASHBOARD` | Cash trajectory | `lines` (account `1000`) | Array of monthly points | Area chart |
| **M1: Overview** | `RevenueExpenseChart` | `/api/state` | GET | `VIEW_DASHBOARD` | Income vs Burn | `lines` (`4000`, `5000`) | Quarterly points | Grouped bar chart |
| **M1: Overview** | `CapitalStructureChart`| `/api/state` | GET | `VIEW_DASHBOARD` | Balance Sheet | `lines` (`1000`-`3999`) | Equity, Debt, Assets | Donut chart |
| **M1: Overview** | `SegmentPerformance` | `/api/state` | GET | `VIEW_DASHBOARD` | Segment statements | `lines.segment` | Array of segment metrics | Margin matrix table |
| **M1: Overview** | `FinancialHealthChart` | `/api/state` | GET | `VIEW_DASHBOARD` | Ratios & Invariant | Trial balance ratios | 6-axis score dict | Radar chart |
| **M1: Overview** | `ExpenseAllocationChart`| `/api/state` | GET | `VIEW_DASHBOARD` | Expense accounts | `lines` (class `5000`) | Name & amount pairs | Pie chart |
| **M2: Business & Tech** | Segment Table | `/api/segments` | GET | `VIEW_REPORTS` | `get_segments(c)` | `settings` (`custom_segments`) | Array of segments | Table list |
| **M2: Business & Tech** | Add Segment Modal | `/api/segments` | POST | `MANAGE_SETTINGS` | `add_segment(c)` | `settings`, `audit` | Created segment | Refreshed segment list |
| **M2: Business & Tech** | Update Segment Modal | `/api/segments/update` | POST | `MANAGE_SETTINGS` | `update_segment(c)` | `settings`, `audit` | Success status | Updated segment rows |
| **M2: Business & Tech** | Archive Toggle | `/api/segments/archive`| POST | `MANAGE_SETTINGS` | `archive_segment(c)`| `settings`, `audit` | Updated segment list | Toggled archived badge |
| **M2: Business & Tech** | Tech Infrastructure | `/api/records/compute_delivery` | GET / POST | `VIEW_REPORTS` / `CREATE_RECORDS` | `create_record(c)` | `records` (`compute_delivery`) | Record document | Infrastructure table & cards |
| **M2: Business & Tech** | Departmental Budget | `/api/records/budget` | GET / POST | `VIEW_REPORTS` / `MANAGE_BUDGET` | `create_record(c)` | `records` (`budget`) | Record document | Budget vs actual cards |
| **M2: Business & Tech** | 8-Pillar Matrix | `/api/integration-matrix` | GET | `VIEW_REPORTS` | `get_integration_matrix` | Rule definitions | 8-pillar alignment score | Matrix status cards |
| **M3: CFA Metrics** | Ratio Tabs | `/api/cfa-metrics` | GET | `VIEW_CFO_WORKSPACE`| `cfa-metrics` engine | `lines`, `journals`, `records` | 8-category analytical pack | 18+ Ratio cards |
| **M3: CFA Metrics** | 5-Stage DuPont Tree | `/api/cfa-metrics` | GET | `VIEW_CFO_WORKSPACE`| DuPont decomposition | `statements(c)` | `dupont_analysis` dict | Visual hierarchical tree |
| **M3: CFA Metrics** | Benchmark Comparison | `/api/cfa-metrics` | GET | `VIEW_CFO_WORKSPACE`| Benchmark delta | `records` (`cfa_benchmark`) | Registered benchmarks | Comparative bar chart |
| **M3: CFA Metrics** | Altman Z-Score | `/api/cfa-metrics` | GET | `VIEW_CFO_WORKSPACE`| Altman EM formula | Balance sheet + P&L | Credit risk score & zone | Risk gauge & status badge |
| **M4: Architectures** | 5-Layer Blueprint | `/api/architectures-and-strategies` | GET | `VIEW_REPORTS` | Architecture engine | Built-in + `records` | 5-layer matrix | Tabbed architecture cards |
| **M4: Architectures** | Strategic Roadmaps | `/api/records/strategic_objective` | GET / POST | `VIEW_REPORTS` / `MANAGE_STRATEGY`| OKR document store | `records` (`strategic_objective`)| Roadmap object list | Multi-horizon OKR list |
| **M4: Architectures** | Scenario Simulator | Client dynamic model | — | `VIEW_REPORTS` | Stress test formulas | Real GL baseline | Live simulated KPIs | Parameter sliders & chart |

---

## 2. Authentication & Authorization Enforcement

Every inbound API call is intercepted by `finance.server.Handler.identity()`.
1. The `Authorization: Bearer <token>` header is parsed.
2. The token is matched against `server.users` using constant-time string comparison (`secrets.compare_digest`).
3. If token is invalid or missing, an HTTP `403 Forbidden` or `401 Unauthorized` is returned immediately.
4. For write operations (`POST`), the actor's assigned role is verified:
   - `admin`, `approver`, `founder`: Full write access (journals, segments, settings, records).
   - `analyst`: Maker write access (create records, draft journals).
   - `auditor`, `investor`, `lender`, `tax_officer`: Read-only; write requests return `PermissionError('Read-only role')`.

---

## 3. Database Persistence & Integrity Handshake

1. **Transactional Integrity**: All updates to `journals`, `lines`, `settings`, and `records` execute within SQLite transactions (`with connect(DB) as c:`).
2. **Double-Entry Constraint**:
   $$\sum \text{Debit} - \sum \text{Credit} = 0.00$$
   Any imbalance halts execution and prevents transaction commitment.
3. **Audit Ledger**: All significant administrative and ledger mutations append an immutable record to the `audit` table with user, timestamp, entity type, and details.
