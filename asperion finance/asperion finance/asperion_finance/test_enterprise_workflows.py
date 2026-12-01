import unittest
import json
import uuid
import urllib.request
import urllib.error

BASE_URL = "http://127.0.0.1:8080"

def get_auth_token(user_id):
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

class EnterpriseFinancialWorkflowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.admin_token = get_auth_token("DEMO-ADMIN")
        cls.cfo_token = get_auth_token("DEMO-CFO")
        cls.analyst_token = get_auth_token("DEMO-ANALYST")
        cls.auditor_token = get_auth_token("DEMO-AUDITOR")

    def test_01_verify_double_entry_invariant(self):
        status, state = make_request("/api/state", self.admin_token)
        self.assertEqual(status, 200)
        tb = state["statements"]["trial_balance"]
        total_debits = sum(row.get("debit", 0) for row in tb)
        total_credits = sum(row.get("credit", 0) for row in tb)
        self.assertAlmostEqual(total_debits, total_credits, places=2, msg=f"Trial balance unbalanced: Dr {total_debits} != Cr {total_credits}")

    def test_02_integrated_invoice_and_balance_check(self):
        # Post customer B2B invoice
        ref = f"INV-TEST-{uuid.uuid4().hex[:6].upper()}"
        payload = {
            "reference": ref,
            "day": "2026-12-15",
            "segment": "YuktiPrep",
            "taxable_amount": 100000,
            "gst_amount": 18000,
            "memo": "Enterprise AI testing package"
        }
        status, res = make_request("/api/integrate/invoice", self.admin_token, method="POST", data=payload)
        self.assertEqual(status, 200, f"Invoice posting failed: {res}")
        self.assertIn("id", res)

        # Verify state balance immediately reflects invoice
        status, state = make_request("/api/state", self.admin_token)
        tb = state["statements"]["trial_balance"]
        total_dr = sum(r.get("debit", 0) for r in tb)
        total_cr = sum(r.get("credit", 0) for r in tb)
        self.assertAlmostEqual(total_dr, total_cr, places=2)

    def test_03_integrated_gateway_settlement(self):
        ref = f"GW-SETTLE-{uuid.uuid4().hex[:6].upper()}"
        payload = {
            "reference": ref,
            "day": "2026-12-16",
            "segment": "YuktiPrep",
            "gross_collections": 50000,
            "processing_fee": 1000,
            "gst_on_processing_fee": 180,
            "net_bank_settlement": 48820,
            "memo": "Razorpay T+1 settlement batch"
        }
        status, res = make_request("/api/integrate/gateway-settlement", self.cfo_token, method="POST", data=payload)
        self.assertEqual(status, 200, f"Gateway settlement failed: {res}")

    def test_04_statutory_gst_settlement_with_itc_offset(self):
        ref = f"GST-CHALLAN-{uuid.uuid4().hex[:6].upper()}"
        payload = {
            "reference": ref,
            "day": "2026-12-20",
            "gross_output_gst": 18000,
            "itc_utilized": 5000,
            "net_cash_gst_payable": 13000,
            "memo": "GSTR-3B Dec 2026 statutory discharge"
        }
        status, res = make_request("/api/integrate/gst-payment", self.admin_token, method="POST", data=payload)
        self.assertEqual(status, 200, f"GST settlement failed: {res}")

    def test_05_maker_checker_segregation_and_statutory_guardrails(self):
        # 1. Analyst attempts restricted period lock (must fail 403)
        status, res = make_request("/api/close", self.analyst_token, method="POST", data={"period": "2026-12"})
        self.assertEqual(status, 403, "Analyst should not be permitted to close periods")

        # 2. Test format validation sandbox
        status, res = make_request("/api/guardrails/validate", self.admin_token, method="POST", data={
            "pan": "ABCDE1234F",
            "gstin": "29ABCDE1234F1Z5",
            "ifsc": "HDFC0000001"
        })
        self.assertEqual(status, 200)
        self.assertTrue(res.get("pan", {}).get("valid"))
        self.assertTrue(res.get("gstin", {}).get("valid"))
        self.assertTrue(res.get("ifsc", {}).get("valid"))

    def test_06_cfo_models_execution(self):
        for model in ["cfo-three-statement", "cfo-treasury", "cfo-workforce", "cfo-cohorts", "cfo-fundraise", "cfo-covenants", "cfo-allocation", "cfo-board"]:
            # Load sample from server state
            status, state = make_request("/api/state", self.cfo_token)
            sample_input = state["cfo_examples"].get(model, {})
            status, res = make_request(f"/api/calculate/{model}", self.cfo_token, method="POST", data=sample_input)
            self.assertEqual(status, 200, f"CFO Model {model} calculation failed")

if __name__ == "__main__":
    unittest.main()
