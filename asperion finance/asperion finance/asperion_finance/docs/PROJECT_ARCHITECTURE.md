# PROJECT ARCHITECTURE: Asperion Finance Workbench

## 1. Executive Overview
The **Asperion / YuktiPrep Corporate Finance & Operations Workbench** is an institutional-grade, double-entry financial planning, statutory compliance, and CFO analytics platform designed for dual operating entities:
- **Asperion Digital Technologies Pvt Ltd** (Corporate entity, AI Studio & Technology services)
- **YuktiPrep** (EdTech B2C test prep platform) and **YuktiEnterprise** (B2B Higher-Ed institution services)

The system adheres strictly to:
- **Ind AS (Indian Accounting Standards)** core double-entry accounting.
- **Section 134(5)(e) of the Companies Act, 2013** for Internal Financial Controls over Financial Reporting (ICFR).
- **Dual Maker-Checker Segregation of Duties (SoD)** with token-level authorization.
- **HMAC-SHA256 Merkle-Chained Ledger Audit Trails** preventing tampering.

---

## 2. System Architecture & Topology

```
+-----------------------------------------------------------------------------------+
|                        REACT FRONTEND (Vite + TypeScript)                        |
|                                                                                   |
|  - AppLayout (Fixed Enterprise Collapsible/Pinnable Sidebar + Topbar)             |
|  - Centralized React Router v6+ (25 Primary Views + 27 Module Pages)              |
|  - TanStack Query v5 Server State & Auto-Refetching                               |
|  - Centralized Axios API Client with Bearer Authentication Interceptors           |
|  - Reusable Components: DataTable (Sort, Search, Paginate, Export CSV), Charts,    |
|    Modals, Toasts, Form Builders, KPI Cards, Global Search (Ctrl+K)              |
+-----------------------------------------------------------------------------------+
                                        |  HTTP REST / Bearer Token
                                        v
+-----------------------------------------------------------------------------------+
|                    PYTHON BACKEND (finance.server / http.server)                 |
|                                                                                   |
|  - Port 8080 (Loopback only, 127.0.0.1)                                           |
|  - High-performance Standard Library HTTP engine (No pip dependencies required)   |
|  - 50 Analytical Calculation Engines (`finance.models` & `finance.cfo`)            |
|  - Dual Maker-Checker Workflow & State Transition Engine                          |
|  - Webhook Receiver (Razorpay, Stripe, Bank APIs)                                 |
|  - Model Context Protocol (MCP) Server Integration                                |
|  - Statutory Tax & Tally Connector Exporters (GSTR-1 JSON, Tally XML)              |
+-----------------------------------------------------------------------------------+
                                        |  SQL Operations
                                        v
+-----------------------------------------------------------------------------------+
|                       SQLITE PERSISTENCE (`data/finance.db`)                     |
|                                                                                   |
|  - `journals`: Double-entry transaction headers with reversal linkage             |
|  - `lines`: Integer paise debit/credit line items linked to Chart of Accounts     |
|  - `records`: 27 Enterprise Registers with optimistic concurrency versioning       |
|  - `audit`: HMAC-SHA256 chained transaction logs with verified parent hashes      |
|  - `settings`: JSON assumptions and entity baseline parameters                    |
|  - `closed_periods`: Hard accounting period lock tracking                         |
+-----------------------------------------------------------------------------------+
```

---

## 3. Core Accounting Engine & Invariants
1. **Integer Paise Storage**: All ledger calculations execute in exact integer currency units (paise = 1/100 INR) to eliminate floating-point inaccuracies.
2. **Double-Entry Balance Constraint**: Every journal entry enforces $\sum \text{Debits} = \sum \text{Credits}$ before insertion. Unbalanced journals are rejected with HTTP 400.
3. **Period Locking**: Closed accounting periods (`closed_periods` table) reject any new journal postings or retroactive modifications.
4. **Automated Sub-Ledger Integration**:
   - Customer Invoices: Debits Accounts Receivable (`1100`), Credits Revenue (`4000`/`4100`) and Output GST (`2210`).
   - Vendor Bills: Debits Expense (`5000`–`5400`) and Input Tax Credit (`1300`), Credits Accounts Payable (`2000`) and TDS Payable (`2220`).
   - Payment Gateway Settlements: Debits Bank (`1000`) and Gateway Charges (`5010`), Credits Accounts Receivable (`1100`).

---

## 4. Role-Based Access Control (RBAC) Matrix
The system recognizes 5 primary roles (plus institutional stakeholder personas):
- **ADMIN** (`local-admin`): Superuser. Full administrative control, system settings, accounting period close, user management, and ledger posting.
- **APPROVER** (`cfo-approver`): Chief Financial Officer / Checker. Dual-token authorization for disbursements $> \text{₹}25,000$, journal approval, and bank reconciliations.
- **ANALYST** (`analyst-maker`): Senior Financial Analyst / Maker. Drafts journals, records customer invoices, vendor bills, runs scenario models, submits for checker approval.
- **FOUNDER** (`founder-ceo`): Executive Promoter. Cap table management, runway monitoring, 8-pillar business-tech matrix review, high-level approvals.
- **VIEWER** (`auditor-viewer`): Statutory Auditor. Read-only trial balance inspection, audit trail cryptographic verification, statutory export generation.

