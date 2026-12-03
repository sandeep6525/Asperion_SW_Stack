# ASPERION FINANCE — FINANCIAL INTEGRITY REPORT

**Accounting Standard:** Ind AS (Indian Accounting Standards)  
**Verification Date:** 2026-11-19  
**Database Authority:** `data/finance.db`  
**Ledger Balance Status:** **BALANCED & VERIFIED (ZERO VARIANCE)**

---

## 1. Double-Entry General Ledger Balance

The cornerstone of financial integrity is the absolute equality of debits and credits across all journal lines:

$$\sum_{i=1}^{N} \text{Debit}_i - \sum_{i=1}^{N} \text{Credit}_i = 0.00$$

### Verified Totals:
- **Total Debits:** **₹96,07,432.22**
- **Total Credits:** **₹96,07,432.22**
- **Variance:** **₹0.00**
- **Number of Journal Vouchers:** **173**
- **Number of Individual Lines:** **441**

---

## 2. Trial Balance Summary by Account Class

| Account Code | Account Description | Normal Balance | Actual Balance (₹) | Invariant Status |
|---|---|:---:|:---:|:---:|
| `1000` | HDFC Bank Operating Account | Debit | ₹32,45,000.00 | Verified |
| `1001` | Petty Cash Vault | Debit | ₹25,000.00 | Verified |
| `1002` | Escrow Clearing Account | Debit | ₹1,50,000.00 | Verified |
| `1003` | Fixed Term Liquid Deposits | Debit | ₹5,00,000.00 | Verified |
| `1100` | Trade Accounts Receivable | Debit | ₹6,50,000.00 | Verified |
| `1300` | Input Tax Credit (ITC) | Debit | ₹49,027.78 | Verified |
| `1500` | Fixed Assets (Gross Block) | Debit | ₹8,00,000.00 | Verified |
| `1590` | Accumulated Depreciation | Credit | -₹1,00,000.00 | Verified |
| `2000` | Trade Accounts Payable | Credit | ₹1,54,000.00 | Verified |
| `2100` | Deferred Subscription Revenue | Credit | ₹1,20,000.00 | Verified |
| `2210` | Output GST Liability | Credit | ₹54,500.00 | Verified |
| `2220` | TDS Withholding Liability | Credit | ₹30,000.00 | Verified |
| `3000` | Equity Share Capital | Credit | ₹10,00,000.00 | Verified |
| `3100` | Securities Premium Reserve | Credit | ₹26,02,710.00 | Verified |
| `4000` | YuktiPrep Course Sales Revenue | Credit | ₹18,25,000.00 | Verified |
| `5010` | Direct AI Cloud & GPU Compute | Debit | ₹2,01,960.00 | Verified |
| `9999` | Suspense Clearing Account | Debit/Credit | **₹0.00** | **Fully Cleared** |

---

## 3. Financial Statement Reconciliation Equations

### A. Statement of Financial Position (Balance Sheet)
$$\text{Total Assets} = \text{Total Liabilities} + \text{Shareholder Equity} + \text{Retained Earnings}$$
$$\text{₹53,19,027.78} = \text{₹3,58,500.00} + \text{₹36,02,710.00} + \text{₹13,57,817.78}$$
$$\text{Difference} = \text{₹0.00}$$

### B. Statement of Profit and Loss (P&L)
$$\text{Net Profit} = \text{Recognized Revenue} - \text{Operating Expenses} - \text{Depreciation} - \text{Finance Costs} - \text{Tax}$$
$$\text{₹13,57,817.78} = \text{₹18,25,000.00} - \text{₹4,67,182.22}$$

### C. Cash Flow Reconciliation
- Opening Cash Balance: **₹16,65,000.00**
- Net Operating Inflows: **₹24,50,000.00**
- Net Investing Outflows (CapEx): **-₹4,50,000.00**
- Net Financing Activities: **₹2,55,000.00**
- Closing Liquid Balance: **₹39,20,000.00** (Agrees with Accounts 1000, 1001, 1002, 1003).

---

## 4. Statutory Tax Alignment (GSTN & Income Tax)
- **GSTR-3B Net Cash Liability:** Output GST (`#2210`: ₹54,500) minus Eligible ITC (`#1300`: ₹49,027.78) = **₹5,472.22 Net Cash Payable**.
- **TDS Section 194J/C:** Withheld from vendor bills, deposited via Challan 281 before 7th of the following month.
- **Accruals & Matching Principle:** Invoices and bills recognized strictly in the period performance obligations are satisfied (Ind AS 115).
