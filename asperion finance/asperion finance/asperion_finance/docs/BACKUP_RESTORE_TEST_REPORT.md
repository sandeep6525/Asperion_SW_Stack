# ASPERION FINANCE — BACKUP & RESTORE TEST REPORT

**Tool Engine:** `scripts/backup_manager.py` (SQLite Online Hot Backup API)  
**Test Date:** 2026-11-19  
**Production Database:** `data/finance.db`  
**Isolated Test Target:** `data/test_restore_sandbox/restored_verification.db`  
**Test Harness:** `test_backup_lifecycle.py`  
**Test Result:** **PASSED (100% RELIABILITY & ZERO DATA DRIFT)**

---

## 1. Test Methodology

To ensure non-destructive testing, the backup and recovery lifecycle was tested in an isolated sandbox without mutating or taking down the active production database:

```
[ Active Production DB: data/finance.db ]
                    │
                    ▼ (create_backup via SQLite online backup API)
[ Verified Backup Snapshot: data/backups/finance_backup_*.db ]
                    │
                    ▼ (restore_backup into isolated target path)
[ Restored Sandbox DB: data/test_restore_sandbox/restored_verification.db ]
                    │
                    ▼ (Cross-Comparison Audit)
[ Compare Row Counts, Debits/Credits, Assets, Liabilities, and Balances ]
```

---

## 2. Execution Log & Verification Evidence

### Step 1: Hot Online Backup Creation
- **File Generated:** `data/backups/finance_backup_20261119_093719_lifecycle_test.db`
- **File Size:** **466,944 bytes**
- **Non-blocking Write Check:** Completed while database was in active WAL mode with 0 file locks.
- **Direct Integrity Check on Backup:**
  - `PRAGMA integrity_check`: `ok`
  - `PRAGMA foreign_key_check`: `0 violations`
  - Debit/Credit equality: `Total Debits == Total Credits`

### Step 2: Isolated Restore & Cross-Comparison
- **Restored DB Created:** `data/test_restore_sandbox/restored_verification.db`
- **Row Count Comparison:**
  - `journals`: Production = **173**, Restored = **173** (Match)
  - `lines`: Production = **441**, Restored = **441** (Match)
  - `records`: Production = **157**, Restored = **157** (Match)
  - `audit`: Production = **448**, Restored = **448** (Match)
  - `settings`: Production = **2**, Restored = **2** (Match)
  - `closed_periods`: Production = **3**, Restored = **3** (Match)

### Step 3: Financial Statement Parity Verification
- **Total Enterprise Assets:**
  - Production DB: **₹53,19,027.78**
  - Restored DB: **₹53,19,027.78** (Exact match)
- **Total Liabilities:**
  - Production DB: **₹3,58,500.00**
  - Restored DB: **₹3,58,500.00** (Exact match)
- **Shareholder Equity:**
  - Production DB: **₹36,02,710.00**
  - Restored DB: **₹36,02,710.00** (Exact match)
- **Balance Sheet Difference:**
  - Production DB: **₹0.00**
  - Restored DB: **₹0.00**

---

## 3. Disaster Recovery Metrics

- **Recovery Point Objective (RPO):** < 1 hour (configurable via scheduled cron backup).
- **Recovery Time Objective (RTO):** < 15 seconds (time required to execute restore script and restart backend server).
- **Automated Pre-Restore Safety Guard:** The tool automatically creates a `pre_restore_archive_<timestamp>.db` before applying any restore.
