# ASPERION FINANCE — GATEWAY SETTLEMENT DATABASE SCHEMA
**Document Identifier:** ASP-DB-SCHEMA-GW-01  
**Database File:** `data/finance.db` (SQLite 3)  
**Encoding:** UTF-8  
**ACID Guarantees:** Enabled (`PRAGMA foreign_keys = ON`, Write-Ahead Logging `WAL`)  

---

## 1. Relational Entities & Storage Strategy

No redundant databases are created. The module uses authoritative core tables:
1. `settings`: Key-value configuration storage (`key = 'payment_gateways'`).
2. `records`: Structured sub-ledger JSON documents (`module = 'gateway_escrow'`).
3. `journals`: Authoritative double-entry vouchers.
4. `lines`: Debit / Credit entries in integer paisa (`1 INR = 100 paisa`).
5. `audit`: Immutable SHA-256 hash-chained audit trails.

```
       +---------------------------------------------+
       |                  settings                   |
       |  (key='payment_gateways', payload=JSON)     |
       +---------------------------------------------+
                              |
                              v
       +---------------------------------------------+
       |                  records                    |
       |  (module='gateway_escrow', payload=JSON)    |
       +---------------------------------------------+
                              |
             (GL Posting: /api/integrate/gateway-settlement)
                              v
       +-----------------------+     1:N     +-----------------------+
       |       journals        |------------<|         lines         |
       | id, ref, day, memo    |             | account, debit, credit|
       +-----------------------+             +-----------------------+
```

---

## 2. Table Schemas

### 2.1 Table: `settings` (Gateway Configurations)
Stores gateway configurations without storing API secrets.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `key` | `TEXT` | `PRIMARY KEY` | Setting identifier (`'payment_gateways'`). |
| `payload` | `TEXT` | `NOT NULL` | Serialized JSON array of `GatewayConfig` objects. |

#### JSON Payload Structure:
```json
[
  {
    "id": "gw_razorpay",
    "name": "Razorpay",
    "merchant_id": "rzp_live_merch_asperion_9921",
    "account_ref": "AC_RZP_PRIMARY_01",
    "settlement_cycle": "T+1",
    "mdr_percent": 2.0,
    "fixed_fee": 0.0,
    "gst_rate": 18.0,
    "supported_methods": ["UPI", "Credit Card", "Debit Card", "Net Banking", "Wallets"],
    "status": "active"
  }
]
```

---

### 2.2 Table: `records` (Gateway Settlement Sub-Ledger)
Stores operational transactions and settlement batches under `module = 'gateway_escrow'`.

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Unique internal record ID. |
| `module` | `TEXT` | `NOT NULL` | Must be `'gateway_escrow'`. |
| `payload` | `TEXT` | `NOT NULL` | Serialized JSON containing transaction metadata. |
| `status` | `TEXT` | `NOT NULL DEFAULT 'draft'` | Workflow status (`'draft'`, `'approved'`, `'rejected'`). |
| `version` | `INTEGER` | `NOT NULL DEFAULT 1` | Optimistic locking version integer. |
| `creator` | `TEXT` | `NOT NULL` | Persona creating the record (`'analyst'`, `'admin'`). |
| `approver`| `TEXT` | `NULLABLE` | Persona approving the settlement (`'cfo-approver'`). |

#### JSON Payload Schema:
```json
{
  "title": "Razorpay Student Tuition Batch #RZP-20261119-01",
  "owner": "Payment Gateway Integrator",
  "gateway": "Razorpay",
  "order_id": "order_Nvd20261119A",
  "transaction_id": "pay_Nvd2026111901",
  "settlement_id": "settl_RZP2026111901",
  "customer": "Ananya Sen (GATE AI & Data Science Elite)",
  "invoice_number": "INV-2026-YUKTI-0981",
  "payment_date": "2026-11-18",
  "gross_amount": 36000.0,
  "gateway_fee": 720.0,
  "gst_on_fee": 129.6,
  "refund_amount": 0.0,
  "net_settlement": 35150.4,
  "settlement_date": "2026-11-19",
  "payment_method": "Credit Card",
  "bank_ref": "UTR-HDFC-9923847120",
  "status": "settled",
  "gl_posted": true,
  "reconciliation_status": "matched"
}
```

---

### 2.3 Tables: `journals` & `lines` (General Ledger Dual-Posting)
- `journals`: Stores journal headers with idempotency constraint on `reference UNIQUE`.
- `lines`: Stores balanced debit/credit lines in paisa integers.

```sql
CREATE TABLE IF NOT EXISTS journals (
    id INTEGER PRIMARY KEY,
    reference TEXT UNIQUE NOT NULL,
    day TEXT NOT NULL,
    entity TEXT NOT NULL,
    segment TEXT NOT NULL,
    memo TEXT NOT NULL,
    reversal_of INTEGER REFERENCES journals(id)
);

CREATE TABLE IF NOT EXISTS lines (
    id INTEGER PRIMARY KEY,
    journal_id INTEGER NOT NULL REFERENCES journals(id),
    account TEXT NOT NULL,
    debit INTEGER NOT NULL,
    credit INTEGER NOT NULL
);
```

---

## 3. Invariants & Integrity Constraints
1. **Double-Entry Balance:** $\sum \text{debit} = \sum \text{credit}$ across all rows in `lines`.
2. **Foreign Key Integrity:** `lines.journal_id` has 0 orphaned records.
3. **Period Lock Guardrail:** Postings with `day` in `closed_periods` are rejected.
4. **Zero API Secrets Leakage:** API keys and webhook secrets reside strictly in environment variables or private backend tables, never returned in frontend JSON payloads.
