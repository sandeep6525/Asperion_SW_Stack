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

class FirstFourModulesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.admin_token = get_auth_token("DEMO-ADMIN")
        cls.cfo_token = get_auth_token("DEMO-CFO")
        cls.analyst_token = get_auth_token("DEMO-ANALYST")
        cls.auditor_token = get_auth_token("DEMO-AUDITOR")
        cls.founder_token = get_auth_token("DEMO-FOUNDER")

    def test_01_module_1_overview_kpis_and_state(self):
        status, state = make_request("/api/state", self.admin_token)
        self.assertEqual(status, 200)
        self.assertIn("statements", state)
        self.assertIn("trial_balance", state["statements"])
        tb = state["statements"]["trial_balance"]
        self.assertTrue(len(tb) > 0)

        # Invariant check
        diff = state["statements"]["balance_sheet"].get("difference", 0.0)
        self.assertAlmostEqual(abs(diff), 0.0, places=2, msg="Balance sheet integrity must hold ₹0.00 difference")

    def test_02_module_2_business_tech_segments_crud(self):
        # 1. Fetch segments
        status, segs = make_request("/api/segments", self.admin_token)
        self.assertEqual(status, 200)
        self.assertTrue(len(segs) >= 5)

        # 2. Add new segment
        new_name = f"Test-Vertical-{uuid.uuid4().hex[:5]}"
        status, res = make_request("/api/segments", self.admin_token, method="POST", data={
            "name": new_name,
            "description": "Integration testing division"
        })
        self.assertEqual(status, 200)
        self.assertEqual(res["name"], new_name)

        # 3. Update segment
        status, res_up = make_request("/api/segments/update", self.cfo_token, method="POST", data={
            "name": new_name,
            "description": "Updated description for integration testing"
        })
        self.assertEqual(status, 200)
        self.assertEqual(res_up["description"], "Updated description for integration testing")

        # 4. Archive segment
        status, res_arch = make_request("/api/segments/archive", self.admin_token, method="POST", data={
            "name": new_name,
            "archived": True
        })
        self.assertEqual(status, 200)
        self.assertTrue(res_arch.get("archived", False))

        # 5. Integration matrix endpoint
        status, matrix = make_request("/api/integration-matrix", self.analyst_token)
        self.assertEqual(status, 200)
        self.assertIn("pillars", matrix)
        self.assertEqual(len(matrix["pillars"]), 8)

    def test_03_module_2_tech_expense_and_budget_records(self):
        # Create a compute delivery record
        tech_title = f"GPU Node Test-{uuid.uuid4().hex[:4]}"
        status, res = make_request("/api/records/compute_delivery", self.analyst_token, method="POST", data={
            "title": tech_title,
            "owner": "DevOps Lead",
            "service_type": "Dedicated GPU Compute",
            "monthly_cost": 85000,
            "monthly_queries": 900000,
            "unit_cost_per_query": 0.094,
            "uptime_sla_pct": 99.95,
            "infrastructure_provider": "CoreWeave RunPod"
        })
        self.assertEqual(status, 200)
        rec_id = res["id"]

        # Verify created record in state
        status, state = make_request("/api/state", self.admin_token)
        rec = next((r for r in state["records"] if r["id"] == rec_id), None)
        self.assertIsNotNone(rec)
        self.assertEqual(rec["payload"]["title"], tech_title)

    def test_04_module_3_cfa_metrics_pack_execution(self):
        status, res = make_request("/api/cfa-metrics", self.auditor_token)
        self.assertEqual(status, 200)

        # Validate core mathematical sections in response
        self.assertIn("dupont_analysis", res)
        self.assertIn("liquidity_metrics", res)
        self.assertIn("solvency_metrics", res)
        self.assertIn("efficiency_metrics", res)
        self.assertIn("credit_risk", res)
        self.assertIn("valuation_and_risk", res)

        # Validate calculated figures
        self.assertTrue(res["dupont_analysis"]["tax_burden_ratio"] > 0)
        self.assertTrue(res["credit_risk"]["altman_z_score"] > 0)
        self.assertTrue(res["liquidity_metrics"]["current_ratio"] > 0)

    def test_05_module_4_architectures_and_strategies(self):
        # 1. Fetch architectures and strategies framework
        status, data = make_request("/api/architectures-and-strategies", self.founder_token)
        self.assertEqual(status, 200)
        self.assertIn("architecture_matrix", data)
        self.assertIn("strategic_roadmaps", data)
        self.assertEqual(len(data["architecture_matrix"]), 5)

        # 2. Create new strategic objective in SQLite
        obj_title = f"Test Horizon Growth-{uuid.uuid4().hex[:4]}"
        status, res = make_request("/api/records/strategic_objective", self.cfo_token, method="POST", data={
            "title": obj_title,
            "owner": "Founder",
            "horizon": "Horizon 1 (0-6 Months)",
            "target_arr": 15000000,
            "gross_margin_target": 84.0,
            "key_results": "KR1: 2,000 paid users",
            "status_detail": "Active"
        })
        self.assertEqual(status, 200)
        strat_id = res["id"]

        # 3. Update strategic objective
        status, up_res = make_request(f"/api/records/update/{strat_id}", self.analyst_token, method="POST", data={
            "title": f"{obj_title} - Updated",
            "owner": "Founder",
            "horizon": "Horizon 1 (0-6 Months)",
            "target_arr": 18000000,
            "gross_margin_target": 85.0,
            "key_results": "KR1: 2,500 paid users",
            "status_detail": "In Progress"
        })
        self.assertEqual(status, 200)

    def test_06_rbac_enforcement_on_modules(self):
        # Read-only auditor cannot create or update segments
        status, res = make_request("/api/segments", self.auditor_token, method="POST", data={
            "name": "Unauthorized-Segment",
            "description": "Should fail"
        })
        self.assertEqual(status, 403, "Auditor must be blocked from creating segments")

        # Read-only auditor cannot create strategic objectives
        status, res = make_request("/api/records/strategic_objective", self.auditor_token, method="POST", data={
            "title": "Unauthorized Strategy",
            "owner": "Auditor"
        })
        self.assertEqual(status, 403, "Auditor must be blocked from creating records")

if __name__ == "__main__":
    unittest.main()
