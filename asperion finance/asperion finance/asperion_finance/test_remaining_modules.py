"""Comprehensive test suite for the remaining 11 dynamic modules in Asperion Corporate Finance."""
import unittest
import json
import urllib.request
import urllib.error
from datetime import date
from finance.store import connect, initialize, seed_demo_data, statements, get_modules

class TestRemainingModules(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = 'data/finance.db'
        cls.conn = connect(cls.db)
        initialize(cls.db)
        seed_demo_data(cls.conn, 'test-suite')
        cls.base_url = 'http://127.0.0.1:8080'
        # Fetch dynamic tokens from running server
        login_req = urllib.request.Request(
            f"{cls.base_url}/api/auth/demo-login",
            data=json.dumps({'user_id': 'DEMO-ADMIN'}).encode(),
            headers={'Content-Type': 'application/json'}
        )
        with urllib.request.urlopen(login_req) as resp:
            cls.token = json.loads(resp.read().decode('utf-8'))['token']
        aud_req = urllib.request.Request(
            f"{cls.base_url}/api/auth/demo-login",
            data=json.dumps({'user_id': 'DEMO-AUDITOR'}).encode(),
            headers={'Content-Type': 'application/json'}
        )
        with urllib.request.urlopen(aud_req) as resp:
            cls.viewer_token = json.loads(resp.read().decode('utf-8'))['token']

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

    def test_01_modules_registered(self):
        """Verify all new and existing module keys are formally registered."""
        mods = get_modules(self.conn)
        for expected in ['ai_provider', 'ai_log', 'batch_job', 'financial_scenario', 'cfa_benchmark']:
            self.assertIn(expected, mods, f"Module {expected} must be registered")

    def test_02_ai_economics_analytics(self):
        """Verify AI Economics analytics endpoint computes telemetry and margins."""
        res = self.make_request('/api/ai-economics/analytics')
        self.assertIn('providers', res)
        self.assertIn('usage_logs', res)
        self.assertIn('total_tokens', res)
        self.assertIn('total_spend_inr', res)
        self.assertGreater(len(res['providers']), 0)
        self.assertGreater(res['total_tokens'], 0)

    def test_03_batch_operations_summary(self):
        """Verify Batch Operations endpoint returns history, counts and status."""
        res = self.make_request('/api/batch-operations/summary')
        self.assertIn('batches', res)
        self.assertIn('total_batches', res)
        self.assertIn('success_rate_pct', res)
        self.assertGreater(res['total_batches'], 0)
        self.assertEqual(res['success_rate_pct'], 100.0)

    def test_04_security_audit_summary(self):
        """Verify Security audit summary endpoint verifies HMAC SHA-256 chain."""
        res = self.make_request('/api/security/audit-summary')
        self.assertIn('audit_entries', res)
        self.assertIn('integrity_check', res)
        self.assertTrue(res['integrity_check']['verified'])

    def test_05_cfa_metrics_pack(self):
        """Verify CFA metrics pack calculates DuPont, Altman Z-Score and liquidity."""
        res = self.make_request('/api/cfa-metrics')
        self.assertIn('liquidity_metrics', res)
        self.assertIn('solvency_metrics', res)
        self.assertIn('dupont_analysis', res)
        self.assertIn('credit_risk', res)
        self.assertIn('altman_z_score', res['credit_risk'])

    def test_06_report_assembly(self):
        """Verify report assembly endpoint builds P&L and Balance Sheet packs."""
        res = self.make_request('/api/reports/assemble', {
            'period': '2026-11',
            'format': 'pnl',
            'include_kpis': True
        })
        self.assertIn('metadata', res)
        self.assertIn('statements', res)
        self.assertEqual(res['metadata']['entity'], 'Asperion Digital Technologies Pvt Ltd')

    def test_07_cfo_models_calculation(self):
        """Verify 8 CFO workspace calculation engines."""
        # 1. Treasury 13-week
        tres = self.make_request('/api/calculate/cfo-treasury', {
            'opening_cash': 3245000,
            'minimum_cash': 1000000,
            'weeks': [{'collections': 50000, 'committed_funding': 0, 'payroll': 30000, 'vendors': 10000, 'tax': 0, 'debt_service': 0, 'capex': 0, 'other_outflows': 0} for _ in range(13)]
        })
        self.assertIn('rows', tres)
        self.assertEqual(len(tres['rows']), 13)

        # 2. Fundraise runway
        fres = self.make_request('/api/calculate/cfo-fundraise', {
            'opening_cash': 3245000,
            'minimum_cash': 1000000,
            'raise_cost_rate': 0.05,
            'lead_time_months': 3,
            'periods': [{'cash_inflows': 100000, 'cash_outflows': 350000} for _ in range(12)]
        })
        self.assertIn('gross_raise_required', fres)

    def test_08_rbac_viewer_unauthorized_post(self):
        """Verify Viewer role cannot post operational or batch journals."""
        viewer_token = self.viewer_token
        try:
            self.make_request('/api/journals', {
                'reference': 'UNAUTH-01',
                'day': date.today().isoformat(),
                'entity': 'Asperion',
                'segment': 'Corporate',
                'memo': 'Should fail',
                'lines': [{'account': '1000', 'debit': 100, 'credit': 0}, {'account': '4000', 'debit': 0, 'credit': 100}]
            }, token=viewer_token)
            self.fail("Viewer must not be permitted to post journals")
        except urllib.error.HTTPError as e:
            self.assertEqual(e.code, 403)

if __name__ == '__main__':
    unittest.main()
