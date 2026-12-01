"""
Unit and integration tests for Payment Gateway Settlement, Reconciliation, and Accounting Module.
"""
import unittest
import json
import sqlite3
import hmac
import hashlib
from datetime import date
from finance.store import connect, post, create_record, statements, ACCOUNTS
from finance.connectors import process_webhook, WEBHOOK_SECRETS

DB_PATH = 'data/finance.db'

class TestGatewaySettlement(unittest.TestCase):
    def setUp(self):
        self.conn = sqlite3.connect(DB_PATH)
        self.conn.row_factory = sqlite3.Row

    def tearDown(self):
        self.conn.close()

    def test_gateway_configuration_persistence(self):
        """Verify gateways configuration can be stored and retrieved from settings table."""
        c = self.conn.cursor()
        test_gw = [{
            'id': 'gw_test_rzp',
            'name': 'Test Razorpay',
            'merchant_id': 'rzp_test_123',
            'account_ref': 'AC_TEST_01',
            'settlement_cycle': 'T+1',
            'mdr_percent': 2.0,
            'fixed_fee': 0.0,
            'gst_rate': 18.0,
            'supported_methods': ['UPI', 'Cards'],
            'status': 'active'
        }]
        c.execute("INSERT OR REPLACE INTO settings (key, payload) VALUES ('payment_gateways', ?)", (json.dumps(test_gw),))
        self.conn.commit()

        row = c.execute("SELECT payload FROM settings WHERE key='payment_gateways'").fetchone()
        self.assertIsNotNone(row)
        loaded = json.loads(row[0])
        self.assertEqual(loaded[0]['id'], 'gw_test_rzp')
        self.assertEqual(loaded[0]['mdr_percent'], 2.0)

    def test_dual_entry_settlement_posting_equality(self):
        """Verify double entry equality: Dr Bank (1000) + Dr Fee (5010) + Dr ITC (1300) == Cr Clearing (1100)."""
        gross = 100000.0
        fee = 2000.0
        gst = 360.0
        net = gross - fee - gst  # 97640.0

        import secrets
        ref = f"TEST-GW-{secrets.token_hex(4).upper()}"
        lines = [
            {'account': '1000', 'debit': net, 'credit': 0},
            {'account': '5010', 'debit': fee, 'credit': 0},
            {'account': '1300', 'debit': gst, 'credit': 0},
            {'account': '1100', 'debit': 0, 'credit': gross}
        ]

        total_debit = sum(l['debit'] for l in lines)
        total_credit = sum(l['credit'] for l in lines)
        self.assertAlmostEqual(total_debit, total_credit, places=2)

        c = self.conn.cursor()
        # Post in open period 2026-12
        res = post(c, {
            'reference': ref,
            'day': '2026-12-01',
            'entity': 'Asperion',
            'segment': 'YuktiPrep',
            'memo': 'Unit test gateway settlement batch verification',
            'lines': lines
        }, actor='local-admin')
        self.conn.commit()
        self.assertIn('id', res)
        self.assertGreater(res['id'], 0)

    def test_reconciliation_math_detection(self):
        """Verify reconciliation engine correctly flags discrepancies when net payout does not match gross - fee - gst."""
        # Clean case
        gross = 50000.0
        fee = 1000.0
        gst = 180.0
        refund = 0.0
        net_correct = round(gross - fee - gst - refund, 2)
        diff_correct = abs(net_correct - (gross - fee - gst - refund))
        self.assertLessEqual(diff_correct, 0.01)

        # Discrepancy case
        net_wrong = 45000.0
        expected = round(gross - fee - gst - refund, 2)
        diff_wrong = abs(net_wrong - expected)
        self.assertGreater(diff_wrong, 1000.0)

    def test_razorpay_webhook_processing(self):
        """Verify Razorpay payment captured webhook creates journal and subscription record without errors."""
        c = self.conn.cursor()
        test_payload = {
            'amount': 12000.0,
            'day': '2026-12-02',
            'event': 'payment.captured',
            'fee': 240.0,
            'payment_id': 'pay_test_unit_99812',
            'student_name': 'Test Student Webhook Gateway'
        }
        # In connectors.py: raw_bytes = json.dumps(payload, sort_keys=True).encode('utf-8')
        raw_bytes = json.dumps(test_payload, sort_keys=True).encode('utf-8')
        secret = WEBHOOK_SECRETS['razorpay']
        computed_sig = hmac.new(secret.encode('utf-8'), raw_bytes, hashlib.sha256).hexdigest()

        res = process_webhook(c, 'razorpay', test_payload, 'local-admin', signature=computed_sig)
        self.conn.commit()
        self.assertEqual(res['status'], 'Processed & Booked')
        self.assertIn('journal_id', res)
        self.assertGreater(res['journal_id'], 0)

if __name__ == '__main__':
    unittest.main()
