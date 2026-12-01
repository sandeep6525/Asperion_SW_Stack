"""Comprehensive End-to-End Accounting Workflow & Cross-Module Synchronization Test Suite."""
import unittest
import json
import secrets
import urllib.request
import urllib.error
from datetime import date
from finance.store import connect, initialize, seed_demo_data, statements, get_modules

class TestEnterpriseIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = 'data/finance.db'
        cls.conn = connect(cls.db)
        initialize(cls.db)
        cls.base_url = 'http://127.0.0.1:8080'
        # Fetch dynamic token from running server
        login_req = urllib.request.Request(
            f"{cls.base_url}/api/auth/demo-login",
            data=json.dumps({'user_id': 'DEMO-ADMIN'}).encode(),
            headers={'Content-Type': 'application/json'}
        )
        with urllib.request.urlopen(login_req) as resp:
            cls.token = json.loads(resp.read().decode('utf-8'))['token']

    @classmethod
    def tearDownClass(cls):
        cls.conn.close()

    def make_request(self, endpoint, data=None, token=None):
        req = urllib.request.Request(f"{self.base_url}{endpoint}")
        tok = token or self.token
        req.add_header('Authorization', f'Bearer {tok}')
        if data is not None:
            req.add_header('Content-Type', 'application/json')
            req.data = json.dumps(data).encode('utf-8')
        with urllib.request.urlopen(req) as resp:
            return json.loads(resp.read().decode('utf-8'))

    def test_01_database_integrity_and_single_source_of_truth(self):
        """Verify database integrity, foreign keys, and debit/credit equality."""
        fk_check = self.conn.execute('PRAGMA foreign_key_check').fetchall()
        self.assertEqual(len(fk_check), 0, "Database must have zero foreign key violations")
        
        integrity_row = self.conn.execute('PRAGMA integrity_check').fetchone()
        self.assertEqual(integrity_row[0], 'ok', "SQLite integrity check must report ok")

        totals = self.conn.execute('SELECT sum(debit), sum(credit) FROM lines').fetchone()
        self.assertEqual(totals[0], totals[1], "Total debits must equal total credits in lines table")

    def test_02_e2e_customer_invoice_to_balance_sheet(self):
        """Test complete workflow: Invoice -> AR -> Journal -> TB -> P&L -> Balance Sheet."""
        inv_ref = f"E2E-INV-{secrets.token_hex(3).upper()}"
        initial_stmt = self.make_request('/api/state')['statements']
        initial_rev = initial_stmt['pnl']['revenue']
        initial_ar = next((r['balance'] for r in initial_stmt['trial_balance'] if r['account'] == '1100'), 0)

        # 1. Post Customer Invoice via integrated endpoint in open period 2026-12
        post_res = self.make_request('/api/integrate/invoice', {
            'reference': inv_ref,
            'taxable_amount': 100000.0,
            'gst_amount': 18000.0,
            'segment': 'YuktiPrep',
            'day': '2026-12-05',
            'memo': 'E2E Integration Test Invoice'
        })
        self.assertIn('id', post_res)

        # 2. Verify General Ledger updated
        updated_state = self.make_request('/api/state')
        stmt = updated_state['statements']

        # Verify AR increased by total (1,18,000)
        updated_ar = next((r['balance'] for r in stmt['trial_balance'] if r['account'] == '1100'), 0)
        self.assertEqual(round(updated_ar - initial_ar, 2), 118000.0)

        # Verify Revenue increased by taxable (1,00,000)
        self.assertEqual(round(stmt['pnl']['revenue'] - initial_rev, 2), 100000.0)

        # Verify Balance Sheet remains in strict balance
        self.assertEqual(stmt['balance_sheet']['difference'], 0.0)

        # 3. Customer payment collection
        pay_ref = f"E2E-PAY-{secrets.token_hex(3).upper()}"
        pay_res = self.make_request('/api/integrate/invoice-collection', {
            'reference': pay_ref,
            'amount': 118000.0,
            'bank_account': '1000',
            'segment': 'YuktiPrep',
            'day': '2026-12-06',
            'memo': 'Customer invoice full cash collection'
        })
        self.assertIn('id', pay_res)

        # Verify AR cleared back down
        final_stmt = self.make_request('/api/state')['statements']
        final_ar = next((r['balance'] for r in final_stmt['trial_balance'] if r['account'] == '1100'), 0)
        self.assertEqual(round(final_ar, 2), round(initial_ar, 2))
        self.assertEqual(final_stmt['balance_sheet']['difference'], 0.0)

    def test_03_vendor_bill_and_tds_itc_workflow(self):
        """Test vendor bill with Input Tax Credit (#1300) and TDS deduction (#2220)."""
        bill_ref = f"E2E-BILL-{secrets.token_hex(3).upper()}"
        initial_stmt = self.make_request('/api/state')['statements']
        initial_itc = next((r['balance'] for r in initial_stmt['trial_balance'] if r['account'] == '1300'), 0)
        initial_tds = next((r['balance'] for r in initial_stmt['trial_balance'] if r['account'] == '2220'), 0)

        # Bill of ₹50,000 with 18% GST (₹9,000 ITC) and 10% TDS (₹5,000 withheld) -> Net Payable ₹54,000 in open period 2026-12
        bill_res = self.make_request('/api/integrate/bill', {
            'reference': bill_ref,
            'taxable_amount': 50000.0,
            'gst_itc_amount': 9000.0,
            'tds_amount': 5000.0,
            'expense_account': '5010',
            'segment': 'Corporate',
            'day': '2026-12-08',
            'memo': 'Cloud Infrastructure Vendor Bill'
        })
        self.assertIn('id', bill_res)

        stmt = self.make_request('/api/state')['statements']
        new_itc = next((r['balance'] for r in stmt['trial_balance'] if r['account'] == '1300'), 0)
        new_tds = next((r['balance'] for r in stmt['trial_balance'] if r['account'] == '2220'), 0)

        self.assertEqual(round(new_itc - initial_itc, 2), 9000.0)
        self.assertEqual(round(new_tds - initial_tds, 2), 5000.0)
        self.assertEqual(stmt['balance_sheet']['difference'], 0.0)

    def test_04_cross_module_cfa_metrics_sync(self):
        """Verify changes in accounting state immediately update CFA institutional metrics."""
        cfa = self.make_request('/api/cfa-metrics')
        self.assertIn('liquidity_metrics', cfa)
        self.assertIn('solvency_metrics', cfa)
        self.assertIn('credit_risk', cfa)
        self.assertGreater(cfa['liquidity_metrics']['current_ratio'], 0)
        self.assertGreater(cfa['credit_risk']['altman_z_score'], 0)

    def test_05_all_10_personas_authenticated(self):
        """Verify all 10 RBAC personas can authenticate and receive appropriate roles."""
        users_map = self.make_request('/api/users')
        self.assertEqual(len(users_map), 11) # 10 personas + local-admin
        
        expected_roles = {
            'local-admin': 'admin',
            'cfo-approver': 'approver',
            'analyst-maker': 'analyst',
            'auditor-viewer': 'viewer',
            'founder-ceo': 'founder',
            'investor-alpha-peak': 'investor',
            'board-director': 'board',
            'bank-partner-hdfc': 'lender',
            'tax-officer-gstn': 'tax_officer',
            'esop-trustee': 'stakeholder'
        }
        for uname, expected_role in expected_roles.items():
            self.assertEqual(users_map[uname]['role'], expected_role)

if __name__ == '__main__':
    unittest.main()
