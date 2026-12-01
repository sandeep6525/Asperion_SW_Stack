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

class RBACTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.admin_token = get_auth_token("DEMO-ADMIN")
        cls.cfo_token = get_auth_token("DEMO-CFO")
        cls.analyst_token = get_auth_token("DEMO-ANALYST")
        cls.auditor_token = get_auth_token("DEMO-AUDITOR")
        cls.founder_token = get_auth_token("DEMO-FOUNDER")
        cls.investor_token = get_auth_token("DEMO-INVESTOR")
        cls.bank_token = get_auth_token("DEMO-BANK")
        cls.tax_token = get_auth_token("DEMO-TAX")

    def test_01_admin_full_access(self):
        # Admin can close periods
        status, res = make_request("/api/close", self.admin_token, method="POST", data={"period": "2026-08"})
        self.assertIn(status, [200, 400]) # 200 or 400 if already exists

        # Admin can post journals in an open period (e.g. 2026-12)
        j_data = {
            "reference": f"TEST-ADM-{uuid.uuid4().hex[:6].upper()}",
            "day": "2026-12-01",
            "entity": "Asperion",
            "segment": "Corporate",
            "memo": "Admin Test Posting",
            "lines": [
                {"account": "1000", "debit": 100, "credit": 0},
                {"account": "3000", "debit": 0, "credit": 100}
            ]
        }
        status, res = make_request("/api/journals", self.admin_token, method="POST", data=j_data)
        self.assertEqual(status, 200)

    def test_02_cfo_approver_permissions_and_restrictions(self):
        # CFO can approve records & post journals in open period
        j_data = {
            "reference": f"TEST-CFO-{uuid.uuid4().hex[:6].upper()}",
            "day": "2026-12-02",
            "entity": "Asperion",
            "segment": "Corporate",
            "memo": "CFO Test Posting",
            "lines": [
                {"account": "1000", "debit": 50, "credit": 0},
                {"account": "3000", "debit": 0, "credit": 50}
            ]
        }
        status, res = make_request("/api/journals", self.cfo_token, method="POST", data=j_data)
        self.assertEqual(status, 200)

        # CFO CANNOT close period (Admin required)
        status, res = make_request("/api/close", self.cfo_token, method="POST", data={"period": "2026-09"})
        self.assertEqual(status, 403)

    def test_03_analyst_maker_permissions_and_restrictions(self):
        # Analyst CAN create a draft record
        rec_data = {
            "title": "Analyst Invoice Draft",
            "owner": "analyst-maker",
            "amount": 25000,
            "vendor": "AWS Cloud"
        }
        status, res = make_request("/api/records/bill", self.analyst_token, method="POST", data=rec_data)
        self.assertEqual(status, 200)
        rec_id = res["id"]

        # Analyst CANNOT independently post journals
        j_data = {
            "reference": "TEST-ANA-001",
            "day": "2026-11-12",
            "entity": "Asperion",
            "segment": "Corporate",
            "memo": "Analyst Unauthorized Post",
            "lines": [
                {"account": "1000", "debit": 10, "credit": 0},
                {"account": "3000", "debit": 0, "credit": 10}
            ]
        }
        status, res = make_request("/api/journals", self.analyst_token, method="POST", data=j_data)
        self.assertEqual(status, 403)

        # Analyst CANNOT approve own record (Maker-Checker violation)
        # First submit
        make_request(f"/api/transition/{rec_id}", self.analyst_token, method="POST", data={"status": "submitted", "version": 1})
        # Attempt self-approval
        status, res = make_request(f"/api/transition/{rec_id}", self.analyst_token, method="POST", data={"status": "approved", "version": 2})
        self.assertIn(status, [400, 403]) # Rejected by maker-checker or role check

    def test_04_auditor_strict_read_only(self):
        # Auditor can read state & reports
        status, res = make_request("/api/state", self.auditor_token)
        self.assertEqual(status, 200)

        status, res = make_request("/api/audit/verify", self.auditor_token)
        self.assertEqual(status, 200)

        # Auditor CANNOT post journals
        status, res = make_request("/api/journals", self.auditor_token, method="POST", data={})
        self.assertEqual(status, 403)

        # Auditor CANNOT create records
        status, res = make_request("/api/records/bill", self.auditor_token, method="POST", data={"title": "Auditor Record", "owner": "auditor"})
        self.assertEqual(status, 403)

    def test_05_investor_and_stakeholder_restrictions(self):
        # Investor can read state
        status, res = make_request("/api/state", self.investor_token)
        self.assertEqual(status, 200)

        # Investor CANNOT create operational bills/invoices
        status, res = make_request("/api/records/bill", self.investor_token, method="POST", data={"title": "Inv Bill", "owner": "investor"})
        self.assertEqual(status, 403)

        # Bank partner CANNOT post journals or update assumptions
        status, res = make_request("/api/journals", self.bank_token, method="POST", data={})
        self.assertEqual(status, 403)

        status, res = make_request("/api/assumptions", self.bank_token, method="POST", data={})
        self.assertEqual(status, 403)

if __name__ == "__main__":
    unittest.main()
