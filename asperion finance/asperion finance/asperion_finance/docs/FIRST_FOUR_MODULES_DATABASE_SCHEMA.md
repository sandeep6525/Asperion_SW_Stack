# Database Schema: First Four Sidebar Modules
**Asperion Corporate Finance & Operations Workbench**  
*Date: 18 November 2026*  
*RDBMS: SQLite 3*  
*Database Path: `finance.db`*

---

## 1. Relational Entity Overview

The first four sidebar modules interface with core relational tables and key-value configuration stores in SQLite to maintain full double-entry accounting integrity, segment lineage, and document storage.

```
+-------------------------------------------------------+
|                       journals                        |
|-------------------------------------------------------|
| id (TEXT, PK)                                         |
| date (TEXT)                                           |
| memo (TEXT)                                           |
| reference (TEXT)                                      |
| status (TEXT) -> 'draft', 'pending', 'posted'         |
| source (TEXT)                                         |
| created_by (TEXT)                                     |
| approved_by (TEXT)                                    |
+-------------------------------------------------------+
                           | 1
                           |
                           | N
+-------------------------------------------------------+
|                        lines                          |
|-------------------------------------------------------|
| id (INTEGER, PK, AUTOINCREMENT)                       |
| journal_id (TEXT, FK -> journals.id)                  |
| account (TEXT)                                        |
| debit (REAL)                                          |
| credit (REAL)                                         |
| segment (TEXT)                                        |
| description (TEXT)                                    |
+-------------------------------------------------------+

+-------------------------------------------------------+
|                       records                         |
|-------------------------------------------------------|
| id (TEXT, PK)                                         |
| module (TEXT) -> 'budget', 'compute_delivery', etc.  |
| payload (TEXT JSON)                                   |
| created_at (TEXT)                                     |
| updated_at (TEXT)                                     |
+-------------------------------------------------------+

+-------------------------------------------------------+
|                       settings                        |
|-------------------------------------------------------|
| key (TEXT, PK)                                        |
| value (TEXT JSON)                                     |
| updated_at (TEXT)                                     |
+-------------------------------------------------------+

+-------------------------------------------------------+
|                        audit                          |
|-------------------------------------------------------|
| id (INTEGER, PK, AUTOINCREMENT)                       |
| timestamp (TEXT)                                      |
| user (TEXT)                                           |
| action (TEXT)                                         |
| entity_type (TEXT)                                    |
| entity_id (TEXT)                                      |
| details (TEXT JSON)                                   |
+-------------------------------------------------------+
```

---

## 2. Table Specifications

### 2.1 Table: `journals`
Stores master journal transactions enforcing double-entry validation.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | Unique journal identifier (e.g., `JRN-2026-0042`) |
| `date` | `TEXT` | `NOT NULL` | Transaction date in ISO 8601 (`YYYY-MM-DD`) |
| `memo` | `TEXT` | `NOT NULL` | Description of business event |
| `reference` | `TEXT` | `NULLABLE` | External invoice, settlement, or PO reference |
| `status` | `TEXT` | `NOT NULL` | Posting status: `'draft'`, `'pending_approval'`, `'posted'` |
| `source` | `TEXT` | `DEFAULT 'manual'` | Transaction origin: `'system'`, `'ar'`, `'ap'`, `'payroll'` |
| `created_by` | `TEXT` | `NOT NULL` | Maker user ID |
| `approved_by` | `TEXT` | `NULLABLE` | Checker/approver user ID |

### 2.2 Table: `lines`
Stores the debit and credit legs of posted or pending journals.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Line ID |
| `journal_id` | `TEXT` | `REFERENCES journals(id) ON DELETE CASCADE` | Parent journal entry ID |
| `account` | `TEXT` | `NOT NULL` | Chart of Accounts identifier (e.g. `1000 - Cash`) |
| `debit` | `REAL` | `DEFAULT 0.0` | Debit monetary amount |
| `credit` | `REAL` | `DEFAULT 0.0` | Credit monetary amount |
| `segment` | `TEXT` | `DEFAULT 'YuktiPrep B2C'` | Associated business segment |
| `description` | `TEXT` | `NULLABLE` | Granular line detail |

