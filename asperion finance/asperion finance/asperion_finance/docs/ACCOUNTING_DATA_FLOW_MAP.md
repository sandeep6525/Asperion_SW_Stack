# End-to-End Accounting Data Flow Map

## 1. Core Architecture Overview
Asperion Finance operates on an immutable, transaction-level double-entry accounting engine. Every operational event (billing, expense claims, payroll, subscriptions, investments) converges into journal vouchers that post directly to the unified `lines` ledger table.

```
OPERATIONAL ENGINES               GENERAL LEDGER                FINANCIAL REPORTING
[Customer Invoicing]  ──────┐
[Vendor Bills]        ──────┼───► [Journal Vouchers] ───► [General Ledger Lines]
[Bank Transactions]   ──────┤           ▲                       │
[Payroll Allocations] ──────┤           │                       ├──► [Trial Balance]
[Depreciation Run]    ──────┘      [Validation &                ├──► [Income Statement (P&L)]
                                  Period Locking]               ├──► [Balance Sheet]
                                                                └──► [Cash Flow Statement]
```

---

## 2. Detailed Data Flow Pipelines

### 2.1 Invoice to Ledger to Financial Statements
1. **Creation**: User creates an invoice in Module 9 or via `/api/integrate/invoice`.
2. **Persistence**:
   - Record created in `registers` table under `register_type = 'invoice'`.
   - Balanced journal entry created with `entry_id = 'INV-...'`.
   - Line 1: `account = '1100'` (Debit ₹118,000).
   - Line 2: `account = '4000'` (Credit ₹100,000).
   - Line 3: `account = '2210'` (Credit ₹18,000).
3. **General Ledger**:
   - `lines` table stores immutable records with directions, entity, segment, and timestamp.
4. **Statements Recomputation**:
   - `Trial Balance`: Account `#1100` increases debit by ₹118,000; `#4000` increases credit by ₹100,000; `#2210` increases credit by ₹18,000. Total debits equal total credits.
   - `P&L`: Recognized Operating Revenue increases by ₹100,000; Gross Margin & Net Profit increase accordingly.
   - `Balance Sheet`: Trade Receivables (Current Assets) increase by ₹118,000; Statutory GST Payable increases by ₹18,000; Retained Earnings (Equity) increase by net margin impact (₹100,000). $\Delta = 0.00$.

---

### 2.2 Collections Pipeline
1. **Settlement**: User records collection via `/api/integrate/invoice-collection`.
2. **Ledger Impact**:
   - Line 1: `account = '1000'` (Debit Cash & Bank ₹118,000).
   - Line 2: `account = '1100'` (Credit Accounts Receivable ₹118,000).
3. **Sub-ledger & Statement Impact**:
   - Invoice marked `paid` in AR register.
   - Cash Balance increases on Balance Sheet; Accounts Receivable decreases.
   - Cash Flow Statement shows +₹118,000 operating cash inflow.
   - P&L is unaffected (revenue was already accrued).

---

### 2.3 Vendor Bill to Disbursement Pipeline
1. **Bill Entry**: User records bill via `/api/integrate/bill`.
   - Line 1: `account = '5000'` (Debit Direct Expense ₹50,000).
   - Line 2: `account = '2000'` (Credit Accounts Payable ₹50,000).
2. **Impact**:
   - COGS/Opex increases in P&L $\rightarrow$ Net Income decreases.
   - Current Liabilities increase in Balance Sheet.
3. **Payment**: User triggers disbursement via `/api/integrate/bill-payment`.
   - Line 1: `account = '2000'` (Debit Accounts Payable ₹50,000).
   - Line 2: `account = '1000'` (Credit Cash & Bank ₹50,000).
   - Bill marked `paid` in AP register.
   - Cash Flow Statement registers -₹50,000 operating cash outflow.

---

### 2.4 Controlled Journal Reversal Pipeline
1. **Trigger**: Authorized CFO/Admin issues reversal request on `entry_id`.
2. **Integrity Validation**:
   - System checks if period is locked.
   - Validates that target entry exists and has not already been reversed.
3. **Posting**:
   - System reads original lines, inverts directions (`debit` $\leftrightarrow$ `credit`), and posts with a new unique voucher ID.
   - Sets `reversal_of = target_entry_id` on all reversed lines.
4. **Statement Reconciliation**:
   - General ledger balances revert to exact pre-entry values.
   - Full audit history preserved in Day Book with complete lineage.

---

## 3. Financial Invariant Verification Engine
The database and server enforce the fundamental accounting equation on every transaction query:
$$\text{Total Assets} \equiv \text{Total Liabilities} + \text{Shareholder Equity} + \text{Retained Earnings} + \text{Current Net Income}$$

```
Asset Accounts (1000..1400) - Debit Balance
Liabilities Accounts (2000..2500) - Credit Balance
Equity Accounts (3000..3200) - Credit Balance
Revenue Accounts (4000..4400) - Credit Balance
Expense Accounts (5000..8000) - Debit Balance

Invariant Check:
Debit Sum = Sum(Assets) + Sum(Expenses)
Credit Sum = Sum(Liabilities) + Sum(Equity) + Sum(Revenue)
Difference = Debit Sum - Credit Sum == 0.00
```
If Difference $\ne 0.00$, the system generates an immediate integrity alert on both Executive Dashboard and 3-Statement Financials.
