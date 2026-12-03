# EXISTING MODULE INVENTORY: Asperion Finance Workbench

## 1. Summary Statistics
- **Total Primary Workbench Views**: 25
- **Total Enterprise Registers**: 27
- **Total Calculation Engines**: 50
- **Total Segments**: 3 (YuktiPrep B2C, YuktiEnterprise B2B, Asperion Services/Corporate)
- **Chart of Accounts Entries**: 22 standard accounts (Assets 1000–1590, Liabilities 2000–2220, Equity 3000–3100, Revenue 4000–4200, Expenses 5000–5500)

---

## 2. All 25 Primary Views & Engines

| # | View Name in Current Codebase | Target React Route | Category | Core Purpose |
|---|-------------------------------|--------------------|----------|--------------|
| 1 | **Overview** | `/dashboard` | Executive & Strategy | Executive KPI summary, cash trajectory chart, P&L breakdown, segment performance |
| 2 | **Business & Tech Integration** | `/business-tech` | Executive & Strategy | 8-Pillar Business & Technology Matrix, synchronization status, strategic alignments |
| 3 | **CFA Institutional Metrics Hub** | `/cfa-metrics` | Executive & Strategy | DuPont 5-stage ROE breakdown, EVA, WACC vs ROIC, Altmans Z-Score, Beneish M-Score |
| 4 | **Architectures & Strategies** | `/architectures` | Executive & Strategy | 5-layer enterprise blueprints, multi-horizon strategic roadmaps, policy gates |
| 5 | **Board Report** | `/board-report` | Executive & Strategy | MOR, quarterly results pack, governance disclosures, vector PDF export |
| 6 | **3-Statement Financials** | `/statements` | Core Accounting | Linked P&L, Balance Sheet, Cash Flow Statement, all-date trial balance |
| 7 | **Enterprise Structure & Verticals** | `/enterprise-structure` | Core Accounting | Segmental management accounting, legal entity hierarchy, revenue split |
| 8 | **Ledger & Journals** | `/ledger` | Core Accounting | Double-entry journal stream, posting form, reversal entries, CSV export |
| 9 | **Finance Registers** | `/finance-registers` | Core Accounting | Hub for 27 enterprise operating registers with maker-checker approvals |
| 10 | **AR & AP Aging Schedule** | `/ar-ap-aging` | Core Accounting | 0–30d, 31–60d, 61–90d, 90+d aging buckets for receivables and vendor payables |
| 11 | **Banking & Cash Hub** | `/banking` | Treasury & Capital | Bank accounts, sweep accounts, escrow accounts, daily liquidity, transfers |
| 12 | **Gateway Settlement** | `/gateway-settlement` | Treasury & Capital | Razorpay, Stripe, Cashfree webhook settlement reconciliation, fees & GST |
| 13 | **Cap Table & Waterfall** | `/cap-table` | Treasury & Capital | Equity rounds, CCPS conversion, ESOP pool reserves, exit proceeds waterfall |
| 14 | **Investors & Stakeholders** | `/investors` | Treasury & Capital | Investor cap table distribution, stakeholder perspectives, updates & MIS |
| 15 | **CFO Workspace** | `/cfo-workspace` | Operations & CFO Tools | 8 Advanced CFO Decision Models (13-week cash, 3-statement, cohort LTV, etc.) |
| 16 | **AI & Compute Economics** | `/ai-economics` | Operations & CFO Tools | Token costs, inference economics, GPU server amortization, cost-per-learner |
| 17 | **Batch Operations** | `/batch-operations` | Operations & CFO Tools | Bulk invoice creation, mass payroll processing, batch journal posting |
| 18 | **Planning Calculators** | `/planning` | Operations & CFO Tools | Free cash flow forecast, DCF valuation, WACC, project appraisal NPV |
| 19 | **Financial Health & Ratios** | `/financial-health` | Operations & CFO Tools | Liquidity, solvency, profitability, efficiency, and defensive interval ratios |
| 20 | **Security & Guardrails Hub** | `/security-guardrails` | Governance, Risk & Tax | HMAC ledger verification, PAN/GSTIN/IFSC statutory validators, SoD logs |
| 21 | **Financial Reports & PDF** | `/reports` | Governance, Risk & Tax | Assembled financial packs, auditor sign-offs, custom period statements |
| 22 | **Tax & Compliance Hub** | `/tax-compliance` | Governance, Risk & Tax | GST returns (GSTR-1, 3B), TDS Section 194J/C, statutory calendar & filings |
| 23 | **Controls & Close** | `/controls-close` | Governance, Risk & Tax | Period close procedures, reconciliation sign-offs, period locking |
| 24 | **Connectors, APIs & MCP** | `/connectors` | Governance, Risk & Tax | Tally XML exporter, GSTN JSON, MCP Server protocol handler, webhooks |
| 25 | **Scenario Stress-Testing** | `/scenarios` | Governance, Risk & Tax | Monte Carlo cash simulation, base/bull/bear sensitivity, stress thresholds |

---

## 3. All 27 Enterprise Operating Registers

Each register has a dedicated schema, draft/submit/approve/reject/complete lifecycle, and optional ledger integration:

1. `budget` — Departmental & segment operating budget envelopes
2. `invoice` — Customer sales invoices with GST calculation & one-click ledger posting
3. `bill` — Vendor invoices with ITC and TDS deduction & one-click ledger posting
4. `bank_account` — Institutional current, escrow, and sweep bank accounts
5. `bank_reconciliation` — Bank statement evidence & uncleared deposit/check tracking
6. `payout_batch` — Bulk vendor disbursement & payroll payout batches
7. `fixed_asset` — Capital assets, equipment, capitalization day & depreciation schedule
8. `tax_calendar` — Statutory compliance deadlines (GST, TDS, Advance Tax, Annual Filings)
9. `subscription` — Customer recurring subscription contracts & revenue recognition
10. `cost_allocation` — Shared engineering, cloud, and overhead cost distribution rules
11. `pricing_tier` — Product pricing matrices, discounts, and margin thresholds
12. `people_operations` — Workforce headcount planning, CTC, ESOP grants, and hiring roadmaps
13. `acquisition_funnel` — CAC, lead generation spend, conversion rates, and payback period
14. `compute_delivery` — AI token consumption, GPU server hosting, and inference delivery
15. `risk` — 5x5 Enterprise Risk Register with impact, likelihood, and mitigation owner
16. `control` — ICFR internal controls, test cadence, compliance status
17. `close_task` — Month-end financial close checklist items & review signoffs
18. `funding_pipeline` — Investor round pipeline, term sheet tracking, check sizes
19. `investor` — Registered institutional and angel cap table stakeholders
20. `investor_update` — Formal monthly/quarterly stakeholder updates and MIS memos
21. `stakeholder_view` — Custom reporting views configured for specific stakeholder classes
22. `capital_milestone` — Tranche unlock conditions, delivery milestones, use of proceeds
23. `business_plan` — 3-year strategic growth targets, revenue run rates, unit economics
24. `cfa_benchmark` — Industry peer valuation multiples, ROIC benchmarks, margin targets
25. `architecture_spec` — Enterprise technical and financial architecture specifications
26. `strategic_objective` — Company OKRs and multi-horizon growth objectives
27. `implementation_mechanism` — Automated financial guardrails and policy enforcement mechanisms

