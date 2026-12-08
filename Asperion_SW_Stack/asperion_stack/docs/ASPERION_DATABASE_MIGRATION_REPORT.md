# Asperion OS — Database & PostgreSQL Migration Readiness Report

**Date:** 2026-12-08  
**Current Active Database:** Local SQLite (`asperion.db`)  
**PostgreSQL Status:** **NOT ACTIVE** — `.env` is not configured (`DATABASE_URL` unset). Migration has NOT been executed against a live PostgreSQL server (per strict rule: do not claim PostgreSQL is active without verifying the connection).

## 1. Current Database Inventory (`asperion.db`)
- **ORM Schema:** `147` SQLAlchemy models across `26` modules in `app/models/`.
- **Verified Row Counts (Observed):**
  - `user_accounts`: `81` (preserving all 8 core accounts `USR-DIR-001`..`USR-VND-001`)
  - `departments`: `8`
  - `department_members`: `6`
  - `department_permissions`: `5`
  - `employees`: `84`
  - `invoices`: `16`
  - `ap_bills`: `82`
  - `journals`: `628`
  - `lines`: `1677` (`Unbalanced journals: 0`)
  - `audit` (Finance): `1382`
  - `closed_periods`: `3`

## 2. Finance Workbench Integrity Verification
- `app/finance_engine/store.py` enforces integer-cent arithmetic (`cents()`), `2–100` lines per journal, strict `sum(debit) == sum(credit)`, closed-period locks (`closed_periods`), and SHA-256 hash-chained `audit` entries.
- Direct SQLite verification confirmed **`0` unbalanced journals** across all `628` posted journals (`1677` lines).

## 3. PostgreSQL Migration Readiness
- **Driver Installed:** `psycopg 3.3.9` installed in `venv`.
- **SQLAlchemy Pooling & SSL Support:** `app/database.py` supports PostgreSQL `pool_pre_ping=True`, `pool_size`, and SSL when `DATABASE_URL=postgresql+psycopg://...` is set.
- **Migration Script:** `scripts/migrate_sqlite_to_postgres.py` performs pre-migration SQLite WAL checkpoint + backup (`backups/asperion_pre_pg_*.db`), creates ORM tables + extra reflected tables (including `journals`, `lines`, `audit`, `closed_periods`), copies rows idempotently in topological order, resets PostgreSQL sequences, and verifies row-count parity.
- **Next Action Required From User:** Provide `.env` with valid `DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/asperion` to execute live migration and PostgreSQL verification.
