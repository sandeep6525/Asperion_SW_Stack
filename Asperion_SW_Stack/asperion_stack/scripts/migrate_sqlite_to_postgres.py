"""
Asperion OS — Idempotent SQLite (asperion.db) to PostgreSQL Migration Script.
Preserves all primary keys, user_uids, password hashes, timestamps, and financial precision,
synchronizes PostgreSQL sequences, and verifies row-count parity.
"""
from datetime import datetime
import os
from pathlib import Path
import shutil
import sqlite3
import sys

from sqlalchemy import create_engine, inspect, MetaData, Table, text

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.database import Base  # noqa: E402
import app.models  # noqa: F401, E402


EXPECTED_CORE_USERS = {
    "director@asperion.in": "USR-DIR-001",
    "finance@asperion.in": "USR-FIN-002",
    "hr@asperion.in": "USR-HR-003",
    "delivery@asperion.in": "USR-DEL-004",
    "soc@asperion.in": "USR-SOC-005",
    "employee@asperion.in": "USR-EMP-001",
    "client@zenith.com": "USR-CLT-001",
    "vendor@nexuscables.in": "USR-VND-001",
}


def backup_sqlite(db_path: Path) -> Path:
    backup_dir = ROOT / "backups"
    backup_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    dest = backup_dir / f"asperion_pre_pg_{ts}.db"
    conn = sqlite3.connect(str(db_path))
    conn.execute("PRAGMA wal_checkpoint(TRUNCATE);")
    conn.close()
    shutil.copy2(db_path, dest)
    print(f"[BACKUP] Created SQLite backup: {dest} ({dest.stat().st_size} bytes)")
    return dest


def migrate(sqlite_path: Path, target_url: str) -> int:
    if not sqlite_path.exists():
        print(f"[ERROR] Source SQLite DB not found: {sqlite_path}")
        return 1

    backup_sqlite(sqlite_path)

    src_engine = create_engine(f"sqlite:///{sqlite_path}")
    dst_engine = create_engine(target_url, pool_pre_ping=True)

    # 1. Create all ORM tables on PostgreSQL
    Base.metadata.create_all(bind=dst_engine)

    # Reflect any extra tables present in SQLite (e.g. inline audit tables)
    src_meta = MetaData()
    src_meta.reflect(bind=src_engine)
    dst_insp = inspect(dst_engine)
    existing_dst = set(dst_insp.get_table_names())

    for tbl_name, src_tbl in src_meta.tables.items():
        if tbl_name not in existing_dst and tbl_name != "sqlite_sequence":
            Table(tbl_name, MetaData(), *[c.copy() for c in src_tbl.columns]).create(bind=dst_engine, checkfirst=True)

    # 2. Copy tables in ORM topological dependency order, then remaining reflected tables
    ordered_names = [t.name for t in Base.metadata.sorted_tables if t.name in src_meta.tables]
    extra_names = [n for n in sorted(src_meta.tables.keys()) if n not in ordered_names and n != "sqlite_sequence"]
    all_tables = ordered_names + extra_names

    mismatches = []
    for tbl_name in all_tables:
        src_tbl = src_meta.tables[tbl_name]
        dst_meta = MetaData()
        dst_tbl = Table(tbl_name, dst_meta, autoload_with=dst_engine)

        with src_engine.connect() as sc:
            rows = [dict(r._mapping) for r in sc.execute(src_tbl.select()).fetchall()]

        if not rows:
            continue

        # Filter to columns present in destination
        dst_cols = {c.name for c in dst_tbl.columns}
        pk_cols = [c.name for c in dst_tbl.primary_key.columns]

        with dst_engine.begin() as dc:
            existing_pks = set()
            if len(pk_cols) == 1:
                pk = pk_cols[0]
                existing_pks = {r[0] for r in dc.execute(text(f'SELECT "{pk}" FROM "{tbl_name}"')).fetchall()}
                to_insert = [{k: v for k, v in row.items() if k in dst_cols} for row in rows if row.get(pk) not in existing_pks]
            else:
                cnt = dc.execute(text(f'SELECT COUNT(*) FROM "{tbl_name}"')).scalar() or 0
                to_insert = [{k: v for k, v in row.items() if k in dst_cols} for row in rows] if cnt == 0 else []

            if to_insert:
                dc.execute(dst_tbl.insert(), to_insert)

            # Synchronize sequence for single integer 'id' PK
            if "id" in pk_cols:
                dc.execute(
                    text(
                        f"SELECT setval(pg_get_serial_sequence('\"{tbl_name}\"', 'id'), "
                        f"COALESCE((SELECT MAX(id) FROM \"{tbl_name}\"), 1), "
                        f"(SELECT COUNT(*) > 0 FROM \"{tbl_name}\"))"
                    )
                )

        # Verify parity
        with src_engine.connect() as sc, dst_engine.connect() as dc:
            s_cnt = sc.execute(text(f'SELECT COUNT(*) FROM "{tbl_name}"')).scalar() or 0
            d_cnt = dc.execute(text(f'SELECT COUNT(*) FROM "{tbl_name}"')).scalar() or 0
            if s_cnt != d_cnt:
                mismatches.append((tbl_name, s_cnt, d_cnt))
            print(f"[TABLE] {tbl_name}: SQLite={s_cnt} PostgreSQL={d_cnt}")

    # Verify core user IDs
    with dst_engine.connect() as dc:
        for email, exp_uid in EXPECTED_CORE_USERS.items():
            got = dc.execute(
                text("SELECT user_uid FROM user_accounts WHERE email = :em"),
                {"em": email},
            ).scalar()
            if got != exp_uid:
                print(f"[ERROR] User ID mismatch for {email}: expected {exp_uid}, got {got}")
                return 2
    print("[VERIFY] All 8 core User IDs verified in PostgreSQL.")

    if mismatches:
        print(f"[ERROR] Row count mismatches: {mismatches}")
        return 3

    print("[SUCCESS] SQLite to PostgreSQL migration completed with 100% row parity.")
    return 0


if __name__ == "__main__":
    target = os.environ.get("TARGET_DATABASE_URL") or os.environ.get("DATABASE_URL") or ""
    if not target.startswith("postgresql"):
        print("[ERROR] Set TARGET_DATABASE_URL or DATABASE_URL to a postgresql+psycopg:// URL.")
        sys.exit(1)
    sys.exit(migrate(ROOT / "asperion.db", target))
