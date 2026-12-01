# Core Accounting Modules Implementation Report
**Asperion Corporate Finance & Operations Workbench**  
*Date: 18 November 2026*  
*Scope: Five Core Accounting & Financial Modules (Modules 5–9)*  
*Architecture: React 19 + TypeScript + Vite + Tailwind CSS + Recharts + Python 3.13 + SQLite 3*

---

## 1. Executive Summary

This report documents the full implementation of the five core accounting modules of Asperion Corporate Finance:
- **Module 5: 3-Statement Financials** (`/three-statements` & `/statements`)
- **Module 6: Enterprise Structure & Verticals** (`/enterprise-structure`)
- **Module 7: Ledger & Journals** (`/ledger-journals` & `/ledger`)
- **Module 8: Finance Registers** (`/finance-registers`)
- **Module 9: AR & AP Aging Schedule** (`/ar-ap-aging`)

Every module connects directly to the underlying double-entry SQLite database, enforces strict debit-credit balance constraints, supports maker-checker signoffs, and provides institutional-grade analytical visualization.

---

## 2. Module Implementations

### 2.1 Module 5: 3-Statement Financials (`ThreeStatementFinancialsPage.tsx`)
- **Route**: `/three-statements`, `/statements`
- **P&L Breakdown**:
  - Revenue breakdown (Class 4000)
  - Cost of Goods Sold (Direct cloud compute and LLM API costs)
  - Gross Profit and Margin percentage
  - Operating Expenses (Personnel, Payment Gateway, G&A)
  - EBITDA and EBIT
  - Depreciation & Amortization (Account 5500)
  - Profit Before Tax (PBT / EBT) and 25% Tax Provision
  - Net Profit / (Loss)
- **Balance Sheet**:
  - Current Assets (Cash, Receivables, Prepaid ITC)
  - Net Fixed Assets (Equipment minus Accumulated Depreciation)
  - Current Liabilities (Deferred Revenue, GST Output Tax)
  - Long-Term Debt Obligations
  - Shareholder Equity (Capital, Share Premium, and Retained Earnings)
  - Invariant Verification: $\Delta = \text{Assets} - (\text{Liabilities} + \text{Equity}) == 0.00$
- **Cash Flow Statement**:
  - Cash flows from Operating, Investing, and Financing Activities
  - Opening Cash, Net Movement, and Closing Liquid Reserves
- **Trial Balance & Visualizations**:
  - Searchable, sortable, exportable complete trial balance.
  - Interactive Recharts bar charts showing P&L composition and asset-capital structure.

---

### 2.2 Module 6: Enterprise Structure & Verticals (`AllModulePages.tsx` -> `EnterpriseStructurePage`)
- **Route**: `/enterprise-structure`
- **Vertical Management**:
  - Full CRUD and archive/restore for core business units: *YuktiPrep B2C*, *YuktiEnterprise B2B*, *Services & Consulting*, *Corporate Operations*, and *Asperion AI Studio*.
  - Ability for authorized admins to register custom business verticals.
- **Departmental Cost Centers**:
  - Tracks departments (Engineering, Content Operations, Growth, B2B Sales, Executive Admin, Foundation Model R&D).
  - Cost center codes (`CC-101`, `CC-102`, etc.), department heads, budget envelopes, actual spend, and health utilization flags.
- **Inter-Segment Overhead Cost Allocation**:
  - Direct ledger tracking of centralized corporate cloud hosting and overhead transfers (`cost_allocation` module).
- **Visual Analytics**:
  - Revenue vs Expenses by vertical bar charts.
  - Departmental budget distribution donut chart.

---

### 2.3 Module 7: Ledger & Journals (`LedgerJournalsPage.tsx`)
- **Route**: `/ledger-journals`, `/ledger`
- **Chart of Accounts (COA)**:
  - 33 standardized Ind AS accounts spanning Assets, Liabilities, Equity, Revenue, Direct Expenses, and Indirect Expenses.
  - Displays debit/credit normal nature, code, classification, and real-time trial balance amounts.
- **Double-Entry Journal Management**:
  - Multi-line voucher entry form with live balancing calculation.
  - Strict enforcement: $\sum \text{Debits} == \sum \text{Credits}$. Unbalanced submissions are blocked.
  - Posted vouchers are strictly immutable.
  - **Controlled Reversals**: To correct errors, users post a linked reversal voucher (`reversal_of = original_id`) that automatically inverts all legs.
- **Day Book**:
  - Transactions organized chronologically with debit/credit leg breakdowns.
- **Accounting Period Close**:
  - Admins can lock accounting periods (`closed_periods` table), preventing retroactive postings.

---

### 2.4 Module 8: Finance Registers (`FinanceRegistersPage.tsx`)
- **Route**: `/finance-registers`
- **Complete 27 Registers Inventory**:
  - Categorized into 5 functional domains: *Core Financial & Ledger*, *Statutory & Tax Compliance*, *Treasury & Liquidity*, *Governance & Capital*, and *Operations & Architecture*.
  - Covers all 27 enterprise modules (`invoice`, `bill`, `budget`, `fixed_asset`, `bank_account`, `tax_calendar`, `risk`, etc.).
- **Workflow & Maker-Checker State Machine**:
  - Draft creation (`draft`)
  - Analyst submission (`submitted`)
  - Dual maker-checker signoff (`approved` / `rejected`)
  - Permanent audit logging and version tracking.
- **Register Dashboard**:
  - Dynamic KPI cards showing total registers, total records, pending maker-checker queue, and approved items.

---

### 2.5 Module 9: AR & AP Aging Schedule (`ArApAgingPage.tsx`)
- **Route**: `/ar-ap-aging`
- **Accounts Receivable Sub-Ledger**:
  - Customer invoice tracking, due dates, gross amounts, and status.
  - Automated GL integration: Debits Account #1100 (Trade Receivables), Credits Account #4000 (Revenue) and Account #2210 (GST Output).
- **Accounts Payable Sub-Ledger**:
  - Vendor bill tracking, due dates, expense categories, and commitments.
  - Automated GL integration: Debits Account #5000 (Expense), Credits Account #2000 (Trade Payables).
- **5-Tier Aging Buckets**:
  - Current (Not overdue)
  - 1–30 Days
  - 31–60 Days
  - 61–90 Days
  - Above 90 Days (Delinquent)
- **Cash Settlements & Receipts**:
  - AR collections: Debits Account #1000 (Cash), Credits Account #1100 (AR).
  - AP disbursements: Debits Account #2000 (AP), Credits Account #1000 (Cash).
  - Support for NEFT/RTGS, IMPS, UPI Corporate, and Direct Bank transfers.

---

## 3. Production Build & Test Status

- **Frontend Production Build**: `npm run build` compiled cleanly with zero TypeScript errors into `web_dist/`.
- **Backend Test Suite**: 92 / 92 tests passing (100% pass rate).
