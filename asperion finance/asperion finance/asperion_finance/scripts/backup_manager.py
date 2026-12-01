"""Production Database Backup & Restore Utility for Asperion Corporate Finance."""
import os
import sys
import shutil
import sqlite3
import argparse
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / 'data' / 'finance.db'
BACKUP_DIR = ROOT / 'data' / 'backups'

def create_backup(tag=None):
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    ts = datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')
    tag_part = f"_{tag}" if tag else ""
    backup_file = BACKUP_DIR / f"finance_backup_{ts}{tag_part}.db"
    
    if not DB_PATH.exists():
        raise FileNotFoundError(f"Source database {DB_PATH} not found.")

    # SQLite online backup API ensures safe backup even during active writes
    src_conn = sqlite3.connect(DB_PATH)
    dst_conn = sqlite3.connect(backup_file)
    with dst_conn:
        src_conn.backup(dst_conn)
    dst_conn.close()
    src_conn.close()

    size_bytes = backup_file.stat().st_size
    print(f"[BACKUP SUCCESS] Backup created at: {backup_file} ({size_bytes:,} bytes)")
    return backup_file

def restore_backup(backup_file_path):
    bpath = Path(backup_file_path)
    if not bpath.exists():
        raise FileNotFoundError(f"Backup file not found at: {bpath}")

    # Verify integrity of backup before restoring
    chk_conn = sqlite3.connect(bpath)
    integrity = chk_conn.execute("PRAGMA integrity_check").fetchall()
    fk_check = chk_conn.execute("PRAGMA foreign_key_check").fetchall()
    chk_conn.close()

    if integrity != [('ok',)]:
        raise ValueError(f"Backup integrity check failed: {integrity}")
    if fk_check:
        raise ValueError(f"Backup foreign key violations found: {fk_check}")

    # Archive current DB before overwriting
    ts = datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')
    pre_restore_archive = BACKUP_DIR / f"pre_restore_archive_{ts}.db"
    if DB_PATH.exists():
        shutil.copy2(DB_PATH, pre_restore_archive)
        print(f"[PRE-RESTORE] Current database archived to {pre_restore_archive}")

    # Perform online restore
    src_conn = sqlite3.connect(bpath)
    dst_conn = sqlite3.connect(DB_PATH)
    with dst_conn:
        src_conn.backup(dst_conn)
    dst_conn.close()
    src_conn.close()

    print(f"[RESTORE SUCCESS] Database restored successfully from {bpath}")

def list_backups():
    BACKUP_DIR.mkdir(parents=True, exist_ok=True)
    backups = sorted(BACKUP_DIR.glob("*.db"), key=lambda p: p.stat().st_mtime, reverse=True)
    if not backups:
        print("No backups found in data/backups/")
        return []
    print(f"Found {len(backups)} backup(s):")
    for b in backups:
        dt = datetime.fromtimestamp(b.stat().st_mtime, tz=timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')
        print(f" - {b.name} ({b.stat().st_size:,} bytes) - {dt}")
    return backups

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description="Asperion Finance Backup & Restore Tool")
    parser.add_argument('--backup', action='store_true', help="Create online backup")
    parser.add_argument('--tag', type=str, default=None, help="Optional tag for backup file")
    parser.add_argument('--restore', type=str, default=None, help="Path to backup file to restore")
    parser.add_argument('--list', action='store_true', help="List available backups")

    args = parser.parse_args()
    if args.backup:
        create_backup(args.tag)
    elif args.restore:
        restore_backup(args.restore)
    elif args.list:
        list_backups()
    else:
        parser.print_help()
