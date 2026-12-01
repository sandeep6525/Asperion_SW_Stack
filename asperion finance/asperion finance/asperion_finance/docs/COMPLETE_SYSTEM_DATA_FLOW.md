# ASPERION FINANCE — COMPLETE SYSTEM DATA FLOW & ARCHITECTURE

**System:** Asperion Corporate Finance & Operations Workbench  
**Standard:** Double-Entry Indian Accounting Standards (Ind AS)  
**Database:** SQLite (`data/finance.db`)  
**Backend:** Python 3.13 (`finance/server.py`, `finance/store.py`, `finance/models.py`)  
**Frontend:** React 19 + TypeScript + Tailwind CSS + Recharts (`http://localhost:3000`)

---

## 1. End-to-End Architectural Pipeline

Every financial action follows a strict, verifiable flow:

```
[ User Interaction / Form ]
           │
           ▼
[ React Feature Page / Component ]
           │
           ▼
[ financeService.ts / apiClient.ts ]  <--- Injects Bearer Token (Bearer <token>)
           │
           ▼
[ Python HTTP Server (server.py) ]    <--- Validates Rate Limit, Brute-Force Gate & Bearer Token
           │
           ▼
[ RBAC Permission Enforcement ]       <--- Enforces Role Matrix (Admin, Approver, Analyst, etc.)
           │
           ▼
[ Financial Engines (models.py) ]     <--- Pure Mathematical Invariant Calculators
           │
           ▼
[ Atomic Transaction (store.py) ]     <--- Executes SQLite Queries & Cryptographic Hash Block
           │
           ▼
[ SQLite Database (finance.db) ]      <--- Persists Double-Entry Journals, Lines & Records
           │
           ▼
[ JSON API Response ]
           │
           ▼
[ React State Update / Recharts ]     <--- Renders Dynamic Cards, KPI Gauges, Tables & Charts
```

---

## 2. Dynamic Data Invariants

1. **Double-Entry Balance Guarantee:**
   $$\sum \text{Debits} - \sum \text{Credits} = 0$$
   Every voucher must balance down to ₹0.00 before being committed to `lines`.

2. **Immutable Period Lock:**
   Once a period is frozen in `closed_periods`, the backend rejects any backdated vouchers.

3. **Cryptographic Audit Trail:**
   Every mutating action creates a block:
   $$\text{Block Hash} = \text{SHA-256}(\text{Prev Hash} \parallel \text{Timestamp} \parallel \text{Actor} \parallel \text{Action} \parallel \text{Payload})$$
   Any modification to historical records breaks the hash verification.

4. **Single Source of Truth:**
   All 25 sidebar navigation routes derive their KPIs directly from persisted SQLite accounting rows. No hardcoded or dummy financial figures exist in production components.
