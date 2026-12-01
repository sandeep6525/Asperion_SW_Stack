import unittest
import json
import uuid
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:8080"

def get_auth_token(user_id="DEMO-ADMIN"):
    req = urllib.request.Request(
        f"{BASE_URL}/api/auth/demo-login",
        data=json.dumps({"user_id": user_id}).encode(),
        headers={"Content-Type": "application/json"}
    )
    with urllib.request.urlopen(req) as res:
        data = json.loads(res.read().decode())
        return data["token"]

def make_request(path, token, method="GET", data=None):
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json"
    }
    encoded_data = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(f"{BASE_URL}{path}", data=encoded_data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as res:
            return res.status, json.loads(res.read().decode())
    except urllib.error.HTTPError as e:
        try:
            body = json.loads(e.read().decode())
        except Exception:
            body = {"error": "HTTPError"}
        return e.code, body

class TestTreasuryCapitalModules(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.admin_token = get_auth_token("DEMO-ADMIN")
        cls.cfo_token = get_auth_token("DEMO-CFO")
        cls.analyst_token = get_auth_token("DEMO-ANALYST")
        cls.auditor_token = get_auth_token("DEMO-AUDITOR")
        cls.investor_token = get_auth_token("DEMO-INVESTOR")

    # 1. Bank Account CRUD and Retrieval
    def test_bank_account_crud(self):
        unique_name = f"Test Axis Treasury A/c {uuid.uuid4().hex[:4]}"
        body = {
            'title': unique_name,
            'owner': 'CFO',
            'bank_name': 'Axis Bank',
            'account_holder': 'Asperion Digital Technologies Pvt Ltd',
            'account_number': '9180200881920',
            'ifsc': 'UTIB0000123',
            'account_type': 'Current Account',
            'branch': 'Fort Mumbai Branch',
            'currency': 'INR',
            'opening_balance': 250000.0,
            'gl_account': '1000',
            'status': 'active',
            'is_restricted': False
        }
        status, res = make_request('/api/records/bank_account', self.cfo_token, method='POST', data=body)
        self.assertIn(status, [200, 201])
        record_id = res['id']

        # Verify in state
        status, state = make_request('/api/state', self.cfo_token)
        self.assertEqual(status, 200)
        found = any(r['id'] == record_id for r in state['records'])
        self.assertTrue(found)

    # 2. Inter-Bank Transfer and Balance Integrity
    def test_inter_bank_transfer_accounting(self):
        transfer_body = {
            'amount': 25000.0,
            'from_account': '1000',
            'to_account': '1003',
            'day': '2026-12-20',
            'memo': 'Unit test tax reserve sweep',
            'reference': f"TRF-{uuid.uuid4().hex[:6].upper()}"
        }
        status, res = make_request('/api/integrate/bank-transfer', self.cfo_token, method='POST', data=transfer_body)
        self.assertEqual(status, 200)
        self.assertIn('id', res)

        # Check GL balance invariant
        status, state = make_request('/api/state', self.cfo_token)
        diff = state['statements']['balance_sheet']['difference']
        self.assertEqual(diff, 0)

    # 3. Bank Reconciliation Engine (BRS)
    def test_bank_reconciliation_calculation_engine(self):
        engine_body = {
            'gl_cash_balance': 3000000.0,
            'bank_statement_balance': 3050000.0,
            'unpresented_cheques_or_payouts': 50000.0,
            'uncleared_deposits': 0.0,
            'unbooked_bank_charges': 0.0,
            'unbooked_bank_interest': 0.0
        }
        status, res = make_request('/api/calculate/bank-reconciliation', self.cfo_token, method='POST', data=engine_body)
        self.assertEqual(status, 200)
        self.assertTrue(res['is_reconciled'])
        self.assertEqual(res['variance'], 0.0)

    # 4. Gateway Settlement Engine and Sub-ledger Auto-Post
    def test_gateway_settlement_and_accounting_posting(self):
        # 1. Calculation Engine
        calc_body = {
            'gross_collections': 100000.0,
            'gateway_fee_rate': 0.02,
            'gst_on_fee': 0.18,
            'refunds_disputes': 1000.0
        }
        status, res = make_request('/api/calculate/gateway-settlement', self.cfo_token, method='POST', data=calc_body)
        self.assertEqual(status, 200)
        self.assertEqual(res['processing_fee'], 2000.0)
        self.assertEqual(res['gst_on_processing_fee'], 360.0)
        self.assertEqual(res['net_bank_settlement'], 96640.0)

        # 2. General Ledger Sub-ledger Posting
        post_body = {
            'gross_collections': 100000.0,
            'processing_fee': 2000.0,
            'gst_on_processing_fee': 360.0,
            'net_bank_settlement': 97640.0,
            'day': '2026-12-20',
            'memo': 'Unit test gateway settlement batch',
            'reference': f"GW-{uuid.uuid4().hex[:6].upper()}"
        }
        status, p_res = make_request('/api/integrate/gateway-settlement', self.cfo_token, method='POST', data=post_body)
        self.assertEqual(status, 200)
        self.assertIn('id', p_res)

        # Invariant check
        status, state = make_request('/api/state', self.cfo_token)
        self.assertEqual(state['statements']['balance_sheet']['difference'], 0)

    # 5. Cap Table Dilution Simulator Engine
    def test_dilution_simulator_engine(self):
        dilution_input = {
            'pre_money_valuation': 40000000.0,
            'investment_amount': 10000000.0,
            'existing_shares': 100000,
            'founder_shares': 80000,
            'existing_investor_shares': 12000,
            'esop_shares': 8000,
            'new_esop_expansion_pct': 0.0
        }
        status, res = make_request('/api/calculate/dilution-simulator', self.cfo_token, method='POST', data=dilution_input)
        self.assertEqual(status, 200)
        self.assertEqual(res['post_money_valuation'], 50000000.0)
        self.assertEqual(res['new_investor_ownership_pct'], 20.0)
        self.assertEqual(res['founder_post_ownership_pct'], 64.0)

    # 6. Exit Liquidation Waterfall Engine
    def test_liquidation_waterfall_engine(self):
        waterfall_input = {
            'exit_valuation': 80000000.0,
            'investor_preferred_investment': 1800000.0,
            'liquidation_preference_multiplier': 1.0,
            'founder_shares': 80000,
            'investor_shares': 12000,
            'esop_shares': 8000
        }
        status, res = make_request('/api/calculate/cap-table-waterfall', self.cfo_token, method='POST', data=waterfall_input)
        self.assertEqual(status, 200)
        self.assertGreater(res['founder_proceeds'], 0)
        self.assertGreater(res['investor_proceeds'], 0)
        self.assertEqual(res['founder_proceeds'] + res['investor_proceeds'] + res['esop_proceeds'], 80000000.0)

    # 7. Investor CRUD & Stakeholder Update Broadcast
    def test_investor_crud_and_update(self):
        inv_name = f"Nexus Alpha Fund {uuid.uuid4().hex[:4]}"
        inv_body = {
            'title': f"{inv_name} (Series Seed CCPS)",
            'owner': 'Venture Capital',
            'stakeholder_name': inv_name,
            'organization': 'Nexus Ventures',
            'contact_person': 'Managing General Partner',
            'email': 'partner@nexus.internal',
            'instrument': 'Series Seed CCPS',
            'shares_count': 5000,
            'equity_pct': 4.76,
            'committed_capital': 1250000.0,
            'voting_rights_pct': 4.76,
            'board_seat': True,
            'liquidation_preference': '1x Non-Participating Preference'
        }
        status, res = make_request('/api/records/investor', self.cfo_token, method='POST', data=inv_body)
        self.assertIn(status, [200, 201])
        inv_id = res['id']

        # Publish quarterly update
        upd_body = {
            'title': 'Q4 Strategic Memo Test',
            'owner': 'CFO',
            'period': 'Q4 FY26',
            'quarter': 'Q4 FY26',
            'burn_rate': '₹ 3.5 L / mo',
            'runway_months': 12,
            'growth_mom': '25%',
            'notes': 'Unit test stakeholder disclosure verification',
            'published_at': '2026-12-20',
            'distribution': 'All Stakeholders'
        }
        status, u_res = make_request('/api/records/investor_update', self.cfo_token, method='POST', data=upd_body)
        self.assertIn(status, [200, 201])

    # 8. RBAC Gating on Treasury & Capital Endpoints
    def test_rbac_security_gating(self):
        # 1. Auditor trying to post a bank transfer -> 403 Forbidden
        status, _ = make_request('/api/integrate/bank-transfer', self.auditor_token, method='POST', data={'amount': 1000})
        self.assertEqual(status, 403)

        # 2. Analyst trying to post gateway settlement -> 403 Forbidden
        status, _ = make_request('/api/integrate/gateway-settlement', self.analyst_token, method='POST', data={'gross_collections': 5000})
        self.assertEqual(status, 403)

        # 3. Investor trying to create an operational invoice -> 403 Forbidden
        status, _ = make_request('/api/records/invoice', self.investor_token, method='POST', data={'title': 'Illegal Invoice', 'owner': 'Investor'})
        self.assertEqual(status, 403)

        # 4. Investor CAN create or broadcast stakeholder memo -> Allowed
        status, res = make_request('/api/records/investor_update', self.investor_token, method='POST', data={
            'title': 'Investor Feedback Memo',
            'owner': 'Investor'
        })
        self.assertIn(status, [200, 201])

if __name__ == '__main__':
    unittest.main()
