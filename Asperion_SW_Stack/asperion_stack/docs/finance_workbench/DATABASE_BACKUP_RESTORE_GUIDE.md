# ASPERION FINANCE — DATABASE BACKUP & RESTORE GUIDE

**Target Database:** `data/finance.db`  
**Backup Directory:** `data/backups/`  
**Tool Script:** `scripts/backup_manager.py`

---

## 1. Automated Online Backup

Asperion Finance uses SQLite's hot online backup API, allowing complete, non-blocking snapshot backups even during concurrent transaction processing.

### Command:
```powershell
# Create standard timestamped backup
py scripts/backup_manager.py --backup

# Create tagged backup (e.g. before month-end period freeze)
py scripts/backup_manager.py --backup --tag "month_end_freeze"
```

### Output:
```text
[BACKUP SUCCESS] Backup created at: .../data/backups/finance_backup_20261119_092303_pre_audit.db (368,640 bytes)
```

---

## 2. Listing Existing Backups

### Command:
```powershell
py scripts/backup_manager.py --list
```

### Output:
```text
Found 1 backup(s):
 - finance_backup_20261119_092303_pre_audit.db (368,640 bytes) - 2026-11-19 09:23:03 UTC
```

---

## 3. Database Restore Procedure

The restore engine automatically executes two safety checks before committing any restore:
1. Validates SQLite B-Tree health via `PRAGMA integrity_check`.
2. Validates relational integrity via `PRAGMA foreign_key_check`.
3. Creates a pre-restore archive of the current live database in `data/backups/pre_restore_archive_<timestamp>.db`.

### Command:
```powershell
py scripts/backup_manager.py --restore "data/backups/finance_backup_20261119_092303_pre_audit.db"
```

### Output:
```text
[PRE-RESTORE] Current database archived to .../data/backups/pre_restore_archive_20261119_092800.db
[RESTORE SUCCESS] Database restored successfully from data/backups/finance_backup_20261119_092303_pre_audit.db
```

---

## 4. Disaster Recovery Checklist

1. Stop application server (`py -m finance.server`).
2. Run restore command pointing to desired backup snapshot.
3. Restart server and check `/api/health` endpoint:
   - Confirm `"ledger_balanced": true`
   - Confirm `"balance_difference": 0.0`
4. Run regression suite: `py test_enterprise_integration.py`.
