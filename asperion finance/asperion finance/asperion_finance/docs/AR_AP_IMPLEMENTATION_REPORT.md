# Accounts Receivable & Accounts Payable Architecture & Implementation Report

## 1. Executive Summary
The Accounts Receivable (AR) and Accounts Payable (AP) sub-ledgers in Asperion Finance bridge transactional operations (billing and procurement) with the institutional General Ledger. Every transaction is strictly anchored to double-entry accounting with real-time aging schedule generation and cash settlement workflows.

---

## 2. Accounts Receivable (AR) Architecture

### 2.1 Workflow Pipeline
```
[Invoice Created] 
       │
       ▼
[GL Auto-Post Voucher]
       Debit:   1100 Accounts Receivable (Gross Amount)
       Credit:  4000 Revenue (Taxable Value)
       Credit:  2210 GST Output Liability (Tax Value)
       │
       ▼
[Active in AR Sub-ledger & Aging Bucket]
       │
       ▼
[Collection Recorded] (/api/integrate/invoice-collection)
       Debit:   1000 Cash & Bank Balances
       Credit:  1100 Accounts Receivable
       │
       ▼
[Sub-ledger Updated: status='paid', balance=0.00]
```

### 2.2 Ledger Posting Integrity
- Customer invoices trigger an automated journal voucher creation in `lines`.
- Debits to `#1100` increase current assets on the Balance Sheet.
- Credits to `#4000` recognize revenue on the Income Statement (P&L).
- Credits to `#2210` register statutory indirect tax obligations.

---

## 3. Accounts Payable (AP) Architecture

### 3.1 Workflow Pipeline
```
[Vendor Bill Created]
       │
       ▼
[GL Auto-Post Voucher]
       Debit:   5000 Operating Direct Expense (or 5100/6000/6200)
       Credit:  2000 Accounts Payable (Gross Amount)
       │
       ▼
[Active in AP Sub-ledger & Aging Bucket]
       │
       ▼
[Disbursement Recorded] (/api/integrate/bill-payment)
       Debit:   2000 Accounts Payable
       Credit:  1000 Cash & Bank Balances
       │
       ▼
[Sub-ledger Updated: status='paid', balance=0.00]
```

### 3.2 Ledger Posting Integrity
- Vendor bills debit the specific expense category (Class 5000 or 6000) and credit Trade Payables (`#2000`).
- This immediately updates operating expenses in P&L and liabilities on the Balance Sheet.
- Disbursements through `/api/integrate/bill-payment` debit `#2000` and credit liquid bank cash (`#1000`).

---

## 4. 5-Tier Aging Schedule Logic
Both AR and AP sub-ledgers categorize outstanding unpaid instruments dynamically based on days past due ($D = \text{Current Date} - \text{Due Date}$):

| Aging Bucket | Days Overdue ($D$) | Institutional Risk Level | Provisioning / Collection Protocol |
|---|---|---|---|
| **Current** | $D \le 0$ (Not yet due) | Low | Standard invoice lifecycle; normal collection cycles. |
| **1 – 30 Days** | $1 \le D \le 30$ | Low-Moderate | Automated payment reminders; follow-up statements. |
| **31 – 60 Days** | $31 \le D \le 60$ | Moderate | Credit hold warning; direct finance outreach. |
| **61 – 90 Days** | $61 \le D \le 90$ | High | Service suspension notice; formal demand letters. |
| **90+ Days** | $D > 90$ | Critical | ECL (Expected Credit Loss) provisioning; legal escalations. |

### Dynamic Calculation Engine
- Outstanding balances are computed from persisted register rows in `invoice` and `bill`.
- Partial settlements reduce outstanding balance dynamically.
- Total exposure matches the GL Trial Balance:
  $$\sum \text{Unpaid Invoices} \equiv \text{GL Account \#1100 Balance}$$
  $$\sum \text{Unpaid Bills} \equiv \text{GL Account \#2000 Balance}$$

---

## 5. UI Implementation Highlights
- **Interactive Switcher**: Dual-view tabs for Receivables (Invoices) and Payables (Bills).
- **Aging Summary Visuals**: Recharts bar chart displaying distribution across the 5 buckets.
- **Action Modals**:
  - `Issue Invoice Modal`: Validates customer, amount, GST rate, dates, and auto-posts to GL.
  - `Enter Bill Modal`: Validates vendor, expense classification, due date, and auto-posts to GL.
  - `Record Settlement Modal`: Handles single-click settlement with bank selection and GL reversal.
- **Search & Filter**: Search by invoice/bill number, counterparty name, status (`paid`, `unpaid`, `overdue`), and aging bucket.
