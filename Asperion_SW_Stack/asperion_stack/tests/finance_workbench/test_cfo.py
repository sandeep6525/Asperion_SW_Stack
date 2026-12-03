import unittest,json,copy
from pathlib import Path
from app.finance_engine.cfo import *
from app.finance_engine.models import ENGINES
EX=json.loads((Path(__file__).resolve().parents[2]/'app'/'finance_data'/'data'/'cfo_examples.json').read_text())

class CFOTest(unittest.TestCase):
    def test_all_engines_registered_and_examples(self):
        for key in CFO_ENGINES:
            with self.subTest(key=key):
                self.assertIn(key,ENGINES)
                a=copy.deepcopy(EX[key])
                if key=='cfo-board':a['cash']=1000000
                self.assertIsInstance(ENGINES[key](a),dict)
    def test_linked_statement_reconciles_each_month(self):
        r=three_statement(EX['cfo-three-statement'])
        for row in r['rows']:
            self.assertAlmostEqual(row['balance_check'],0)
            self.assertAlmostEqual(row['cashflow']['reconciliation_difference'],0)
        first=r['rows'][0];self.assertEqual(first['pnl']['net_income'],20000);self.assertEqual(first['balance_sheet']['cash'],1035000);self.assertEqual(first['balance_sheet']['deferred_revenue'],20000)
    def test_bad_opening_rejected(self):
        a=copy.deepcopy(EX['cfo-three-statement']);a['opening']['cash']+=1
        with self.assertRaises(ValueError):three_statement(a)
    def test_excess_collections_rejected(self):
        a=copy.deepcopy(EX['cfo-three-statement']);a['periods'][0]['collections']=999999
        with self.assertRaises(ValueError):three_statement(a)
    def test_negative_cash_is_gap_not_error(self):
        a=copy.deepcopy(EX['cfo-three-statement']);a['opening']['cash']=0;a['opening']['equity']=0;a['periods'][0]['capex']=999999
        r=three_statement(a);self.assertEqual(r['first_cash_shortfall'],1);self.assertAlmostEqual(r['rows'][0]['balance_check'],0)
    def test_treasury(self):
        r=treasury(EX['cfo-treasury']);self.assertEqual(r['lowest_cash'],240000);self.assertIsNone(r['first_buffer_breach']);self.assertEqual(r['required_liquidity'],0)
        a=copy.deepcopy(EX['cfo-treasury']);a['minimum_cash']=300000;r=treasury(a);self.assertEqual(r['required_liquidity'],60000);self.assertEqual(r['first_buffer_breach'],11)
    def test_week_count(self):
        a=copy.deepcopy(EX['cfo-treasury']);a['weeks'].pop()
        with self.assertRaises(ValueError):treasury(a)
    def test_workforce_start_and_once(self):
        r=workforce(EX['cfo-workforce']);self.assertEqual(r['rows'][0]['total'],50000);self.assertEqual(r['rows'][2]['total'],133000);self.assertEqual(r['rows'][3]['total'],83000)
    def test_cohort_payback_and_churn(self):
        r=cohorts(EX['cfo-cohorts']);self.assertEqual(r['rows'][0]['active_users'],100);self.assertEqual(r['rows'][1]['active_users'],95);self.assertEqual(r['cohorts'][0]['payback_months'],3)
    def test_funding_math(self):
        r=fundraise(EX['cfo-fundraise']);self.assertEqual(r['net_capital_required'],2500000);self.assertAlmostEqual(r['gross_raise_required']*.97,2500000);self.assertEqual(r['start_raise_by_month'],0)
    def test_covenants_unknown_denominator(self):
        a=copy.deepcopy(EX['cfo-covenants']);a['annual_ebitda']=-100;a['annual_debt_service']=0
        r=covenants(a);self.assertEqual(r['rows'][1]['status'],'not_assessable');self.assertEqual(r['rows'][2]['status'],'not_assessable')
    def test_allocation_exact(self):
        a=dict(budget=10,discount_rate=0,projects=[dict(name='A',initial_cost=6,future_cashflows=[13]),dict(name='B',initial_cost=5,future_cashflows=[11]),dict(name='C',initial_cost=5,future_cashflows=[11])]);r=allocation(a);self.assertEqual(r['selected'],['B','C']);self.assertEqual(r['total_npv'],12)
    def test_allocation_no_negative_npv(self):
        r=allocation(dict(budget=100,discount_rate=.1,projects=[dict(name='Loss',initial_cost=100,future_cashflows=[1])]))
        self.assertEqual(r['selected'],[])
    def test_board_preserves_unknowns(self):
        r=board(EX['cfo-board']);self.assertIsNone(r['cash']);self.assertEqual(len(r['unresolved_items']),2)
    def test_nonfinite_and_bool(self):
        for x in [float('nan'),float('inf'),True,None]:
            with self.assertRaises(ValueError):num(x,'input')

    def test_opening_reserve_breach(self):
        a=copy.deepcopy(EX['cfo-fundraise']);a['opening_cash']=0
        r=fundraise(a);self.assertEqual(r['first_buffer_breach'],0);self.assertEqual(r['start_raise_by_month'],0)
        b=copy.deepcopy(EX['cfo-treasury']);b['opening_cash']=0
        self.assertEqual(treasury(b)['first_buffer_breach'],0)
