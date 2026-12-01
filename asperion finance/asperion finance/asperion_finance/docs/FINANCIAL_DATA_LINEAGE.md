# ASPERION FINANCE — FINANCIAL DATA LINEAGE

**Standard:** Double-Entry General Ledger Data Provenance (Ind AS)  
**Database:** `data/finance.db`

---

## 1. Lineage Map: Sales & Revenue Ingestion

```
[Customer Checkout / Registration]
       │
       ▼
[Module Register: invoice]
       │
       ├── Document Payload: { customer_name, gstin, taxable_amount, gst_amount }
       │
       ▼
[Atomic Transaction: integratePosting('invoice')]
       │
       ├── Lines Generation:
       │     ├── Debit Account #1100 (Trade Receivables) : Taxable + GST
       │     ├── Credit Account #4000 (Sales Revenue)     : Taxable Amount
       │     └── Credit Account #2210 (Output GST Payable): GST Amount
       │
       ▼
[General Ledger Tables: journals & lines]
       │
       ├── Aggregated by statements(c):
       │     ├── Trial Balance: Account #1100, #4000, #2210 Balances
       │     ├── Profit & Loss: Revenue line incremented
       │     └── Balance Sheet: Assets & Liabilities incremented
       │
       ▼
[Executive KPI Cards & Charts]
       ├── Recognized Revenue Card
       ├── Accounts Receivable Aging
       └── Tax Liability Monitor
```

---

## 2. Lineage Map: Vendor Procurement & Incurred OpEx

```
[Vendor Purchase Order / Bill]
       │
       ▼
[Module Register: bill]
       │
       ├── Document Payload: { vendor_name, amount, gst_itc_amount, tds_amount, expense_account }
       │
       ▼
[Atomic Transaction: integratePosting('bill')]
       │
       ├── Lines Generation:
       │     ├── Debit Account #5010 (Compute / OpEx)      : Taxable Amount
       │     ├── Debit Account #1300 (Input Tax Credit)    : GST ITC Amount
       │     ├── Credit Account #2220 (TDS Payable)        : TDS Withheld
       │     └── Credit Account #2000 (Trade Payables)     : Net Payable
       │
       ▼
[General Ledger Tables: journals & lines]
       │
       ├── Profit & Loss: Operating Expenses line incremented
       ├── Balance Sheet: Trade Payables incremented
       └── Tax Registers: GSTR-2B ITC available for offset
```

---

## 3. Lineage Map: Payment Sweep & Settlement

```
[Payment Gateways (Razorpay/Stripe) or Vendor Sweep]
       │
       ▼
[Atomic Transaction: integratePosting('gateway-settlement')]
       │
       ├── Lines Generation:
       │     ├── Debit Account #1000 (Bank Account)        : Net Cash Received
       │     ├── Debit Account #5010 (Gateway Fee Expense) : Processing Fee
       │     ├── Debit Account #1300 (Input Tax Credit)    : GST on Fee
       │     └── Credit Account #1100 (Trade Receivables)  : Gross Settlement
       │
       ▼
[Cash Flow Statement: Operating Activities Receipts]
       └── Bank Master (#1000) Real-Time Available Balance Updated
```
