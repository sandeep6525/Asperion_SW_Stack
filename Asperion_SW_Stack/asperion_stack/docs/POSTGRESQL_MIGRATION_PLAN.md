# Asperion OS — PostgreSQL Migration Plan

**Source Database:** Unified SQLite (`asperion.db`, 163 tables) + Finance Engine SQLite (`finance.db`)  
**Target Database:** PostgreSQL 17 (`postgresql+psycopg://USER:PASSWORD@HOST:5432/asperion`)  
**Driver:** `psycopg[binary]` (SQLAlchemy 2.1.9)

## 1. Existing Database Architecture Audit
- **Primary ORM Engine (`app/database.py`):** SQLAlchemy `create_engine(settings.DATABASE_URL)` with `SessionLocal` and `Base`.
- **SQLite-Specific Constructs Identified:**
  1. **Raw `PRAGMA table_info(...)` calls:** `app/api/communications.py`, `app/api/training.py`, `app/core/security.py` -> Replace with `sqlalchemy.inspect(bind).get_columns(table_name)`.
  2. **Raw `PRAGMA wal_checkpoint` & `asperion.db` size check:** `app/engines/operations_engine.py` -> Guard by dialect (`engine.dialect.name == "sqlite"` vs PostgreSQL `pg_database_size(current_database())`).
  3. **Inline `CREATE TABLE IF NOT EXISTS ... (id INTEGER PRIMARY KEY AUTOINCREMENT, ...)` audit tables:** `app/api/analytics.py`, `cybersecurity.py`, `itsm.py`, `pmo.py`, `sdlc.py`, `strategy.py`, `ticketing_notifications.py` -> Use `SERIAL PRIMARY KEY` on PostgreSQL and `INTEGER PRIMARY KEY AUTOINCREMENT` on SQLite.
  4. **Finance Engine (`app/finance_engine/store.py`, `server.py`, `mcp_server.py`):** Uses direct `sqlite3` connection to `finance.db`. Will be documented and unified/bridged so Finance Workbench state & Asperion OS share PostgreSQL as the primary store.

## 2. Migration Strategy
1. **Configuration:** Configure `DATABASE_URL` via environment variables (`.env`), enable SQLAlchemy connection pooling (`pool_size=10`, `max_overflow=20`, `pool_pre_ping=True`, `pool_recycle=1800`), and optional SSL (`DB_SSLMODE`).
2. **Backup:** Snapshot `asperion.db` (after `PRAGMA wal_checkpoint(TRUNCATE)`) to `backups/` before touching PostgreSQL.
3. **Schema Creation:** Run `Base.metadata.create_all(bind=pg_engine)` plus inline audit tables on PostgreSQL.
4. **Data Transfer:** Copy all rows in topological dependency order (`Base.metadata.sorted_tables`), preserving primary keys, `user_uid` (`USR-DIR-001`..`USR-VND-001`), password hashes, timestamps, and decimal precision.
5. **Sequence Synchronization:** Reset every PostgreSQL sequence via `setval(pg_get_serial_sequence(tbl, 'id'), COALESCE(MAX(id), 1))`.
6. **Parity & Verification:** Compare SQLite vs PostgreSQL row counts, user accounts, Finance balances, and run full `pytest`, `npm run build`, `npm run lint`, and Chrome E2E.

## 3. Rollback Plan
- Original `asperion.db` and `finance.db` remain untouched on disk.
- Setting `DATABASE_URL=sqlite:///./asperion.db` in `.env` immediately reverts the application to SQLite with zero data loss.