### 2.3 Table: `records`
Generic structured document store for non-GL operational sub-ledgers.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `TEXT` | `PRIMARY KEY` | Record UUID |
| `module` | `TEXT` | `NOT NULL INDEXED` | Module domain identifier |
| `payload` | `TEXT` | `NOT NULL` | JSON serialized payload |
| `created_at` | `TEXT` | `NOT NULL` | Creation timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | Last update timestamp |

#### Module Payloads Used in First Four Modules:
- **`compute_delivery`**:
  ```json
  {
    "provider": "AWS / Bedrock",
    "service": "GPU Cluster A100",
    "segment": "Asperion AI Studio",
    "monthly_cost": 12450.00,
    "utilization_pct": 82.5,
    "billing_period": "2026-11"
  }
  ```
- **`budget`**:
  ```json
  {
    "segment": "YuktiPrep B2C",
    "department": "Engineering & Compute",
    "allocated_amount": 150000.00,
    "fiscal_year": "2026-2027",
    "quarter": "Q3"
  }
  ```
- **`strategic_objective`**:
  ```json
  {
    "horizon": "H1",
    "title": "Automate LLM Cash Reconciliation",
    "target_date": "2027-03-31",
    "owner": "VP Engineering",
    "status": "in_progress",
    "target_metric": "99.9% automated matching"
  }
  ```
- **`cfa_benchmark`**:
  ```json
  {
    "metric_code": "current_ratio",
    "target_value": 2.0,
    "industry_median": 1.75,
    "peer_75th_percentile": 2.30
  }
  ```

### 2.4 Table: `settings`
Stores enterprise key-value configurations and customized master data.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `key` | `TEXT` | `PRIMARY KEY` | Unique setting key |
| `value` | `TEXT` | `NOT NULL` | JSON serialized value |
| `updated_at` | `TEXT` | `NOT NULL` | Modification timestamp |

#### Primary Setting Keys:
- **`custom_segments`**:
  ```json
  [
    {
      "name": "YuktiPrep B2C",
      "code": "YP-B2C",
      "description": "Retail ed-tech platform",
      "archived": false
    },
    {
      "name": "YuktiEnterprise B2B",
      "code": "YE-B2B",
      "description": "Institutional corporate training",
      "archived": false
    },
    {
      "name": "Services & Consulting",
      "code": "SVC",
      "description": "Bespoke AI implementations",
      "archived": false
    },
    {
      "name": "Corporate Operations",
      "code": "CORP",
      "description": "Central administration & HR",
      "archived": false
    },
    {
      "name": "Asperion AI Studio",
      "code": "AAI",
      "description": "R&D model inference lab",
      "archived": false
    }
  ]
  ```

### 2.5 Table: `audit`
Immutable append-only ledger for SOX / institutional compliance tracking.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Sequence ID |
| `timestamp` | `TEXT` | `NOT NULL` | Execution timestamp |
| `user` | `TEXT` | `NOT NULL` | Performing user ID |
| `action` | `TEXT` | `NOT NULL` | Action code (`CREATE_SEGMENT`, `UPDATE_SEGMENT`, etc.) |
| `entity_type` | `TEXT` | `NOT NULL` | Entity affected |
| `entity_id` | `TEXT` | `NOT NULL` | Unique identifier of entity |
| `details` | `TEXT` | `NULLABLE` | JSON before/after state diff |

---

## 3. Data Integrity & Constraints

1. **Foreign Key Enforcement**: `PRAGMA foreign_keys = ON;` is enabled on all SQLite connection handshakes.
2. **ACID Transactions**: Multi-line journal writes and segment configuration updates execute inside atomic transactions (`BEGIN IMMEDIATE ... COMMIT`).
3. **Double-Entry Balance Constraint**: No journal is allowed into the `posted` state unless:
   $$\sum \text{Debit} = \sum \text{Credit}$$
