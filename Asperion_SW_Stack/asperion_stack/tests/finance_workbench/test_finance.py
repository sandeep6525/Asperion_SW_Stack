import unittest,tempfile,os,sqlite3
from app.finance_engine.models import *
from app.finance_engine.store import *

class ModelsTest(unittest.TestCase):
    def test_forecast_cash_bridge(self):
        a=dict(opening_cash=1000,monthly_opex=100,paying_users=10,monthly_price=20,variable_cost=5,new_users=0,churn=0,marketing=0,capex=50,funding=200,months=2)
        r=forecast(a);self.assertEqual(r['rows'][0]['closing_cash'],1200);self.assertEqual(r['rows'][1]['closing_cash'],1250)
        a['opening_cash']=None
        with self.assertRaises(ValueError):forecast(a)
    def test_capital_round_and_pool(self):
        r=capital(dict(pre_money=90000000,investment=10000000,existing_shares=100000,face_value=1,authorized_capital=1000000,esop_post_fraction=.1))
        self.assertAlmostEqual(r['founder_fraction']+r['investor_fraction']+r['esop_fraction'],1);self.assertGreaterEqual(r['actual_proceeds'],10000000)
    def test_npv(self):self.assertAlmostEqual(appraisal(dict(cashflows=[-100,110],discount_rate=.1))['npv'],0)
    def test_zero_rate_debt(self):
        r=debt(dict(principal=1200,annual_rate=0,months=12));self.assertEqual(r['monthly_payment'],100);self.assertEqual(r['rows'][-1]['balance'],0)
    def test_wacc(self):self.assertAlmostEqual(wacc(dict(equity_value=80,debt_value=20,cost_equity=.2,cost_debt=.1,tax_rate=.25))['wacc'],.175)
    def test_unit_tax(self):
        r=unit(dict(price=118,months=1,indirect_tax_rate=.18,payment_fee_rate=0,ai_cost=10,cloud_cost=10,support_cost=0,cac=40,monthly_churn=.1));self.assertAlmostEqual(r['contribution'],80)
    def test_recognition(self):
        r=recognition(dict(net_contract_value=100,months=3,start_date='2026-12-01'))['rows'];self.assertAlmostEqual(sum(x['recognized_revenue'] for x in r),100);self.assertEqual(r[-1]['deferred_balance'],0);self.assertEqual(r[1]['period'],'2027-01')
    def test_dcf_guard(self):
        with self.assertRaises(ValueError):dcf(dict(annual_fcf=[100],discount_rate=.1,terminal_growth=.1,debt=0,cash=0))
    def test_saas_growth_efficiency(self):
        r=ENGINES['saas-growth'](dict(annual_recurring_revenue=1000000,prior_arr=500000,ebitda=100000,sales_marketing_spend=250000))
        self.assertEqual(r['growth_rate_pct'],100.0);self.assertEqual(r['ebitda_margin_pct'],10.0);self.assertEqual(r['rule_of_40_score'],110.0)
    def test_cap_table_waterfall(self):
        r=ENGINES['cap-table-waterfall'](dict(exit_valuation=10000000,investor_preferred_investment=2000000,founder_shares=80000,investor_shares=20000))
        self.assertEqual(r['investor_proceeds'],2000000);self.assertEqual(r['founder_proceeds'],8000000)
    def test_working_capital(self):
        r=ENGINES['working-capital'](dict(receivables=100,inventory=50,payables=80,annual_revenue=1000,annual_cogs_opex=500))
        self.assertEqual(r['net_working_capital'],70)
    def test_ai_compute_economics(self):
        r=ENGINES['ai-compute'](dict(active_students=100,questions_per_student_month=10,tokens_per_interaction=100,token_cost_per_million=100,fixed_cloud_monthly=1000,monthly_student_fee=50))
        self.assertGreater(r['gross_tech_margin_pct'],0)
    def test_scenario_comparison(self):
        r=ENGINES['scenarios'](dict(opening_cash=10000,months=6,monthly_price=10,paying_users=50,new_users_monthly=10))
        self.assertEqual(len(r['base_scenario']['rows']),6)
    def test_gst_itc_settlement(self):
        r=ENGINES['gst-itc'](dict(taxable_sales=100000,eligible_input_tax_credit=10000))
        self.assertEqual(r['gross_output_gst'],18000);self.assertEqual(r['net_cash_gst_payable'],8000)
    def test_tds_deduction(self):
        r=ENGINES['tds-calculator'](dict(bill_amount=100000,section='194J-Tech'))
        self.assertEqual(r['tds_amount'],2000);self.assertEqual(r['net_payable_to_vendor'],98000)
    def test_gateway_settlement(self):
        r=ENGINES['gateway-settlement'](dict(gross_collections=100000,gateway_fee_rate=0.02,gst_on_fee=0.18))
        self.assertEqual(r['processing_fee'],2000);self.assertEqual(r['gst_on_processing_fee'],360);self.assertEqual(r['net_bank_settlement'],97640)
    def test_aging_analysis(self):
        r=ENGINES['aging-analysis'](dict(invoices=[dict(amount=100,days_overdue=10)],bills=[dict(amount=50,days_until_due=5)]))
        self.assertEqual(r['total_receivables'],100);self.assertEqual(r['total_payables'],50)
    def test_statutory_calendar(self):
        r=ENGINES['statutory-calendar']({})
        self.assertGreater(len(r['obligations']),5)
    def test_bank_reconciliation_engine(self):
        r=ENGINES['bank-reconciliation'](dict(gl_cash_balance=100000,bank_statement_balance=98000,unpresented_cheques_or_payouts=3000,uncleared_deposits=5000,unbooked_bank_charges=200,unbooked_bank_interest=200))
        self.assertTrue(r['is_reconciled'])
        self.assertEqual(r['adjusted_gl_balance'],100000)
        self.assertEqual(r['adjusted_statement_balance'],100000)
    def test_cash_sweep_optimizer(self):
        r=ENGINES['cash-sweep'](dict(total_liquid_cash=3000000,monthly_burn=350000,buffer_months=1.5,annual_yield_rate=0.06))
        self.assertGreater(r['surplus_sweep_eligible'],2000000)
        self.assertGreater(r['projected_annual_yield'],100000)
    def test_investor_returns(self):
        r=ENGINES['investor-returns'](dict(current_valuation=20000000,projected_exit_valuation=100000000,angel_seed_invested=1500000,investor_equity_pct=10.0,holding_period_years=3.0))
        self.assertAlmostEqual(r['investor_moic'],6.67,places=1)
        self.assertGreater(r['investor_irr_pct'],50)
    def test_stakeholder_perspectives(self):
        r=ENGINES['stakeholder-perspectives'](dict(cash_balance=3000000,monthly_burn=350000,arr=240000,active_students=200))
        self.assertIn('founder',r['perspectives'])
        self.assertIn('lead_vc',r['perspectives'])
        self.assertIn('angel_investor',r['perspectives'])
        self.assertIn('banker_lender',r['perspectives'])
        self.assertIn('statutory_auditor',r['perspectives'])
    def test_thought_leadership(self):
        r=ENGINES['thought-leadership'](dict(quarter='Q4 FY26',active_students=200))
        self.assertEqual(len(r['sections']),5)
        self.assertIn('YuktiPrep',r['sections'][1]['content'])
    def test_batch_processor(self):
        items=[dict(reference='INV-01',amount=10000,tax_amount=1800),dict(reference='INV-02',amount=20000,tax_amount=3600)]
        r=ENGINES['batch-processor'](dict(batch_type='invoices',items=items))
        self.assertEqual(r['item_count'],2)
        self.assertEqual(r['total_gross_amount'],30000)
        self.assertEqual(r['total_tax_amount'],5400)

    def test_business_and_tech_integration_engines(self):
        # 1. startup_business_planning_engine
        p1 = ENGINES['business-planning']({
            'target_annual_revenue': 12000000,
            'target_growth_pct': 150,
            'current_cash': 3500000,
            'runway_target_months': 18
        })
        self.assertEqual(p1['monthly_target_runrate'], 1000000.0)
        self.assertIn('department_budget_allocations', p1)
        self.assertEqual(len(p1['department_budget_allocations']), 4)
        self.assertEqual(p1['total_monthly_budget_envelope'], 600000.0)

        # 2. capital_milestones_and_use_of_funds_engine
        p2 = ENGINES['capital-milestones']({
            'round_size': 15000000,
            'pre_money_valuation': 60000000
        })
        self.assertEqual(p2['post_money_valuation'], 75000000.0)
        self.assertEqual(p2['investor_dilution_pct'], 20.0)
        self.assertGreaterEqual(len(p2['milestones']), 3)

        # 3. cash_management_integration_engine
        p3 = ENGINES['cash-integration']({
            'cleared_bank_cash': 3000000,
            'in_transit_gateway': 200000,
            'monthly_fixed_burn': 250000,
            'monthly_variable_burn': 100000,
            'monthly_collections': 150000
        })
        self.assertEqual(p3['total_liquid_reserves'], 3200000.0)
        self.assertEqual(p3['net_monthly_burn'], 200000.0)
        self.assertEqual(p3['runway_months_net'], 16.0)

        # 4. pricing_and_profitability_engine
        p4 = ENGINES['pricing-profitability']({
            'list_price': 1499,
            'discount_pct': 10,
            'llm_tokens_cost_per_user': 180,
            'cloud_compute_cost_per_user': 80,
            'support_cost_per_user': 40
        })
        self.assertAlmostEqual(p4['effective_price'], 1349.1, places=1)
        self.assertGreater(p4['unit_contribution_margin'], 1000)
        self.assertGreater(p4['unit_margin_pct'], 75.0)

        # 5. customer_acquisition_funnel_engine
        p5 = ENGINES['customer-acquisition']({
            'monthly_ad_spend': 120000,
            'impressions': 250000,
            'clicks': 12500,
            'leads_captured': 2400,
            'paying_customers_acquired': 280,
            'monthly_arpu': 1499
        })
        self.assertAlmostEqual(p5['paid_cac'], 428.57, places=1)
        self.assertAlmostEqual(p5['blended_cac'], 363.64, places=1)
        self.assertGreater(p5['roas_annual_multiple'], 1.0)
        self.assertLess(p5['cac_payback_months'], 12.0)

        # 6. product_delivery_and_compute_engine
        p6 = ENGINES['product-delivery']({
            'active_students': 2500,
            'gpu_cluster_monthly': 110000,
            'llm_api_inference_monthly': 45000
        })
        self.assertGreater(p6['total_monthly_infrastructure_cost'], 150000)
        self.assertGreater(p6['infrastructure_cost_per_active_student'], 0)

        # 7. people_and_operations_engine
        p7 = ENGINES['people-operations']({
            'current_headcount': 12,
            'current_monthly_payroll': 450000,
            'monthly_revenue': 520000
        })
        self.assertIn('projected_total_headcount', p7)
        self.assertEqual(p7['projected_total_headcount'], 15)
        self.assertIn('hiring_affordability', p7)

        # 8. institutional_executive_report_engine
        p8 = ENGINES['institutional-report']({
            'entity': 'Asperion Digital Technologies Pvt Ltd',
            'annual_revenue': 12000000,
            'cash_balance': 3500000
        })
        self.assertGreaterEqual(p8['composite_health_score'], 90.0)
        self.assertEqual(len(p8['pillars']), 8)

        # 9. strategic_architecture_and_roadmap_engine
        p9 = ENGINES['strategic-architecture']({
            'target_arr': 12000000,
            'gpu_cluster_nodes': 4
        })
        self.assertGreaterEqual(p9['architectural_readiness_score_pct'], 90.0)
        self.assertEqual(len(p9['architecture_matrix']), 5)
        self.assertEqual(len(p9['strategic_roadmaps']), 3)
        self.assertEqual(len(p9['implementation_mechanisms']), 6)
        self.assertGreater(p9['capacity_planning']['peak_throughput_qps'], 0)

        # 10. cfa_investment_analysis_engine
        p10 = ENGINES['cfa-metrics']({
            'revenue': 12000000,
            'cogs': 2160000,
            'opex': 6840000,
            'total_shareholders_equity': 4095000,
            'wacc_pct': 14.5
        })
        self.assertIn('dupont_analysis', p10)
        self.assertGreater(p10['dupont_analysis']['calculated_roe_pct'], 40.0)
        self.assertIn('economic_value_added', p10)
        self.assertGreater(p10['economic_value_added']['roic_pct'], 20.0)
        self.assertGreater(p10['economic_value_added']['economic_value_added_eva'], 0)
        self.assertIn('credit_risk', p10)
        self.assertGreaterEqual(p10['credit_risk']['altman_z_score'], 2.90)
        self.assertIn('efficiency_metrics', p10)
        self.assertLessEqual(p10['efficiency_metrics']['cash_conversion_cycle_days'], 45.0)
        self.assertIn('cash_flow_quality', p10)
        self.assertGreater(p10['cash_flow_quality']['free_cash_flow_to_firm_fcff'], 0)
        self.assertIn('valuation_and_risk', p10)
        self.assertGreater(p10['valuation_and_risk']['ev_to_ebitda'], 0)
        self.assertEqual(len(p10['cfa_capabilities_summary']), 8)

class LedgerTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.path=os.path.join(self.temp.name,'t.db');initialize(self.path);self.c=connect(self.path)
        self.a=dict(reference='1',day='2026-11-10',entity='Asperion',segment='YuktiPrep',memo='Opening',lines=[dict(account='1000',debit=100,credit=0),dict(account='3000',debit=0,credit=100)])
    def tearDown(self):
        self.c.close()
        del self.c
        import gc; gc.collect()
        try: self.temp.cleanup()
        except Exception: pass
    def test_balanced_and_duplicate(self):
        post(self.c,self.a,'a');self.assertEqual(statements(self.c)['balance_sheet']['difference'],0)
        with self.assertRaises(sqlite3.IntegrityError):post(self.c,self.a,'a')
    def test_unbalanced_and_fractional_paise(self):
        self.a['lines'][0]['debit']=99
        with self.assertRaises(ValueError):post(self.c,self.a,'a')
        with self.assertRaises(ValueError):cents('1.001')
    def test_lock(self):
        self.c.execute("INSERT INTO closed_periods VALUES('2026-11')")
        with self.assertRaises(ValueError):post(self.c,self.a,'a')
    def test_separation_and_version(self):
        ident=create_record(self.c,'bill',dict(title='Cloud',owner='CFO'),'maker')['id'];transition(self.c,ident,dict(status='submitted',version=1),'maker')
        with self.assertRaises(ValueError):transition(self.c,ident,dict(status='approved',version=2),'maker')
        transition(self.c,ident,dict(status='approved',version=2),'reviewer')
        with self.assertRaises(ValueError):transition(self.c,ident,dict(status='completed',version=2),'reviewer')
    def test_risk(self):
        with self.assertRaises(ValueError):create_record(self.c,'risk',dict(title='Risk',owner='CFO',likelihood=9,impact=3),'a')
    def test_reversal(self):
        ident=post(self.c,self.a,'a')['id'];b=dict(self.a,reference='REV1',reversal_of=ident,lines=[dict(account='1000',credit=100,debit=0),dict(account='3000',credit=0,debit=100)])
        post(self.c,b,'a');self.assertEqual(statements(self.c)['balance_sheet']['assets'],0)
    def test_batch_records(self):
        items=[dict(title='Bank HDFC',owner='CFO'),dict(title='Bank ICICI',owner='CFO')]
        r=create_batch_records(self.c,'bank_account',items,'a')
        self.assertEqual(r['created_count'],2)
    def test_batch_journals(self):
        j1=dict(reference='BATCH-J1',day='2026-11-10',entity='Asperion',segment='YuktiPrep',memo='J1',lines=[dict(account='1000',debit=50,credit=0),dict(account='3000',debit=0,credit=50)])
        j2=dict(reference='BATCH-J2',day='2026-11-10',entity='Asperion',segment='YuktiPrep',memo='J2',lines=[dict(account='1000',debit=75,credit=0),dict(account='3000',debit=0,credit=75)])
        r=post_batch_journals(self.c,[j1,j2],'a')
        self.assertEqual(r['posted_count'],2)
    def test_connectors_and_webhooks(self):
        from app.finance_engine.connectors import process_webhook, export_tally_xml, export_gstr1_json, generate_openapi_spec
        # Razorpay
        r = process_webhook(self.c, 'razorpay', {'amount': 24000, 'customer': 'Student Test'}, 'a')
        self.assertEqual(r['status'], 'Processed & Booked')
        # AWS
        r_aws = process_webhook(self.c, 'aws', {'amount': 50000}, 'a')
        self.assertEqual(r_aws['status'], 'Processed & Booked')
        # Tally XML
        xml = export_tally_xml(self.c)
        self.assertIn('<ENVELOPE>', xml)
        # GSTR-1 JSON
        gstn = export_gstr1_json(self.c)
        self.assertIn('b2b', gstn)
        # OpenAPI
        spec = generate_openapi_spec()
        self.assertEqual(spec['openapi'], '3.0.3')
    def test_mcp_server_protocol(self):
        from app.finance_engine.mcp_server import handle_mcp_message
        # Initialize
        init = handle_mcp_message(self.c, {'id': 1, 'method': 'initialize', 'params': {}}, 'a')
        self.assertEqual(init['result']['serverInfo']['name'], 'asperion-finance-mcp')
        # Tools list
        tools = handle_mcp_message(self.c, {'id': 2, 'method': 'tools/list', 'params': {}}, 'a')
        self.assertGreaterEqual(len(tools['result']['tools']), 5)
        # Tool call
        call = handle_mcp_message(self.c, {'id': 3, 'method': 'tools/call', 'params': {'name': 'get_financial_statements', 'arguments': {}}}, 'a')
        self.assertIn('content', call['result'])
        # Resources list
        res = handle_mcp_message(self.c, {'id': 4, 'method': 'resources/list', 'params': {}}, 'a')
        self.assertGreaterEqual(len(res['result']['resources']), 3)
        # Prompts list
        prompts = handle_mcp_message(self.c, {'id': 5, 'method': 'prompts/list', 'params': {}}, 'a')
        self.assertGreaterEqual(len(prompts['result']['prompts']), 2)

    def test_dynamic_segments(self):
        from app.finance_engine.store import get_segments, add_segment
        segs = get_segments(self.c)
        self.assertGreaterEqual(len(segs), 5)
        new_seg = add_segment(self.c, 'YuktiGlobal', 'Overseas test-prep expansion', 'tester')
        self.assertEqual(new_seg['name'], 'YuktiGlobal')
        # Posting to new segment works
        j = dict(reference='J-SEG-NEW', day='2026-11-10', entity='Asperion', segment='YuktiGlobal', memo='Expansion seed', lines=[dict(account='1000', debit=1000, credit=0), dict(account='3000', debit=0, credit=1000)])
        res = post(self.c, j, 'tester')
        self.assertIsNotNone(res['id'])
        # Duplicate segment error
        with self.assertRaises(ValueError):
            add_segment(self.c, 'YuktiGlobal', 'Dup', 'tester')

    def test_dynamic_accounts(self):
        from app.finance_engine.store import get_accounts, get_accounts_detail, add_account
        accts = get_accounts(self.c)
        self.assertIn('1000', accts)
        # Add custom account 5210
        new_acct = add_account(self.c, '5210', 'Ambassador Retainers', 'expense', 'Campus marketing affiliate fees', 'tester')
        self.assertEqual(new_acct['code'], '5210')
        # Verify get_accounts has it
        updated_accts = get_accounts(self.c)
        self.assertIn('5210', updated_accts)
        # Posting to custom account works
        j = dict(reference='J-ACCT-CUSTOM', day='2026-11-10', entity='Asperion', segment='YuktiPrep', memo='Affiliate payout', lines=[dict(account='5210', debit=5000, credit=0), dict(account='1000', debit=0, credit=5000)])
        res = post(self.c, j, 'tester')
        self.assertIsNotNone(res['id'])
        # Statements reflect custom account
        stmt = statements(self.c)
        custom_tb = [t for t in stmt['trial_balance'] if t['account'] == '5210']
        self.assertEqual(len(custom_tb), 1)
        self.assertEqual(custom_tb[0]['debit'], 5000)

    def test_dynamic_modules(self):
        from app.finance_engine.store import get_modules, get_modules_detail, add_module
        mods = get_modules(self.c)
        self.assertIn('budget', mods)
        new_mod = add_module(self.c, 'grant_compliance', 'R&D Grant Compliance', 'Govt AI grants', 'tester')
        self.assertEqual(new_mod['module'], 'grant_compliance')
        # Creating record with new module works
        rec = create_record(self.c, 'grant_compliance', dict(title='MeitY AI Grant Tranche 1', owner='CTO', amount=2500000), 'tester')
        self.assertIsNotNone(rec['id'])

    def test_multi_product_economics_engine(self):
        from app.finance_engine.models import multi_product_unit_economics
        res = multi_product_unit_economics({
            'product_name': 'YuktiPrep Retail',
            'monthly_revenue': 500000,
            'direct_infra_cost': 75000,
            'payment_gateway_pct': 2.0,
            'monthly_cac_spend': 120000,
            'allocated_payroll': 150000
        })
        self.assertEqual(res['contribution_margin_1_gross'], 415000.0)
        self.assertEqual(res['cm1_margin_pct'], 83.0)
        self.assertEqual(res['contribution_margin_2_post_cac'], 295000.0)
        self.assertEqual(res['contribution_margin_3_operating'], 145000.0)

    def test_esop_valuation_engine(self):
        from app.finance_engine.models import esop_vesting_and_valuation
        res = esop_vesting_and_valuation({
            'options_count': 8000,
            'strike_price': 10,
            'fair_market_value': 500,
            'vesting_years': 4,
            'cliff_months': 12
        })
        self.assertEqual(res['total_options_granted'], 8000)
        self.assertGreater(res['fair_value_per_option'], 400)
        self.assertEqual(len(res['schedule']), 4)

    def test_cohort_retention_engine(self):
        from app.finance_engine.models import cohort_retention_analyzer
        res = cohort_retention_analyzer({
            'cohort_name': '2026-Q1 Cohort',
            'initial_customers': 100,
            'cac_per_customer': 4000,
            'monthly_arpu': 2000,
            'monthly_churn_pct': 3.0,
            'expansion_pct': 5.0,
            'gross_margin_pct': 82.5
        })
        self.assertGreater(res['net_revenue_retention_nrr_pct'], 70.0)
        self.assertGreater(res['ltv_to_cac_ratio'], 3.0)
        self.assertEqual(len(res['months']), 12)

    def test_automated_depreciation_runner(self):
        from app.finance_engine.store import depreciate_all_active_assets
        # Create a fixed asset record
        create_record(self.c, 'fixed_asset', {
            'title': 'Test Workstation Alpha',
            'owner': 'CTO',
            'asset_tag': 'AST-TEST-001',
            'cost': 240000,
            'useful_life_months': 24,
            'monthly_depreciation': 10000,
            'segment': 'YuktiPrep'
        }, 'tester')
        # Run depreciation runner
        res = depreciate_all_active_assets(self.c, '2026-11-15', 'tester')
        self.assertGreaterEqual(res['posted_count'], 1)
        self.assertEqual(res['period'], '2026-11')
        # Re-running runner for same period should be idempotent (skip duplicate)
        res_repeat = depreciate_all_active_assets(self.c, '2026-11-15', 'tester')
        self.assertEqual(res_repeat['posted_count'], 0)
        self.assertGreaterEqual(res_repeat['skipped_count'], 1)

    def test_security_and_statutory_guardrails(self):
        from app.finance_engine.guardrails import (
            validate_pan, validate_gstin, validate_ifsc, validate_bank_account,
            validate_sod, verify_webhook_hmac, verify_audit_hash_chain,
            get_system_guardrails_report
        )
        from app.finance_engine.store import verify_audit_integrity

        # 1. PAN validation
        pan_valid = validate_pan('AABCA1234F')
        self.assertTrue(pan_valid['valid'])
        self.assertEqual(pan_valid['entity_code'], 'C')
        self.assertIn('Company', pan_valid['entity_type'])
        self.assertFalse(validate_pan('INVALID123')['valid'])

        # 2. GSTIN validation
        gstin_valid = validate_gstin('27AABCA1234F1Z5')
        self.assertTrue(gstin_valid['valid'])
        self.assertEqual(gstin_valid['state_code'], '27')
        self.assertEqual(gstin_valid['embedded_pan'], 'AABCA1234F')
        self.assertFalse(validate_gstin('99AABCA1234F1')['valid'])

        # 3. IFSC validation
        ifsc_valid = validate_ifsc('HDFC0000541')
        self.assertTrue(ifsc_valid['valid'])
        self.assertEqual(ifsc_valid['bank_code'], 'HDFC')
        self.assertFalse(validate_ifsc('HDFC1000541')['valid'])  # 5th char must be 0

        # 4. Bank account validation
        self.assertTrue(validate_bank_account('05412000012345')['valid'])
        self.assertFalse(validate_bank_account('123')['valid'])

        # 5. Maker-Checker Segregation of Duties (SoD)
        sod_fail = validate_sod('analyst-maker', 'analyst-maker', 50000)
        self.assertFalse(sod_fail['allowed'])
        sod_ok = validate_sod('analyst-maker', 'cfo-approver', 150000)
        self.assertTrue(sod_ok['allowed'])
        self.assertTrue(sod_ok['is_high_value'])

        # 6. Webhook HMAC verification
        import hmac, hashlib
        secret = 'rzp_sec_live_asperion2026'
        body = b'{"amount": 24000, "event": "payment.captured"}'
        sig = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
        hmac_ok = verify_webhook_hmac('razorpay', body, sig, secret)
        self.assertTrue(hmac_ok['authenticated'])
        hmac_bad = verify_webhook_hmac('razorpay', body, 'bad_signature', secret)
        self.assertFalse(hmac_bad['authenticated'])

        # 7. Audit hash chain verification
        audit_rep = verify_audit_integrity(self.c)
        self.assertTrue(audit_rep['verified'])
        self.assertEqual(audit_rep['compromised_count'], 0)

        # 8. Guardrails posture report
        report = get_system_guardrails_report(self.c)
        self.assertTrue(report['general_ledger_invariants']['balanced'])
        self.assertEqual(report['cin'], 'U72900MH2026PTC123456')

    def test_integration_matrix_and_modules(self):
        from app.finance_engine.server import get_integration_matrix
        def_mod_keys = [dm['module'] for dm in DEFAULT_MODULES]
        for m in ['business_plan', 'capital_milestone', 'pricing_tier', 'acquisition_funnel', 'compute_delivery', 'people_operations', 'architecture_spec', 'strategic_objective', 'implementation_mechanism', 'cfa_benchmark']:
            self.assertIn(m, def_mod_keys)
        
        # Test seeding includes new integration records
        seed_res = seed_demo_data(self.c, 'admin')
        self.assertTrue(seed_res['seeded'])
        
        from app.finance_engine.server import get_cfa_metrics_pack
        cfa_pack = get_cfa_metrics_pack(self.c)
        self.assertIn('dupont_analysis', cfa_pack)
        self.assertIn('calculated_roe_pct', cfa_pack['dupont_analysis'])
        self.assertIn('economic_value_added', cfa_pack)
        self.assertEqual(len(cfa_pack['cfa_capabilities_summary']), 8)
        
        from app.finance_engine.server import get_architectures_and_strategies
        arch_strat = get_architectures_and_strategies(self.c)
        self.assertGreaterEqual(arch_strat['architectural_readiness_score_pct'], 90.0)
        self.assertGreaterEqual(arch_strat['records_summary']['total_framework_artifacts'], 3)
        
        matrix = get_integration_matrix(self.c)
        self.assertEqual(matrix['overall_integration_score_pct'], 100.0)
        self.assertEqual(len(matrix['pillars']), 8)
        self.assertTrue(matrix['institutional_ready'])
        
        # Verify pillar 1 & 6 records exist
        p1 = next(p for p in matrix['pillars'] if p['id'] == 'business-planning')
        self.assertGreaterEqual(p1['record_count'], 1)
        p6 = next(p for p in matrix['pillars'] if p['id'] == 'product-delivery')
        self.assertGreaterEqual(p6['record_count'], 1)

if __name__=='__main__':unittest.main()
