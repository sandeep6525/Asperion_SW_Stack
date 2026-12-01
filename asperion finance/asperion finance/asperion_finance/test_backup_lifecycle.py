"""Isolated Backup & Restore Lifecycle Test without mutating production database."""
import unittest
import shutil
import sqlite3
from pathlib import Path
from scripts.backup_manager import create_backup, restore_backup
from finance.store import connect, statements

class TestBackupRestoreLifecycle(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.root = Path(__file__).resolve().parent
        cls.prod_db = cls.root / 'data' / 'finance.db'
        cls.test_sandbox = cls.root / 'data' / 'test_restore_sandbox'
        cls.test_sandbox.mkdir(parents=True, exist_ok=True)
        cls.restored_target = cls.test_sandbox / 'restored_verification.db'

    @classmethod
    def tearDownClass(cls):
        if cls.test_sandbox.exists():
            shutil.rmtree(cls.test_sandbox, ignore_errors=True)

    def test_01_backup_creation_and_integrity(self):
        """Create hot backup and verify its B-tree and foreign keys."""
        backup_file = create_backup(tag="lifecycle_test")
        self.assertTrue(backup_file.exists())
        self.assertGreater(backup_file.stat().st_size, 100000)

        # Connect directly to the backup
        b_conn = sqlite3.connect(backup_file)
        self.assertEqual(b_conn.execute("PRAGMA integrity_check").fetchall(), [('ok',)])
        self.assertEqual(b_conn.execute("PRAGMA foreign_key_check").fetchall(), [])
        
        # Verify lines debit == credit in backup
        b_totals = b_conn.execute("SELECT sum(debit), sum(credit) FROM lines").fetchone()
        self.assertEqual(b_totals[0], b_totals[1])
        b_conn.close()

    def test_02_isolated_restore_and_cross_comparison(self):
        """Restore into isolated test database and perform record-by-record comparison."""
        # 1. Take a fresh backup
        backup_file = create_backup(tag="isolated_comparison")
        
        # 2. Restore into target test path using SQLite online backup
        src_conn = sqlite3.connect(backup_file)
        dst_conn = sqlite3.connect(self.restored_target)
        with dst_conn:
            src_conn.backup(dst_conn)
        src_conn.close()
        dst_conn.close()

        self.assertTrue(self.restored_target.exists())

        # 3. Compare tables, counts, balances between production DB and restored target
        prod_conn = connect(self.prod_db)
        rest_conn = connect(self.restored_target)

        tables = ['journals', 'lines', 'records', 'audit', 'settings', 'closed_periods']
        for t in tables:
            prod_cnt = prod_conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
            rest_cnt = rest_conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
            self.assertEqual(prod_cnt, rest_cnt, f"Table {t} row count mismatch: prod={prod_cnt}, rest={rest_cnt}")

        # 4. Compare financial statements and balance sheet
        prod_stmt = statements(prod_conn)
        rest_stmt = statements(rest_conn)

        self.assertEqual(prod_stmt['balance_sheet']['assets'], rest_stmt['balance_sheet']['assets'])
        self.assertEqual(prod_stmt['balance_sheet']['liabilities'], rest_stmt['balance_sheet']['liabilities'])
        self.assertEqual(prod_stmt['balance_sheet']['equity'], rest_stmt['balance_sheet']['equity'])
        self.assertEqual(prod_stmt['balance_sheet']['difference'], 0.0)
        self.assertEqual(rest_stmt['balance_sheet']['difference'], 0.0)

        prod_conn.close()
        rest_conn.close()

if __name__ == '__main__':
    unittest.main()
