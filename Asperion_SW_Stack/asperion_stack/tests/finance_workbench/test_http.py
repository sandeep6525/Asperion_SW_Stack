from pathlib import Path
import unittest,tempfile,os,threading,json,urllib.request,urllib.error
from http.server import HTTPServer
from app.finance_engine import server
from app.finance_engine.store import initialize

class HTTPTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.previous=server.DB;self.previous_root=server.ROOT
        server.ROOT=Path(__file__).resolve().parents[2]/'app'/'finance_data'
        server.DB=os.path.join(self.temp.name,'db');initialize(server.DB)
        self.s=HTTPServer(('127.0.0.1',0),server.Handler)
        self.s.users={
            'a':{'token':'secret-a','role':'admin'},
            'v':{'token':'secret-v','role':'viewer'},
            'inv':{'token':'secret-inv','role':'investor','title':'Alpha Peak Ventures','group':'Institutional Investors'},
            'fnd':{'token':'secret-fnd','role':'founder','title':'Founder & CEO','group':'Promoters'}
        }
        self.thread=threading.Thread(target=self.s.serve_forever,daemon=True);self.thread.start();self.base='http://127.0.0.1:'+str(self.s.server_port)
    def tearDown(self):
        self.s.shutdown()
        self.s.server_close()
        self.thread.join()
        server.DB = self.previous
        server.ROOT = self.previous_root
        import gc; gc.collect()
        try: self.temp.cleanup()
        except Exception: pass
    def request(self,path,token=None,body=None):
        headers={'Content-Type':'application/json'}
        if token:headers['Authorization']='Bearer '+token
        req=urllib.request.Request(self.base+path,data=json.dumps(body).encode() if body is not None else None,headers=headers)
        try:
            with urllib.request.urlopen(req) as r:return r.status,r.read()
        except urllib.error.HTTPError as e:return e.code,e.read()
    def test_public_ui_private_data(self):
        self.assertEqual(self.request('/')[0],200);self.assertEqual(self.request('/api/state')[0],403)
        code,data=self.request('/api/state','secret-v');self.assertEqual(code,200);self.assertIn('statements',json.loads(data))
        # Healthcheck endpoint (public without bearer token)
        code, hdata = self.request('/api/health')
        self.assertEqual(code, 200)
        h = json.loads(hdata)
        self.assertEqual(h['status'], 'healthy')
        self.assertEqual(h['cin'], 'U72900MH2026PTC123456')
        self.assertTrue(h['ledger_balanced'])
        self.assertGreaterEqual(h['registered_engines_count'], 50)
    def test_viewer_cannot_write(self):self.assertEqual(self.request('/api/assumptions','secret-v',{'x':1})[0],403)
    def test_model_and_save(self):
        code,data=self.request('/api/calculate/appraisal','secret-a',dict(cashflows=[-100,110],discount_rate=.1));self.assertEqual(code,200);self.assertAlmostEqual(json.loads(data)['npv'],0)
        self.assertEqual(self.request('/api/assumptions','secret-a',{'context':{'example':True}})[0],200)
        code,data=self.request('/api/audit','secret-a');self.assertEqual(len(json.loads(data)),1)
    def test_invalid_engine_and_empty_input(self):
        self.assertEqual(self.request('/api/calculate/nope','secret-a',{})[0],400)
        self.assertEqual(self.request('/api/calculate/forecast','secret-a',{})[0],400)

    def test_cfo_models_and_old_settings_migration(self):
        self.request('/api/assumptions','secret-a',{'context':{'old':True}})
        code,data=self.request('/api/state','secret-a');a=json.loads(data)
        self.assertEqual(code,200);self.assertTrue(a['assumptions']['context']['old'])
        self.assertIn('cfo-three-statement',a['assumptions'])
        example=a['cfo_examples']['cfo-three-statement']
        code,data=self.request('/api/calculate/cfo-three-statement','secret-a',example)
        self.assertEqual(code,200);self.assertEqual(json.loads(data)['rows'][0]['balance_check'],0)

    def test_enterprise_structure_endpoints(self):
        # Segments
        code, data = self.request('/api/segments', 'secret-a')
        self.assertEqual(code, 200)
        segs = json.loads(data)
        self.assertGreaterEqual(len(segs), 5)
        # Add Segment
        code, data = self.request('/api/segments', 'secret-a', {'name': 'YuktiGlobal', 'description': 'Overseas'})
        self.assertEqual(code, 200)
        # Accounts
        code, data = self.request('/api/accounts', 'secret-a')
        self.assertEqual(code, 200)
        # Add Account
        code, data = self.request('/api/accounts', 'secret-a', {'code': '5210', 'name': 'Ambassador Fees', 'kind': 'expense', 'description': 'Campus marketing'})
        self.assertEqual(code, 200)
        # Modules
        code, data = self.request('/api/modules', 'secret-a')
        self.assertEqual(code, 200)
        # Add Module
        code, data = self.request('/api/modules', 'secret-a', {'module': 'grant_compliance', 'label': 'R&D Grants'})
        self.assertEqual(code, 200)
        # Depreciate all active assets
        code, data = self.request('/api/assets/depreciate-all', 'secret-a', {'day': '2026-11-20'})
        self.assertEqual(code, 200)
        res = json.loads(data)
        self.assertIn('posted_count', res)
        self.assertEqual(res['period'], '2026-11')

    def test_security_guardrails_http(self):
        # 1. Guardrails Posture Report
        code, data = self.request('/api/guardrails', 'secret-a')
        self.assertEqual(code, 200)
        report = json.loads(data)
        self.assertEqual(report['cin'], 'U72900MH2026PTC123456')
        self.assertTrue(report['audit_integrity']['verified'])

        # 2. Audit Verification
        code, data = self.request('/api/audit/verify', 'secret-a')
        self.assertEqual(code, 200)
        audit_res = json.loads(data)
        self.assertTrue(audit_res['verified'])

        # 3. Statutory Credentials Validation
        code, data = self.request('/api/guardrails/validate', 'secret-a', {
            'pan': 'AABCA1234F',
            'gstin': '27AABCA1234F1Z5',
            'ifsc': 'HDFC0000541',
            'account_number': '05412000012345'
        })
        self.assertEqual(code, 200)
        val = json.loads(data)
        self.assertTrue(val['pan']['valid'])
        self.assertTrue(val['gstin']['valid'])
        self.assertTrue(val['ifsc']['valid'])
        self.assertTrue(val['account_number']['valid'])

    def test_integration_matrix_endpoint(self):
        code, data = self.request('/api/integration-matrix', 'secret-a')
        self.assertEqual(code, 200)
        res = json.loads(data)
        self.assertEqual(res['framework_name'], 'Asperion Business and Technology Integration Framework')
        self.assertEqual(len(res['pillars']), 8)
        self.assertEqual(res['overall_integration_score_pct'], 100.0)
        self.assertTrue(res['institutional_ready'])
        
        # Test calculation engine via HTTP
        code, data = self.request('/api/calculate/business-planning', 'secret-a', {
            'target_annual_revenue': 12000000
        })
        self.assertEqual(code, 200)
        calc_res = json.loads(data)
        self.assertEqual(calc_res['monthly_target_runrate'], 1000000.0)

        # Test Architectures & Strategies endpoint
        code, data = self.request('/api/architectures-and-strategies', 'secret-a')
        self.assertEqual(code, 200)
        arch_res = json.loads(data)
        self.assertGreaterEqual(arch_res['architectural_readiness_score_pct'], 90.0)
        self.assertEqual(len(arch_res['architecture_matrix']), 5)
        self.assertEqual(len(arch_res['strategic_roadmaps']), 3)
        self.assertEqual(len(arch_res['implementation_mechanisms']), 6)

        # Test CFA Institutional Metrics endpoint
        code, data = self.request('/api/cfa-metrics', 'secret-a')
        self.assertEqual(code, 200)
        cfa_res = json.loads(data)
        self.assertIn('dupont_analysis', cfa_res)
        self.assertGreater(cfa_res['dupont_analysis']['calculated_roe_pct'], 25.0)
        self.assertIn('economic_value_added', cfa_res)
        self.assertGreater(cfa_res['economic_value_added']['roic_pct'], 15.0)
        self.assertIn('credit_risk', cfa_res)
        self.assertGreaterEqual(cfa_res['credit_risk']['altman_z_score'], 2.90)
        self.assertEqual(len(cfa_res['cfa_capabilities_summary']), 8)

    def test_stakeholders_credentials_endpoint(self):
        code, data = self.request('/api/stakeholders/credentials', 'secret-a')
        self.assertEqual(code, 200)
        res = json.loads(data)
        self.assertEqual(res['entity'], 'Asperion Digital Technologies Pvt Ltd')
        self.assertGreaterEqual(res['stakeholders_count'], 2)
        
        # Test investor role can create investor_update record
        code, data = self.request('/api/records/investor_update', 'secret-inv', {
            'title': 'Q4 Stakeholder Inquiry',
            'owner': 'Alpha Peak',
            'inquiry': 'Runway and gross margin expansion'
        })
        self.assertEqual(code, 200)

        # Test investor role cannot post journal
        code, data = self.request('/api/journals', 'secret-inv', {
            'reference': 'INV-FAIL', 'day': '2026-11-10', 'entity': 'Asperion', 'segment': 'YuktiPrep', 'memo': 'Unauthorized',
            'lines': [{'account': '1000', 'debit': 100, 'credit': 0}, {'account': '3000', 'debit': 0, 'credit': 100}]
        })
        self.assertEqual(code, 403)
