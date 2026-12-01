# Ledger & Journal Engine API Reference

## 1. Overview
The Ledger & Journal Engine powers Asperion Finance's double-entry core accounting system compliant with Indian Accounting Standards (Ind AS). All transactions flow into immutable balanced ledger lines and update the General Ledger in real-time.

---

## 2. Standard Chart of Accounts (COA)
Asperion Finance maintains 33 standard institutional accounts across five primary account types.

### Primary Accounts Directory
| Code | Account Name | Type | Normal Balance | Classification |
|---|---|---|---|---|
| `1000` | Cash & Bank Balances | Asset | Debit | Liquid Current Asset |
| `1010` | Treasury & Fixed Deposits | Asset | Debit | Short-Term Investments |
| `1020` | Payment Gateway Escrow (Razorpay / Stripe) | Asset | Debit | Current Clearing Asset |
| `1100` | Accounts Receivable (Debtors) | Asset | Debit | Trade Receivables |
| `1200` | Prepaid Expenses & Advances | Asset | Debit | Other Current Assets |
| `1300` | Property, Plant & Equipment (Gross) | Asset | Debit | Non-Current Fixed Assets |
| `1310` | Accumulated Depreciation | Asset (Contra) | Credit | Contra Fixed Asset |
| `1400` | Intangible Assets & Software IP | Asset | Debit | Non-Current Assets |
| `2000` | Accounts Payable (Trade Creditors) | Liability | Credit | Trade Payables |
| `2100` | Accrued Expenses & Provisions | Liability | Credit | Current Liabilities |
| `2200` | Statutory Dues - TDS Payable | Liability | Credit | Statutory Tax Liability |
| `2210` | Statutory Dues - GST Output Liability | Liability | Credit | Indirect Tax Payable |
| `2220` | Statutory Dues - PF / ESIC Payable | Liability | Credit | Payroll Withholdings |
| `2300` | Working Capital Debt (Short-Term Credit) | Liability | Credit | Borrowings (<12m) |
| `2500` | Long-Term Borrowings & Term Debt | Liability | Credit | Non-Current Debt |
| `3000` | Equity Capital (Common Stock) | Equity | Credit | Contributed Capital |
| `3100` | Retained Earnings / General Reserves | Equity | Credit | Accumulated Reserves |
| `3200` | Current Year Profit / Loss | Equity | Credit | P&L Transferred Reserves |
| `4000` | Course Fee & B2C Subscription Revenue | Revenue | Credit | Operating Revenue |
| `4100` | Institutional B2B Contracts Revenue | Revenue | Credit | Enterprise Operating Revenue |
| `4200` | Consulting & Advisory Fees | Revenue | Credit | Services Revenue |
| `4300` | Other Operating Income | Revenue | Credit | Ancillary Revenue |
| `4400` | Treasury & Interest Income | Revenue | Credit | Non-Operating Income |
| `5000` | Direct Costs - Educator & Faculty Honoraria | Expense | Debit | Cost of Sales / Delivery |
| `5100` | Direct Costs - Cloud Infrastructure (AWS / GCP) | Expense | Debit | Direct Platform Costs |
| `5200` | Direct Costs - Payment Gateway & Merchant Fees | Expense | Debit | Direct Transaction Costs |
| `6000` | Employee Benefits - Salaries & Stipends | Expense | Debit | Operating Overhead |
| `6100` | Sales, Marketing & Student Acquisition | Expense | Debit | SG&A Overhead |
| `6200` | Technology & SaaS Tool Subscriptions | Expense | Debit | General & Administrative |
| `6300` | Office, Rent & Legal Retainers | Expense | Debit | General & Administrative |
| `7000` | Depreciation & Amortization Expense | Expense | Debit | Non-Cash Operating Charge |
| `7100` | Finance Costs & Interest Expense | Expense | Debit | Financing Charges |
| `8000` | Current & Deferred Tax Provision | Expense | Debit | Corporate Income Taxes |

---

## 3. Endpoints Specification

### 3.1 Fetch Chart of Accounts
- **URL**: `GET /api/accounts`
- **Auth**: Authenticated session
- **Permissions**: `Admin`, `CFO`, `Analyst`, `Auditor`, `Stakeholder`
- **Response**:
```json
[
  {
    "code": "1000",
    "name": "Cash & Bank Balances",
    "type": "asset"
  },
  {
    "code": "2000",
    "name": "Accounts Payable (Trade Creditors)",
    "type": "liability"
  }
]
```

