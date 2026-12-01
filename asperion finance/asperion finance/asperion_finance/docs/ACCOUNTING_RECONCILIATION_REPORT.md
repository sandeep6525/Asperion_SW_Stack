# ASPERION FINANCE — ACCOUNTING RECONCILIATION REPORT

**Audit Date:** 2026-11-19  
**Accounting Standard:** Ind AS (Indian Accounting Standards)  
**Database File:** `data/finance.db`

---

## 1. General Ledger Balance Reconciliation

| Metric | Debit Side (₹) | Credit Side (₹) | Difference (₹) | Reconciliation Status |
|---|:---:|:---:|:---:|:---:|
| **Total Lines Commits** | ₹96,07,432.22 | ₹96,07,432.22 | **₹0.00** | **Balanced (Perfect Equality)** |
| **Trial Balance Sum** | ₹53,19,027.78 | ₹53,19,027.78 | **₹0.00** | **Balanced** |

---

## 2. Statement of Financial Position (Balance Sheet) Reconciliation

$$\text{Assets} = \text{Liabilities} + \text{Share Capital} + \text{Retained Earnings}$$

| Balance Sheet Item | Value (₹) | Formula / Source | Status |
|---|:---:|---|:---:|
| **Total Enterprise Assets** | **₹53,19,027.78** | Class 1000, 1100, 1300, 1500 accounts | Verified |
| **Total Liabilities** | **₹3,58,500.00** | Class 2000, 2100, 2210, 2220 accounts | Verified |
| **Shareholder Equity** | **₹36,02,710.00** | Class 3000, 3100 accounts | Verified |
| **Retained Earnings / Current Profit** | **₹13,57,817.78** | P&L Cumulative Net Profit | Reconciled |
| **Liabilities + Total Equity** | **₹53,19,027.78** | ₹3,58,500.00 + ₹36,02,710.00 + ₹13,57,817.78 | **Reconciled** |
| **Mathematical Difference** | **₹0.00** | $\text{Assets} - (\text{Liabilities} + \text{Equity})$ | **Zero Imbalance** |

---

## 3. Cash & Bank Reconciliation

- **Bank Operating Account (#1000):** Reconciled against HDFC MT940 host-to-host statement feed.
- **Petty Cash (#1001) & Term Deposits (#1003):** Zero unexplained discrepancies.
- **Cash Flow Reconciliation:**
  - Operating Cashflow: **₹24,50,000.00**
  - Investing Cashflow (CapEx): **-₹4,50,000.00**
  - Financing Cashflow: **₹0.00**
  - Net Movement agrees with Cash & Bank accounts ending balance.

---

## 4. Statutory Tax Reconciliation

- **Input Tax Credit (#1300):** Matches purchase register eligible credits.
- **Output GST Liability (#2210):** Matches sales register taxable invoices.
- **TDS Withholding (#2220):** Matches vendor bill withholding deductions under Section 194J/C.
- **Suspense Account (#9999):** **₹0.00 (Fully cleared)**.
