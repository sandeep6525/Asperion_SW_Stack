# FEATURE MIGRATION CHECKLIST: Asperion Finance

## Legend
- [x] Documented & Audited
- [ ] In Progress / Pending Implementation

---

## 1. Core Platform & Architecture
- [x] Python backend preserved (no data/endpoint loss)
- [x] SQLite schema documented & intact
- [x] Audit trail with HMAC verification preserved
- [ ] React 19 + Vite + TypeScript application scaffolding
- [ ] Centralized Axios API client with Bearer auth handling
- [ ] TanStack Query state hydration
- [ ] Global Command Palette (`Ctrl + K`) for modules, journals, registers, accounts
- [ ] Dark & Light Theme system

## 2. Layout & Navigation
- [ ] Professional Enterprise AppLayout
- [ ] Collapsible & Pinnable Sidebar with auto-hover expansion
- [ ] Category accordions for 5 major view groups
- [ ] Active route indicator & collapsed hover tooltips
- [ ] Topbar with User Role Switcher, Period Filter, Theme Toggle, Global Search
- [ ] Mobile drawer navigation

## 3. Executive Dashboard & Visualizations
- [ ] 10 Interactive KPI Cards with clickable module routing
- [ ] Global Date Filter (All Time, Today, This Week, This Month, This Quarter, This FY, Custom)
- [ ] Role-specific executive action banner (Admin, Approver, Maker, Auditor, Founder)
- [ ] 12-Month Projected Cash Trajectory vs Minimum Safety Reserve (SVG/Recharts)
- [ ] Posted Revenue & Expense Structure by Account
- [ ] Capital Structure Breakdown (Assets vs Liabilities vs Equity)
- [ ] Monthly Cash Allocation & Burn Simulator
- [ ] Segment Performance breakdown table

## 4. Primary Finance Modules (Separate Dedicated Pages)
- [ ] `/dashboard` — Executive Overview & Visual Analytics
- [ ] `/business-tech` — 8-Pillar Business & Tech Integration Matrix
- [ ] `/cfa-metrics` — CFA Institutional Metrics Hub (DuPont, EVA, Altmans)
- [ ] `/architectures` — Enterprise Architectures, Strategies & Policy Gates
- [ ] `/board-report` — Board Report & MOR Assembler
- [ ] `/statements` — 3-Statement Financials (P&L, Balance Sheet, Cash Flow, Trial Balance)
- [ ] `/enterprise-structure` — Enterprise Structure & Verticals (Segmental accounting)
- [ ] `/ledger` — General Ledger & Balanced Journal Posting
- [ ] `/finance-registers` — Finance Operating Registers (All 27 modules with maker-checker)
- [ ] `/ar-ap-aging` — Receivables & Payables Aging Analysis
- [ ] `/banking` — Banking & Cash Management Hub
- [ ] `/gateway-settlement` — Payment Gateway Settlements & Reconciliations
- [ ] `/cap-table` — Cap Table, Share Classes, Dilution & Liquidation Waterfall
- [ ] `/investors` — Investors, Stakeholders, Capital Distribution & MIS
- [ ] `/cfo-workspace` — 8 Advanced CFO Decision Models
- [ ] `/ai-economics` — AI Compute Economics, Token Costs & Infrastructure
- [ ] `/batch-operations` — Batch Operations (Invoices, Bills, Payroll, Journals)
- [ ] `/planning` — Planning Calculators (FCF Forecast, DCF, WACC, Appraisal)
- [ ] `/financial-health` — Financial Health & DuPont Ratio Analysis
- [ ] `/tax-compliance` — Tax & Statutory Compliance (GST, TDS, Advance Tax)
- [ ] `/controls-close` — ICFR Internal Controls & Period Close Locking
- [ ] `/connectors` — Connectors, APIs, MCP Server & Tally/GSTN Exporters
- [ ] `/scenarios` — Scenario Planning & Monte Carlo Stress-Testing

## 5. Enterprise Registers (All 27 Included)
- [ ] `budget`
- [ ] `invoice` (with auto-ledger posting)
- [ ] `bill` (with auto-ledger posting)
- [ ] `bank_account`
- [ ] `bank_reconciliation`
- [ ] `payout_batch`
- [ ] `fixed_asset` (with automated depreciation)
- [ ] `tax_calendar`
- [ ] `subscription`
- [ ] `cost_allocation`
- [ ] `pricing_tier`
- [ ] `people_operations`
- [ ] `acquisition_funnel`
- [ ] `compute_delivery`
- [ ] `risk` (with 5x5 heatmap)
- [ ] `control`
- [ ] `close_task`
- [ ] `funding_pipeline`
- [ ] `investor`
- [ ] `investor_update`
- [ ] `stakeholder_view`
- [ ] `capital_milestone`
- [ ] `business_plan`
- [ ] `cfa_benchmark`
- [ ] `architecture_spec`
- [ ] `strategic_objective`
- [ ] `implementation_mechanism`

## 6. Table & Export Features
- [ ] Sortable columns (Ascending / Descending)
- [ ] Instant in-table search
- [ ] Pagination controls with record counts
- [ ] One-click CSV export on every table
- [ ] Print / PDF vector export stylesheet

