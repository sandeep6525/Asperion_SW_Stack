# First Four Data Flow Audit
**Asperion Corporate Finance & Operations Workbench**  
*Date of Audit: 18 November 2026*  
*Scope: First 4 Sidebar Modules (Overview, Business & Tech Integration, CFA Metrics Hub, Architectures & Strategies)*  
*Stack: React 19 + TypeScript + Vite + Tailwind CSS + Python 3.13 + SQLite 3*

---

## 1. Executive Summary

This audit assesses the complete end-to-end data flow, API request/response cycles, backend database persistence, authorization middleware, calculation integrity, and frontend state bindings across the first four primary sidebar modules of Asperion Finance.

The system relies on a unified, high-integrity double-entry accounting engine (`finance.store` and `finance.server`), an analytical modeling engine (`finance.models` / `finance.cfo`), and a central hydrated state architecture (`/api/state`) complemented by dedicated analytical endpoints (`/api/cfa-metrics`, `/api/architectures-and-strategies`, `/api/integration-matrix`, `/api/segments`).

---

## 2. Architecture & Data Flow Map

```
┌────────────────────────────────────────────────────────┐
│             React 19 Frontend Components               │
│   (DashboardPage, BusinessTech, CfaMetrics, ArchStrat) │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│            API Service Layer & Client Interceptor      │
│     (financeService.ts, apiClient.ts with Bearer token)│
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│           Python HTTP Server (finance.server)          │
│        Authentication & RBAC Token Authorization       │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│       Calculation Engines & Invariant Verification     │
│   (statements(), ENGINES['cfa-metrics'], DuPont, etc.) │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│                  SQLite Database Layer                 │
│      (journals, lines, records, settings, audit)       │
└────────────────────────────────────────────────────────┘
```

---

## 3. Module-by-Module Audit

### 3.1 Module 1: Overview (Executive Dashboard - `/dashboard`)
- **Primary Data Source**: Hydrated app state from `GET /api/state` (`state.statements.trial_balance`, `state.segments`, `state.records`, `state.journals`).
- **Data Flow**:
  1. Component consumes `useAuth().state`.
  2. Segment filtering routes between consolidated `trial_balance` and segment-specific `trial_balance`.
  3. KPI cards derive totals using account prefixes (`1000` for cash, `1100` for AR) and normalized account kinds (`asset`, `liability`, `equity`, `income`/`revenue`, `expense`).
  4. Real-time balance sheet difference checked against `difference == 0.00`.
- **Chart Data Lineage**:
  - `CashFlowChart`: Models dynamic cash trajectory starting from current liquid balance.
  - `RevenueExpenseChart`: Summarizes quarterly income vs expense burn.
  - `CapitalStructureChart`: Breaks down actual equity, liabilities, and retained asset surplus.
  - `SegmentPerformance`: Loops over active segments and pulls segment-level revenue, expenses, and margins.
  - `FinancialHealthChart`: Radar points calculated from Current Ratio, Quick Ratio, Solvency, Net Margin, and Runway.
  - `ExpenseAllocationChart`: Dynamically extracts each expense account from trial balance (`5000`, `5010`, `5100`, `5500`).
- **Audit Findings & Enhancements**:
  - *Identified*: Trial balance accounts in SQLite use lowercase kind names (`'asset'`, `'liability'`, `'equity'`, `'revenue'`, `'expense'`), while some initial frontend filters checked capitalized `'Asset'`, `'Income'`.
  - *Fix Applied*: Standardized all filters to case-insensitive matching (`(r.kind || '').toLowerCase()`), ensuring full reconciliation with the ₹6,45,000 revenue and ₹4,64,182.22 expense data.

---

### 3.2 Module 2: Business & Tech Integration (`/business-tech`)
- **Primary Data Sources**:
  - `GET /api/segments`: Registered enterprise segments.
  - `POST /api/segments`, `POST /api/segments/update`, `POST /api/segments/archive`: Segment lifecycle management.
  - `GET /api/integration-matrix`: 8-pillar cross-functional alignment status.
  - `GET /api/records` & `POST /api/records/*`: Infrastructure expense tracking (`compute_delivery`) and budgets (`budget`).
- **Data Flow**:
  1. Business units loaded from `settings` table key `'custom_segments'`.
  2. Technology delivery compute items loaded from `records` table (`module='compute_delivery'`).
  3. Segment budgets aggregated and matched against actual segment expenditures from `trial_balance`.
  4. 8-pillar alignment scores evaluated live from governance criteria.
- **Audit Findings**:
  - Segments support non-destructive archiving.
  - Historical journals retain foreign-key segment references even when a segment is marked archived (`archived=True`).
  - Budget vs Actual variance accurately flags over-budget status.

---

### 3.3 Module 3: CFA Institutional Metrics Hub (`/cfa-metrics`)
- **Primary Data Sources**:
  - `GET /api/cfa-metrics`: Direct analytical payload from `cfa_investment_analysis_engine`.
  - `GET /api/records/cfa_benchmark`: Target benchmark percentiles.
- **Data Flow**:
  1. Server pulls actual general ledger balances (`rev`, `cogs`, `opex`, `cash`, `equity`, `ar`, `depr`, `interest`).
  2. Runs 5-stage DuPont ROE decomposition:
     $$\text{ROE} = \text{Tax Burden} \times \text{Interest Burden} \times \text{Operating Margin} \times \text{Asset Turnover} \times \text{Financial Leverage}$$
  3. Calculates EVA, WACC, Altman Z-Score, and Working Capital turnover.
- **Audit Findings & Enhancements**:
  - *Identified*: `CfaMetricsPage.tsx` inspected `metricsData?.metrics`, whereas `/api/cfa-metrics` returns the calculations directly at the root payload level. Furthermore, root scalar fields (`gross_margin_pct`, `net_profit_margin_pct`, `ebitda`) were extracted in models but not originally surfaced in the returned dictionary.
  - *Fix Applied*: Backend `cfa_investment_analysis_engine` now explicitly returns `gross_margin_pct`, `net_profit_margin_pct`, `ebitda`, `ebit`, `revenue`, and `cogs` at top level. Frontend updated to consume `metricsData?.metrics || metricsData`. All 6 analytical categories now populate with 100% dynamic values.

---

### 3.4 Module 4: Architectures & Strategies (`/architectures`)
- **Primary Data Sources**:
  - `GET /api/architectures-and-strategies`: 5-layer enterprise blueprint and strategic roadmap horizons.
  - `POST /api/records/strategic_objective`: Strategic OKR creation.
  - `POST /api/records/update/<id>`, `POST /api/records/delete/<id>`: OKR management.
- **Data Flow**:
  1. Enterprise architecture matrix loaded into 5 structured tiers.
  2. Multi-horizon roadmaps (H1, H2, H3) aggregated with custom objectives from `records`.
  3. Interactive scenario stress simulator takes base financial parameters and applies live user slider inputs:
     - Revenue Growth ($\pm 50\%$)
     - Operating Expense Shock ($\pm 50\%$)
     - Headcount Scale ($0.5\times - 2.0\times$)
     - CapEx Multiplier ($0.5\times - 2.5\times$)
  4. Outputs re-projected ARR, monthly burn, and adjusted cash runway.
- **Audit Findings**:
  - OKRs persist reliably to SQLite `records` table.
  - Real-time simulation cleanly separates hypothetical stress testing from actual accounting ledger values.

---

## 4. Audit Conclusion

The data flow across all four modules has been verified. The application runs with real accounting numbers, zero mockups, and complete dual-layer RBAC protection.
