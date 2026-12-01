# Treasury & Capital Data Flow Map

## 1. Overview
Modules 10 through 13 bridge corporate liquid capital, external payment gateways, and equity capitalization with the core accounting engine. This document maps the 5 end-to-end data workflows uniting treasury operations with General Ledger accounting and financial statements.

---

## 2. Cross-Module Data Pipelines

### Workflow A: Bank Transactions & Auto-Reconciliation
```
[External Bank Passbook / CSV Import]
                  │
                  ▼
[BRS Engine Matching (/api/calculate/bank-reconciliation)]
   - Statement Balance vs GL Cash Balance (#1000)
   - Discrepancy Detection & Adjustments
                  │
                  ▼
[Reconciliation Record Committed] (Status: APPROVED)
                  │
                  ▼
[Suggested Adjustment Postings (/api/integrate/bank-charge, /api/integrate/bank-interest)]
   - Debit:  5400 Bank Charges (or Debit: 1000 Cash)
   - Credit: 1000 Cash (or Credit: 4200 Interest Income)
                  │
                  ▼
[General Ledger 'lines' Table Updated]
                  │
                  ▼
[Executive Dashboard & 3-Statement Balance Sheet Cash Synchronized]
```

---

### Workflow B: Payment Gateway Settlement
```
[Customer Subscription / Course Fee Paid Online]
                  │
                  ▼
[Payment Gateway Webhook / Ingestion (/api/webhooks/razorpay)]
   - Verification of HMAC-SHA256 signature
                  │
                  ▼
[Settlement Batch Processed (/api/integrate/gateway-settlement)]
   - Line 1: Debit  #1000 Bank Operating Account (Net Payout)
   - Line 2: Debit  #5010 Payment Gateway Charges (MDR Fee)
   - Line 3: Debit  #1300 GST Input Tax Credit (18% on MDR)
   - Line 4: Credit #1100 Trade Receivables / Escrow In-Transit (Gross)
                  │
                  ▼
[General Ledger Invariant Preserved: Sum(Debits) == Sum(Credits)]
                  │
                  ▼
[Gateway Settlement Register Updated: status='settled', gl_posted=TRUE]
```

---

### Workflow C: Equity Capital Investment
```
[Investment Agreement Executed]
                  │
                  ▼
[Funds Received into Escrow / Current Bank Account]
                  │
                  ▼
[Capital Inflow Journal Posting (/api/integrate/capital)]
   - Line 1: Debit  #1000 Cash in Bank (Capital + Premium)
   - Line 2: Credit #3000 Share Capital (Face Value)
   - Line 3: Credit #3100 Share Premium (Surplus)
                  │
                  ▼
[Cap Table & Investor Master Synchronized (/api/records/investor)]
   - Shares count allocated to Lead VC / Syndicate
   - Ownership percentages recalculated across fully diluted pool
                  │
                  ▼
[Balance Sheet Shareholder Equity & Cash Position Increase in Sync]
```

---

### Workflow D: Investor Ownership & Share Issuance
```
[Board Resolution & Share Issuance]
                  │
                  ▼
[Investor Record Created (/api/records/investor)]
   - Shareholder name, instrument, category, shares count
                  │
                  ▼
[Dynamic Cap Table Engine]
   - Fully Diluted Shares Updated
   - Founder Ownership % Recalculated
   - Investor Ownership % Recalculated
   - ESOP Pool Holding Updated
                  │
                  ▼
[Investor Directory & Cap Table Donut Visualizations Updated in Real-Time]
```

---

### Workflow E: Funding Dilution & Runway Scenario
```
[Executive Term Sheet Negotiation]
                  │
                  ▼
[Dilution Simulator Engine (/api/calculate/dilution-simulator)]
   - Input: Pre-Money Valuation + Proposed Investment + ESOP Expansion
   - Output: Effective Share Price, New Shares Issued, Post-Closing Equity %
                  │
                  ▼
[CFO Decision Workspace Cash Runway Impact]
   - Projected Post-Closing Liquid Reserves = Current Cash + New Investment
   - Extended Runway Months = Projected Reserves / Monthly Net Burn
   - Simulation kept distinct from actual General Ledger accounting lines
```

---

## 3. Financial Invariant Enforcement
All automated settlement and transfer transactions enforce:
$$\Delta = |\sum \text{Debits} - \sum \text{Credits}| == 0.00$$
The accounting engine will fail and abort any transaction where Debits and Credits do not match, guaranteeing that the Balance Sheet remains balanced across all corporate treasury events.
