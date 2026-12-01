# DATABASE ARCHITECTURE: Asperion Finance

## 1. Storage Engine
- **Engine**: SQLite 3 with Write-Ahead Logging (WAL) enabled (`PRAGMA journal_mode=WAL`).
- **Path**: `data/finance.db`
- **Concurrency**: Foreign key enforcement, serial transactions on journal posting, and integer-precision financial accounting.

---

## 2. Relational Schema Definition

### 1. `journals`
Stores immutable double-entry journal vouchers.
```sql
CREATE TABLE journals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reference TEXT UNIQUE,       -- Voucher reference code (e.g. JRN-2026-001, WH-RAZ-AD0436)
    day TEXT NOT NULL,           -- Accounting date in ISO 8601 YYYY-MM-DD
    entity TEXT NOT NULL,        -- Operating legal entity (Asperion Digital Technologies Pvt Ltd)
    segment TEXT NOT NULL,       -- Business vertical (YuktiPrep, Services, Corporate)
    memo TEXT NOT NULL,          -- Purpose and business narrative
    reversal_of INTEGER REFERENCES journals(id) -- Linked voucher if this is a reversal entry
);
```

### 2. `lines`
Debit and credit line items for balanced journals. All monetary values stored in **paise** ($1 \text{ INR} = 100 \text{ paise}$).
```sql
CREATE TABLE lines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    journal_id INTEGER NOT NULL REFERENCES journals(id) ON DELETE CASCADE,
    account TEXT NOT NULL,       -- Account code (e.g. '1000', '2100', '4000')
    debit INTEGER NOT NULL DEFAULT 0,  -- Amount in paise
    credit INTEGER NOT NULL DEFAULT 0  -- Amount in paise
);
CREATE INDEX idx_lines_journal ON lines(journal_id);
CREATE INDEX idx_lines_account ON lines(account);
```

### 3. `records`
Generic structured registry for all 27 Enterprise Operating Registers.
```sql
CREATE TABLE records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    module TEXT NOT NULL,        -- One of 27 register keys (e.g. 'invoice', 'budget', 'risk')
    payload TEXT NOT NULL,       -- JSON serialized document payload
    status TEXT NOT NULL DEFAULT 'draft', -- 'draft', 'submitted', 'approved', 'rejected', 'completed'
    version INTEGER NOT NULL DEFAULT 1,   -- Optimistic concurrency control lock
    creator TEXT NOT NULL,       -- Actor username who initiated the record (Maker)
    approver TEXT                -- Actor username who signed off the record (Checker)
);
CREATE INDEX idx_records_module ON records(module);
CREATE INDEX idx_records_status ON records(status);
```

### 4. `audit`
Immutable, tamper-evident Merkle-chained audit log.
```sql
CREATE TABLE audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at TEXT NOT NULL,            -- ISO 8601 UTC timestamp
    actor TEXT NOT NULL,         -- Authenticated user performing action
    action TEXT NOT NULL,        -- Action verb (e.g. 'journal.post', 'record.transition')
    payload TEXT NOT NULL,       -- Action parameters and previous state JSON
    prev_hash TEXT NOT NULL,     -- HMAC-SHA256 signature of the preceding audit record
    hash TEXT NOT NULL           -- HMAC-SHA256 signature of (prev_hash + at + actor + action + payload)
);
```

### 5. `settings`
Persistent application settings, model defaults, and entity parameters.
```sql
CREATE TABLE settings (
    key TEXT PRIMARY KEY,        -- Setting key (e.g. 'assumptions')
    payload TEXT NOT NULL        -- JSON serialized configuration dictionary
);
```

### 6. `closed_periods`
Registry of locked accounting months preventing retroactive posting.
```sql
CREATE TABLE closed_periods (
    period TEXT PRIMARY KEY      -- Accounting period in YYYY-MM format (e.g. '2026-10')
);
```