---

### 3.2 Fetch General Ledger & Day Book
- **URL**: `GET /api/ledger`
- **Query Parameters**:
  - `account` (optional, string): Filter by 4-digit account code.
  - `entity` (optional, string): Corporate entity filter (e.g. `YuktiPrep`, `Asperion`).
  - `start_date` (optional, ISO date `YYYY-MM-DD`).
  - `end_date` (optional, ISO date `YYYY-MM-DD`).
  - `limit` (optional, integer, default 100).
- **Response**:
```json
[
  {
    "id": 482,
    "entry_id": "JV-2026-0081",
    "date": "2026-11-15",
    "entity": "YuktiPrep",
    "segment": "YuktiPrep B2C",
    "account": "1000",
    "account_name": "Cash & Bank Balances",
    "account_type": "asset",
    "direction": "debit",
    "amount": 250000.0,
    "currency": "INR",
    "description": "Invoice Collection - INV-2026-0882",
    "reference": "COLL-INV-2026-0882",
    "posted_by": "cfo@asperion.internal",
    "posted_at": "2026-11-15T10:14:22Z",
    "reversal_of": null
  }
]
```

---

### 3.3 Post Journal Voucher
- **URL**: `POST /api/journals`
- **Auth**: Required
- **Permissions**: `Admin`, `CFO`
- **Headers**: `Content-Type: application/json`
- **Validation Rules**:
  1. Entry must contain at least 2 lines.
  2. Total debits must strictly equal total credits ($\sum \text{Debit} == \sum \text{Credit}$).
  3. All account codes must exist in the Chart of Accounts.
  4. Posting date must not belong to a closed/locked accounting period.
- **Payload Example**:
```json
{
  "entity": "YuktiPrep",
  "segment": "Corporate Operations",
  "date": "2026-11-18",
  "description": "Monthly AWS Cloud Infrastructure Allocation",
  "reference": "AWS-INV-NOV26",
  "lines": [
    {
      "account": "5100",
      "direction": "debit",
      "amount": 125000.0,
      "description": "AWS Production Cluster Billing"
    },
    {
      "account": "2000",
      "direction": "credit",
      "amount": 125000.0,
      "description": "AWS Trade Payable Accrual"
    }
  ]
}
```
- **Success Response (201 Created)**:
```json
{
  "success": true,
  "entry_id": "JV-2026-0094",
  "balanced": true,
  "total_debit": 125000.0,
  "total_credit": 125000.0,
  "lines_count": 2,
  "message": "Journal voucher posted successfully."
}
```

---

### 3.4 Reverse Journal Entry (Audit-Controlled)
- **URL**: `POST /api/journals/{entry_id}/reverse`
- **Auth**: Required
- **Permissions**: `Admin`, `CFO`
- **Payload**:
```json
{
  "reason": "Accrual reversed in subsequent operating cycle",
  "reversal_date": "2026-11-18"
}
```
- **Behavior**:
  - Validates that `entry_id` exists and has not already been reversed.
  - Automatically generates an inverse journal voucher swapping debits and credits.
  - Sets `reversal_of` foreign key pointer on all inverse lines to preserve complete audit lineage.
- **Success Response (201 Created)**:
```json
{
  "success": true,
  "original_entry_id": "JV-2026-0094",
  "reversal_entry_id": "JV-2026-0095",
  "reversal_of": "JV-2026-0094",
  "message": "Balanced reversal journal posted successfully."
}
```

---

### 3.5 Period Locking & Close Management
- **URL**: `GET /api/periods`
- **Auth**: Authenticated session
- **Response**: List of closed and locked accounting periods.
- **URL**: `POST /api/periods/lock`
- **Permissions**: `Admin`, `CFO`
- **Payload**:
```json
{
  "period": "2026-Q2",
  "end_date": "2026-09-30",
  "entity": "YuktiPrep",
  "notes": "Q2 Statutory Audit complete. General ledger frozen."
}
```
- **Behavior**: Any subsequent attempt to post a journal with date $\le$ `end_date` is rejected with `403 Forbidden - Period is Closed`.
