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
            body = {}
        return e.code, body

class CoreAccountingTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.token = get_auth_token("DEMO-ADMIN")
        cls.analyst_token = get_auth_token("DEMO-ANALYST")
        cls.auditor_token = get_auth_token("DEMO-AUDITOR")

    def test_01_three_statements_reconciliation(self):
        status, res = make_request("/api/state", self.token)
        self.assertEqual(status, 200)
        statements = res.get("statements", {})
        pnl = statements.get("pnl", {})
        bs = statements.get("balance_sheet", {})
        cf = statements.get("cash_flow", {})
        
        self.assertIn("revenue", pnl)
        self.assertIn("expenses", pnl)
        self.assertIn("profit", pnl)
        self.assertAlmostEqual(pnl["revenue"] - pnl["expenses"], pnl["profit"], places=2)
        
        # Verify double-entry balance sheet integrity
        self.assertAlmostEqual(bs["difference"], 0.0, places=2)
        self.assertIn("operating_cashflow", cf)
        self.assertIn("net_cash", cf)

    def test_02_enterprise_verticals_and_departments(self):
        # 1. Fetch segments
        status, segs = make_request("/api/segments", self.token)
        self.assertEqual(status, 200)
        seg_names = [s["name"] for s in segs]
        self.assertIn("YuktiPrep", seg_names)
        
        # 2. Create new vertical with unique name
        new_v_name = f"Test-Vert-{uuid.uuid4().hex[:6]}"
        status, c_res = make_request("/api/segments", self.token, method="POST", data={"name": new_v_name, "description": "Core test vertical"})
        self.assertEqual(status, 200)
        
        # 3. Archive toggle
        status, a_res = make_request("/api/segments/archive", self.token, method="POST", data={"name": new_v_name, "archived": True})
        self.assertEqual(status, 200)

    def test_03_chart_of_accounts_and_post_journal(self):
        # 1. Verify COA
        status, accts = make_request("/api/accounts", self.token)
        self.assertEqual(status, 200)
        acct_codes = [a["code"] for a in accts]
        self.assertIn("1000", acct_codes)
        self.assertIn("4000", acct_codes)
        
        # 2. Post balanced journal with unique reference
        j_ref = f"JRN-CORE-{uuid.uuid4().hex[:6]}"
        j_data = {
            "reference": j_ref,
            "day": "2026-12-20",
            "entity": "Asperion",
            "segment": "YuktiPrep",
            "memo": "Core accounting test posting",
            "lines": [
                {"account": "1000", "debit": 15000, "credit": 0},
                {"account": "4000", "debit": 0, "credit": 15000}
            ]
        }
        status, p_res = make_request("/api/journals", self.token, method="POST", data=j_data)
        self.assertEqual(status, 200)
        self.assertIn("id", p_res)
        
        # 3. Controlled reversal
        rev_data = {
            "reference": f"REV-{j_ref}",
            "day": "2026-12-20",
            "entity": "Asperion",
            "segment": "YuktiPrep",
            "memo": f"Reversal of {p_res['id']}",
            "reversal_of": p_res["id"],
            "lines": [
                {"account": "1000", "debit": 0, "credit": 15000},
                {"account": "4000", "debit": 15000, "credit": 0}
            ]
        }
        status, r_res = make_request("/api/journals", self.token, method="POST", data=rev_data)
        self.assertEqual(status, 200)

    def test_04_all_finance_registers_metadata(self):
        status, mods = make_request("/api/modules", self.token)
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(mods), 27)
        
        # Test record lifecycle in invoice register
        status, rec_res = make_request("/api/records/invoice", self.token, method="POST", data={
            "title": "Test AR Invoice Record",
            "owner": "Test Lead",
            "amount": 25000
        })
        self.assertEqual(status, 200)
        rec_id = rec_res["id"]
        
        # Transition
        status, trans_res = make_request(f"/api/transition/{rec_id}", self.token, method="POST", data={"version": 1, "status": "submitted"})
        self.assertEqual(status, 200)

    def test_05_ar_ap_invoice_and_bill_integrations(self):
        # 1. Invoice auto-post (Debits 1100, Credits 4000 & 2210)
        inv_payload = {
            "taxable_amount": 20000,
            "gst_amount": 3600,
            "segment": "YuktiPrep",
            "day": "2026-12-20",
            "memo": "Automated Core AR Invoice"
        }
        status, inv_res = make_request("/api/integrate/invoice", self.token, method="POST", data=inv_payload)
        self.assertEqual(status, 200)
        self.assertIn("id", inv_res)

        # 2. Bill auto-post (Debits 5000, Credits 2000)
        bill_payload = {
            "amount": 10000,
            "expense_account": "5000",
            "segment": "YuktiPrep",
            "day": "2026-12-20",
            "memo": "Automated Core AP Bill"
        }
        status, bill_res = make_request("/api/integrate/bill", self.token, method="POST", data=bill_payload)
        self.assertEqual(status, 200)
        self.assertIn("id", bill_res)

        # 3. Invoice collection settlement (Debits 1000, Credits 1100)
        coll_payload = {
            "amount": 10000,
            "day": "2026-12-20",
            "memo": "Customer collection settlement"
        }
        status, coll_res = make_request("/api/integrate/invoice-collection", self.token, method="POST", data=coll_payload)
        self.assertEqual(status, 200)

        # 4. Bill payment disbursement (Debits 2000, Credits 1000)
        disb_payload = {
            "amount": 5000,
            "day": "2026-12-20",
            "memo": "Vendor bill settlement"
        }
        status, disb_res = make_request("/api/integrate/bill-payment", self.token, method="POST", data=disb_payload)
        self.assertEqual(status, 200)

    def test_06_rbac_core_accounting_protections(self):
        # Auditor cannot post journal
        status, res = make_request("/api/journals", self.auditor_token, method="POST", data={
            "reference": "JRN-HACK", "day": "2026-12-20", "entity": "Asperion", "segment": "YuktiPrep",
            "memo": "Should fail", "lines": [{"account": "1000", "debit": 100, "credit": 0}, {"account": "4000", "debit": 0, "credit": 100}]
        })
        self.assertEqual(status, 403)

        # Analyst cannot post directly to ledger
        status, res = make_request("/api/journals", self.analyst_token, method="POST", data={
            "reference": "JRN-HACK2", "day": "2026-12-20", "entity": "Asperion", "segment": "YuktiPrep",
            "memo": "Should fail", "lines": [{"account": "1000", "debit": 100, "credit": 0}, {"account": "4000", "debit": 0, "credit": 100}]
        })
        self.assertEqual(status, 403)

if __name__ == "__main__":
    unittest.main()
