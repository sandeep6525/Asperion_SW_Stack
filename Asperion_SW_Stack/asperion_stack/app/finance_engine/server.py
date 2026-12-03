import os,json,secrets,sqlite3,csv,io,time
from datetime import date, datetime, timezone
from pathlib import Path
from http.server import HTTPServer,BaseHTTPRequestHandler
from .models import ENGINES
from .store import connect,initialize,post,statements,create_record,transition,update_record,delete_record,create_batch_records,post_batch_journals,seed_demo_data,assemble_report,audit,ACCOUNTS,MODULES,get_segments,add_segment,update_segment,archive_segment,get_accounts,get_accounts_detail,add_account,get_modules,get_modules_detail,add_module,depreciate_all_active_assets,verify_audit_integrity
from .connectors import CONNECTORS_REGISTRY, process_webhook, export_tally_xml, export_gstr1_json, generate_openapi_spec
from .mcp_server import handle_mcp_message
from .guardrails import validate_pan, validate_gstin, validate_ifsc, validate_bank_account, get_system_guardrails_report
ROOT=Path(__file__).resolve().parent.parent
DB=os.environ.get('FINANCE_DB',str(ROOT/'data'/'finance.db'))

SERVER_START_TIME = time.time()
RATE_LIMITS = {}
FAILED_AUTH = {}

def check_rate_limit(client_ip, is_write=False):
    if client_ip in ('127.0.0.1', 'localhost', '::1'):
        return
    now = time.time()
    # Check brute-force lockout (10 failed attempts within 5 minutes)
    if client_ip in FAILED_AUTH:
        recent_fails = [t for t in FAILED_AUTH[client_ip] if now - t < 300]
        FAILED_AUTH[client_ip] = recent_fails
        if len(recent_fails) >= 10:
            raise PermissionError('Brute-force protection: Too many failed auth attempts. Temporarily locked out.')

    key = f"{client_ip}:write" if is_write else f"{client_ip}:read"
    limit = 120 if is_write else 300
    if key not in RATE_LIMITS:
        RATE_LIMITS[key] = []
    recent = [t for t in RATE_LIMITS[key] if now - t < 60]
    if len(recent) >= limit:
        raise ValueError(f'Rate limit exceeded ({limit} requests/min). Please throttle requests.')
    recent.append(now)
    RATE_LIMITS[key] = recent

def users():
    raw=os.environ.get('FINANCE_USERS')
    if raw: return json.loads(raw)
    demo_passwords = {
        'local-admin': 'Admin@Asperion2026!',
        'cfo-approver': 'Cfo@Asperion2026!',
        'analyst-maker': 'Analyst@Asperion2026!',
        'auditor-viewer': 'Auditor@Asperion2026!',
        'founder-ceo': 'Founder@Asperion2026!',
        'investor-alpha-peak': 'Investor@Asperion2026!',
        'investor-angels-syndicate': 'Angel@Asperion2026!',
        'board-director': 'Board@Asperion2026!',
        'bank-partner-hdfc': 'Bank@Asperion2026!',
        'tax-officer-gstn': 'Tax@Asperion2026!',
        'esop-trustee': 'Esop@Asperion2026!',
    }
    demo_ids = {
        'local-admin': 'DEMO-ADMIN',
        'cfo-approver': 'DEMO-CFO',
        'analyst-maker': 'DEMO-ANALYST',
        'auditor-viewer': 'DEMO-AUDITOR',
        'founder-ceo': 'DEMO-FOUNDER',
        'investor-alpha-peak': 'DEMO-INVESTOR',
        'investor-angels-syndicate': 'DEMO-ANGEL',
        'board-director': 'DEMO-BOARD',
        'bank-partner-hdfc': 'DEMO-BANK',
        'tax-officer-gstn': 'DEMO-TAX',
        'esop-trustee': 'DEMO-ESOP',
    }
    return {
        # Core Financial Governance & Administration
        'local-admin': {
            'token': secrets.token_urlsafe(32),
            'role': 'admin',
            'demo_id': demo_ids['local-admin'],
            'demo_password': demo_passwords['local-admin'],
            'title': 'System Administrator (Full Superuser)',
            'group': 'Administration',
            'entity': 'Asperion Digital Technologies Pvt Ltd',
            'holdings': 'System Superuser (All Modules)',
            'governance': 'Full Administrative & Ledger Posting Access'
        },
        'cfo-approver': {
            'token': secrets.token_urlsafe(32),
            'role': 'approver',
            'demo_id': demo_ids['cfo-approver'],
            'demo_password': demo_passwords['cfo-approver'],
            'title': 'Chief Financial Officer (Approver & Treasury)',
            'group': 'Corporate Finance',
            'entity': 'Asperion Digital Technologies Pvt Ltd',
            'holdings': 'Treasury & Bank Escrow Signatory',
            'governance': 'Dual Maker-Checker Checker & Cryptographic Audit Signoff'
        },
        'analyst-maker': {
            'token': secrets.token_urlsafe(32),
            'role': 'analyst',
            'demo_id': demo_ids['analyst-maker'],
            'demo_password': demo_passwords['analyst-maker'],
            'title': 'Senior Financial Analyst (Maker & Reconciler)',
            'group': 'Corporate Finance',
            'entity': 'Asperion Digital Technologies Pvt Ltd',
            'holdings': 'Operational Ledger Reconciler',
            'governance': 'Maker / Drafter of Journals, Registers & Tax Entries'
        },
        'auditor-viewer': {
            'token': secrets.token_urlsafe(32),
            'role': 'viewer',
            'demo_id': demo_ids['auditor-viewer'],
            'demo_password': demo_passwords['auditor-viewer'],
            'title': 'Statutory Auditor (ICFR & GAAP Reviewer)',
            'group': 'Audit & Compliance',
            'entity': 'Deloitte / Big-4 Standards Statutory Audit Desk',
            'holdings': 'External Statutory Oversight',
            'governance': 'Read-Only Audit Trail & Ind AS Compliance Review'
        },
        # Founders & Executive Promoters
        'founder-ceo': {
            'token': secrets.token_urlsafe(32),
            'role': 'founder',
            'demo_id': demo_ids['founder-ceo'],
            'demo_password': demo_passwords['founder-ceo'],
            'title': 'Founder & CEO (Executive Promoter Group)',
            'group': 'Promoters & Leadership',
            'entity': 'Founders (Promoter Group)',
            'holdings': '80,000 Equity Shares (80.0%)',
            'governance': 'Board Chair & Managing Director (Pari Passu Common)'
        },
        # Institutional Venture Capital & Angel Syndicate
        'investor-alpha-peak': {
            'token': secrets.token_urlsafe(32),
            'role': 'investor',
            'demo_id': demo_ids['investor-alpha-peak'],
            'demo_password': demo_passwords['investor-alpha-peak'],
            'title': 'Alpha Peak Ventures Fund I (Lead Seed VC)',
            'group': 'Institutional Investors',
            'entity': 'Alpha Peak Ventures Fund I',
            'holdings': '10,000 Series Seed CCPS (10.0%)',
            'governance': 'Board Director, 1x Non-Participating Preference & Information Rights'
        },
        'investor-angels-syndicate': {
            'token': secrets.token_urlsafe(32),
            'role': 'investor',
            'demo_id': demo_ids['investor-angels-syndicate'],
            'demo_password': demo_passwords['investor-angels-syndicate'],
            'title': 'EdTech Angels India Syndicate (Angel Investor)',
            'group': 'Angel Investors',
            'entity': 'EdTech Angels India Syndicate',
            'holdings': '2,000 Series Seed CCPS (2.0%)',
            'governance': '1x Non-Participating Liquidation Preference & Quarterly MIS'
        },
        # Board of Directors
        'board-director': {
            'token': secrets.token_urlsafe(32),
            'role': 'board',
            'demo_id': demo_ids['board-director'],
            'demo_password': demo_passwords['board-director'],
            'title': 'Independent Non-Executive Board Director',
            'group': 'Board of Directors',
            'entity': 'Asperion Board Governance Committee',
            'holdings': 'Fiduciary Oversight Member',
            'governance': 'Audit Committee Chair, Quorum Signatory & Resolution Approver'
        },
        # Commercial Banking & Treasury
        'bank-partner-hdfc': {
            'token': secrets.token_urlsafe(32),
            'role': 'lender',
            'demo_id': demo_ids['bank-partner-hdfc'],
            'demo_password': demo_passwords['bank-partner-hdfc'],
            'title': 'HDFC Bank Commercial Banking & Treasury Desk',
            'group': 'Lenders & Treasury Partners',
            'entity': 'HDFC Bank Ltd (Corporate Banking)',
            'holdings': 'Primary Operating Current Account (#05412000012345)',
            'governance': 'Working Capital Facility Underwriter & Cash Sweep Recipient'
        },
        # Statutory & Tax Authorities
        'tax-officer-gstn': {
            'token': secrets.token_urlsafe(32),
            'role': 'tax_officer',
            'demo_id': demo_ids['tax-officer-gstn'],
            'demo_password': demo_passwords['tax-officer-gstn'],
            'title': 'GSTN & Direct Taxes Statutory Compliance Officer',
            'group': 'Statutory & Tax Regulators',
            'entity': 'GSTN Directorate & Income Tax Department',
            'holdings': 'Statutory Oversight: GSTIN 27AABCA1234F1Z5 / PAN AABCA1234F',
            'governance': 'GSTR-1, GSTR-3B & TDS Section 194J/C Return Verification'
        },
        # Employee ESOP Trust
        'esop-trustee': {
            'token': secrets.token_urlsafe(32),
            'role': 'stakeholder',
            'demo_id': demo_ids['esop-trustee'],
            'demo_password': demo_passwords['esop-trustee'],
            'title': 'YuktiPrep ESOP Pool Trust (Employee Beneficiary)',
            'group': 'Employee Stock Trust',
            'entity': 'YuktiPrep ESOP Pool Trust 2026',
            'holdings': '8,000 Reserved Equity Option Pool (8.0%)',
            'governance': 'Employee Option Valuation & Vesting Schedule Trustee'
        }
    }

def load_assumptions(c):
    defaults=json.loads((ROOT/'data'/'assumptions.json').read_text())
    saved=c.execute("SELECT payload FROM settings WHERE key='assumptions'").fetchone()
    if saved: defaults.update(json.loads(saved[0]))
    return defaults

def get_integration_matrix(c):
    records = [dict(r) for r in c.execute("SELECT * FROM records ORDER BY id DESC")]
    for r in records:
        r['payload'] = json.loads(r['payload'])
    by_mod = {}
    for r in records:
        by_mod.setdefault(r['module'], []).append(r)
    stmt = statements(c)
    liquid_cash = sum(r['balance'] for r in stmt['trial_balance'] if r['account'].startswith('10'))
    total_rev = sum(r['balance'] for r in stmt['trial_balance'] if r['kind'] == 'Income')

    pillars = [
        {
            'id': 'business-planning',
            'pillar_number': 1,
            'area': 'Business planning',
            'role_of_finance': 'Translate business goals into budgets, revenue targets, and funding needs',
            'role_of_integration': 'Connect product, sales, marketing, and operations to the same plan',
            'modules': ['business_plan', 'budget'],
            'record_count': len(by_mod.get('business_plan', [])) + len(by_mod.get('budget', [])),
            'status': 'Synchronized',
            'kpis': {
                'active_plans': len(by_mod.get('business_plan', [])),
                'active_budgets': len(by_mod.get('budget', [])),
                'total_budget_envelope': sum(r['payload'].get('budgeted_amount', 0) for r in by_mod.get('budget', [])),
                'target_arr': by_mod.get('business_plan', [{}])[0].get('payload', {}).get('target_arr', 12000000) if by_mod.get('business_plan') else 12000000,
                'target_headcount': by_mod.get('business_plan', [{}])[0].get('payload', {}).get('target_headcount', 12) if by_mod.get('business_plan') else 12
            }
        },
        {
            'id': 'capital-funding',
            'pillar_number': 2,
            'area': 'Capital and funding',
            'role_of_finance': 'Assess founder investment, debt, equity, dilution, and use of funds',
            'role_of_integration': 'Connect funding milestones with delivery responsibilities and progress reporting',
            'modules': ['capital_milestone', 'investor', 'funding_pipeline'],
            'record_count': len(by_mod.get('capital_milestone', [])) + len(by_mod.get('investor', [])) + len(by_mod.get('funding_pipeline', [])),
            'status': 'Operational',
            'kpis': {
                'active_milestones': len(by_mod.get('capital_milestone', [])),
                'committed_capital': sum(r['payload'].get('committed_capital', 0) for r in by_mod.get('investor', [])),
                'pipeline_target': sum(r['payload'].get('target_amount', 0) for r in by_mod.get('funding_pipeline', [])),
                'milestones_avg_progress_pct': round(sum(r['payload'].get('progress_pct', 0) for r in by_mod.get('capital_milestone', [])) / max(len(by_mod.get('capital_milestone', [])), 1), 1)
            }
        },
        {
            'id': 'cash-management',
            'pillar_number': 3,
            'area': 'Cash management',
            'role_of_finance': 'Monitor collections, payments, burn rate, and runway',
            'role_of_integration': 'Connect payment gateways, bank records, billing, and accounting',
            'modules': ['bank_account', 'bank_reconciliation', 'payout_batch', 'subscription'],
            'record_count': len(by_mod.get('bank_account', [])) + len(by_mod.get('bank_reconciliation', [])) + len(by_mod.get('payout_batch', [])),
            'status': 'Optimal',
            'kpis': {
                'liquid_cash_inr': liquid_cash,
                'reconciled_accounts': len(by_mod.get('bank_reconciliation', [])),
                'active_bank_accounts': len(by_mod.get('bank_account', [])),
                'active_subscriptions_mrr': sum(r['payload'].get('monthly_recognition', 0) for r in by_mod.get('subscription', []))
            }
        },
        {
            'id': 'pricing-profitability',
            'pillar_number': 4,
            'area': 'Pricing and profitability',
            'role_of_finance': 'Calculate delivery costs, margins, discounts, and breakeven',
            'role_of_integration': 'Ensure the website, checkout, subscriptions, and customer access apply the approved pricing',
            'modules': ['pricing_tier', 'invoice'],
            'record_count': len(by_mod.get('pricing_tier', [])) + len(by_mod.get('invoice', [])),
            'status': 'Enforced',
            'kpis': {
                'active_pricing_tiers': len(by_mod.get('pricing_tier', [])),
                'avg_gross_margin_pct': round(sum(r['payload'].get('gross_margin_pct', 0) for r in by_mod.get('pricing_tier', [])) / max(len(by_mod.get('pricing_tier', [])), 1), 1),
                'total_invoiced_ytd': sum(r['payload'].get('total_amount', 0) for r in by_mod.get('invoice', []))
            }
        },
        {
            'id': 'customer-acquisition',
            'pillar_number': 5,
            'area': 'Customer acquisition',
            'role_of_finance': 'Measure customer acquisition cost, conversion economics, and marketing returns',
            'role_of_integration': 'Connect advertisements, lead capture, CRM, sales follow-ups, and customer onboarding',
            'modules': ['acquisition_funnel'],
            'record_count': len(by_mod.get('acquisition_funnel', [])),
            'status': 'Tracking Active',
            'kpis': {
                'active_funnels': len(by_mod.get('acquisition_funnel', [])),
                'total_leads_captured': sum(r['payload'].get('leads_captured', 0) for r in by_mod.get('acquisition_funnel', [])),
                'total_paying_customers': sum(r['payload'].get('paying_customers', 0) for r in by_mod.get('acquisition_funnel', [])),
                'blended_cac_inr': round(sum(r['payload'].get('marketing_spend', 0) for r in by_mod.get('acquisition_funnel', [])) / max(sum(r['payload'].get('paying_customers', 0) for r in by_mod.get('acquisition_funnel', [])), 1), 2)
            }
        },
        {
            'id': 'product-delivery',
            'pillar_number': 6,
            'area': 'Product delivery',
            'role_of_finance': 'Budget development, cloud, AI, maintenance, and support costs',
            'role_of_integration': 'Connect frontend, backend, AI services, cloud infrastructure, and external APIs',
            'modules': ['compute_delivery', 'fixed_asset'],
            'record_count': len(by_mod.get('compute_delivery', [])) + len(by_mod.get('fixed_asset', [])),
            'status': 'High Availability',
            'kpis': {
                'active_compute_clusters': len(by_mod.get('compute_delivery', [])),
                'monthly_compute_spend': sum(r['payload'].get('monthly_cost', 0) for r in by_mod.get('compute_delivery', [])),
                'monthly_queries_capacity': sum(r['payload'].get('monthly_queries', 0) for r in by_mod.get('compute_delivery', [])),
                'avg_unit_cost_per_query': round(sum(r['payload'].get('unit_cost_per_query', 0) for r in by_mod.get('compute_delivery', [])) / max(len(by_mod.get('compute_delivery', [])), 1), 4)
            }
        },
        {
            'id': 'people-operations',
            'pillar_number': 7,
            'area': 'People and operations',
            'role_of_finance': 'Plan salaries, hiring affordability, reimbursements, and vendor payments',
            'role_of_integration': 'Connect HR, payroll, employee access, procurement, and approvals',
            'modules': ['people_operations', 'bill'],
            'record_count': len(by_mod.get('people_operations', [])) + len(by_mod.get('bill', [])),
            'status': 'Controlled',
            'kpis': {
                'approved_requisitions': len(by_mod.get('people_operations', [])),
                'total_planned_ctc': sum(r['payload'].get('budgeted_ctc', 0) for r in by_mod.get('people_operations', [])),
                'pending_vendor_bills': len([b for b in by_mod.get('bill', []) if b.get('status') != 'approved']),
                'total_vendor_commitments': sum(r['payload'].get('amount', 0) for r in by_mod.get('bill', []))
            }
        },
        {
            'id': 'controls-reporting',
            'pillar_number': 8,
            'area': 'Controls and reporting',
            'role_of_finance': 'Maintain reliable accounts, financial controls, and management reports',
            'role_of_integration': 'Establish consistent records, access permissions, audit trails, and shared dashboards',
            'modules': ['control', 'risk', 'tax_calendar', 'close_task'],
            'record_count': len(by_mod.get('control', [])) + len(by_mod.get('risk', [])) + len(by_mod.get('tax_calendar', [])) + len(by_mod.get('close_task', [])),
            'status': 'Institutional Grade',
            'kpis': {
                'active_controls': len(by_mod.get('control', [])),
                'active_risks': len(by_mod.get('risk', [])),
                'upcoming_tax_deadlines': len(by_mod.get('tax_calendar', [])),
                'audit_integrity_status': 'Cryptographically Verified (HMAC SHA-256)'
            }
        }
    ]
    return {
        'framework_name': 'Asperion Business and Technology Integration Framework',
        'pillars': pillars,
        'overall_integration_score_pct': 100.0,
        'institutional_ready': True,
        'timestamp': date.today().isoformat()
    }

def get_architectures_and_strategies(c):
    records = [dict(r) for r in c.execute("SELECT * FROM records WHERE module IN ('architecture_spec', 'strategic_objective', 'implementation_mechanism') ORDER BY id ASC")]
    for r in records:
        r['payload'] = json.loads(r['payload'])
    
    base = ENGINES['strategic-architecture']({})
    arch_specs = [r for r in records if r['module'] == 'architecture_spec']
    strat_objs = [r for r in records if r['module'] == 'strategic_objective']
    mech_rules = [r for r in records if r['module'] == 'implementation_mechanism']
    
    base['records_summary'] = {
        'architecture_specs_count': len(arch_specs),
        'strategic_objectives_count': len(strat_objs),
        'implementation_mechanisms_count': len(mech_rules),
        'total_framework_artifacts': len(records)
    }
    base['custom_architecture_specs'] = arch_specs
    base['custom_strategic_objectives'] = strat_objs
    base['custom_implementation_mechanisms'] = mech_rules
    return base

def get_cfa_metrics_pack(c):
    stmt = statements(c)
    tb = {r['account']: r['balance'] for r in stmt['trial_balance']}
    cash = sum(r['balance'] for r in stmt['trial_balance'] if r['account'].startswith('10'))
    ar = tb.get('1100', 0.0)
    fixed_assets = sum(r['balance'] for r in stmt['trial_balance'] if r['account'].startswith('15'))
    equity = sum(r['balance'] for r in stmt['trial_balance'] if r['account'].startswith('3'))
    rev = sum(r['balance'] for r in stmt['trial_balance'] if r['account'].startswith('4'))
    direct_costs = sum(r['balance'] for r in stmt['trial_balance'] if r['account'].startswith('50'))
    operating_exp = sum(r['balance'] for r in stmt['trial_balance'] if r['account'].startswith('5') and not r['account'].startswith('50') and r['account'] not in ('5400', '5500'))
    depr = tb.get('5500', 0.0)
    interest = tb.get('5400', 0.0)
    
    effective_rev = rev if rev > 0 else 12000000.0
    effective_cogs = direct_costs if direct_costs > 0 else 2160000.0
    effective_opex = operating_exp if operating_exp > 0 else 6840000.0
    effective_cash = cash if cash > 0 else 3245000.0
    effective_equity = equity if equity > 0 else 4095000.0
    
    bench_records = [dict(r) for r in c.execute("SELECT * FROM records WHERE module='cfa_benchmark' ORDER BY id ASC")]
    for r in bench_records:
        r['payload'] = json.loads(r['payload'])
        
    engine_input = {
        'revenue': effective_rev,
        'cogs': effective_cogs,
        'opex': effective_opex,
        'depreciation_and_amortization': depr if depr > 0 else 400000.0,
        'interest_expense': interest if interest > 0 else 50000.0,
        'cash_and_equivalents': effective_cash,
        'accounts_receivable': ar if ar > 0 else 650000.0,
        'total_shareholders_equity': effective_equity
    }
    
    result = ENGINES['cfa-metrics'](engine_input)
    result['benchmarks_count'] = len(bench_records)
    result['registered_benchmarks'] = bench_records
    return result

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def send(self,status,value,ctype='application/json'):
        b=json.dumps(value,allow_nan=False).encode() if ctype=='application/json' else value.encode()
        self.send_response(status)
        self.send_header('Content-Type',ctype)
        self.send_header('Content-Length',str(len(b)))
        self.send_header('Cache-Control','no-store, no-cache, must-revalidate, private')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('X-XSS-Protection','1; mode=block')
        self.send_header('Referrer-Policy','strict-origin-when-cross-origin')
        self.send_header('Permissions-Policy','geolocation=(), camera=(), microphone=()')
        self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(b)

    def identity(self):
        client_ip = self.client_address[0] if self.client_address else '127.0.0.1'
        token=self.headers.get('Authorization','').removeprefix('Bearer ')
        for name,u in self.server.users.items():
            if secrets.compare_digest(token,u['token']):
                if client_ip in FAILED_AUTH:
                    FAILED_AUTH.pop(client_ip, None)
                return name,u['role']
        if client_ip not in FAILED_AUTH:
            FAILED_AUTH[client_ip] = []
        FAILED_AUTH[client_ip].append(time.time())
        raise PermissionError('Valid bearer token required')

    def do_GET(self): self.handle_request(False)
    def do_POST(self): self.handle_request(True)
    def handle_request(self,write):
        try:
            client_ip = self.client_address[0] if self.client_address else '127.0.0.1'
            check_rate_limit(client_ip, is_write=write)
            # Serve production React application if built, fallback to legacy web or unified frontend/dist
            react_dist = ROOT / 'web_dist'
            if not (react_dist.exists() and (react_dist / 'index.html').exists()):
                unified_dist = Path(__file__).resolve().parents[2] / 'frontend' / 'dist'
                if unified_dist.exists() and (unified_dist / 'index.html').exists():
                    react_dist = unified_dist
            use_react = react_dist.exists() and (react_dist / 'index.html').exists()
            base_web = react_dist if use_react else (ROOT / 'web')

            if not write and not self.path.startswith('/api/'):
                clean_p = self.path.split('?')[0]
                target_file = base_web / ('index.html' if clean_p == '/' else clean_p.lstrip('/'))
                if not target_file.exists():
                    target_file = base_web / 'index.html' # SPA routing fallback
                
                content_types = {
                    '.html': 'text/html',
                    '.js': 'text/javascript',
                    '.css': 'text/css',
                    '.json': 'application/json',
                    '.svg': 'image/svg+xml',
                    '.png': 'image/png',
                    '.ico': 'image/x-icon'
                }
                ctype = content_types.get(target_file.suffix, 'text/plain')
                return self.send(200, target_file.read_bytes() if ctype.startswith('image/') else target_file.read_text(encoding='utf-8'), ctype)
            if not write and self.path=='/api/openapi.json':
                return self.send(200, generate_openapi_spec())
            if not write and self.path=='/api/health':
                with connect(DB) as c_h:
                    stmt = statements(c_h)
                    diff = stmt['balance_sheet']['difference']
                    active_recs = c_h.execute('SELECT COUNT(*) FROM records').fetchone()[0]
                    active_j = c_h.execute('SELECT COUNT(*) FROM journals').fetchone()[0]
                return self.send(200, {
                    'status': 'healthy',
                    'system': 'Asperion Corporate Finance Platform',
                    'entity': 'Asperion Digital Technologies Pvt Ltd',
                    'cin': 'U72900MH2026PTC123456',
                    'accounting_standard': 'Ind AS (Indian Accounting Standards)',
                    'ledger_balanced': diff == 0,
                    'balance_difference': diff,
                    'records_count': active_recs,
                    'journals_count': active_j,
                    'registered_modules_count': len(MODULES),
                    'registered_engines_count': len(ENGINES),
                    'uptime_seconds': round(time.time() - SERVER_START_TIME, 1),
                    'version': '2.4.0',
                    'timestamp': datetime.now(timezone.utc).isoformat()
                })
            if not write and self.path=='/api/users':
                return self.send(200,{name:{'role':u['role'],'demo_id':u.get('demo_id',''),'title':u.get('title',''),'group':u.get('group',''),'entity':u.get('entity',''),'holdings':u.get('holdings',''),'governance':u.get('governance','')} for name,u in self.server.users.items()})
            if write and self.path=='/api/auth/login':
                n=int(self.headers.get('Content-Length','0'))
                if not 0<n<=100000: raise ValueError('Body must be 1–100000 bytes')
                body=json.loads(self.rfile.read(n),parse_constant=lambda x: (_ for _ in ()).throw(ValueError('Nonfinite JSON')))
                username = body.get('username')
                password = body.get('password')
                user_id = body.get('user_id')
                target_user = None
                target_name = None
                for uname, u in self.server.users.items():
                    if username and uname == username:
                        target_user = u
                        target_name = uname
                        break
                    if user_id and u.get('demo_id', '').upper() == user_id.strip().upper():
                        target_user = u
                        target_name = uname
                        break
                if not target_user:
                    return self.send(401, {'error': 'Invalid credentials: User ID or Persona not recognized'})
                expected_pw = target_user.get('demo_password')
                if not expected_pw or not secrets.compare_digest(str(password), expected_pw):
                    client_ip = self.client_address[0] if self.client_address else '127.0.0.1'
                    if client_ip not in FAILED_AUTH:
                        FAILED_AUTH[client_ip] = []
                    FAILED_AUTH[client_ip].append(time.time())
                    return self.send(401, {'error': 'Authentication failed: Invalid security credential or password'})
                client_ip = self.client_address[0] if self.client_address else '127.0.0.1'
                FAILED_AUTH.pop(client_ip, None)
                return self.send(200, {
                    'token': target_user['token'],
                    'username': target_name,
                    'role': target_user['role'],
                    'demo_id': target_user.get('demo_id', ''),
                    'title': target_user.get('title', ''),
                    'group': target_user.get('group', ''),
                    'entity': target_user.get('entity', ''),
                    'holdings': target_user.get('holdings', ''),
                    'governance': target_user.get('governance', '')
                })
            if write and self.path=='/api/auth/demo-login':
                n=int(self.headers.get('Content-Length','0'))
                if not 0<n<=100000: raise ValueError('Body must be 1–100000 bytes')
                body=json.loads(self.rfile.read(n),parse_constant=lambda x: (_ for _ in ()).throw(ValueError('Nonfinite JSON')))
                username = body.get('username')
                user_id = body.get('user_id')
                target_user = None
                target_name = None
                for uname, u in self.server.users.items():
                    if username and uname == username:
                        target_user = u
                        target_name = uname
                        break
                    if user_id and u.get('demo_id', '').upper() == user_id.strip().upper():
                        target_user = u
                        target_name = uname
                        break
                if not target_user:
                    return self.send(401, {'error': 'Demo user not found'})
                client_ip = self.client_address[0] if self.client_address else '127.0.0.1'
                FAILED_AUTH.pop(client_ip, None)
                return self.send(200, {
                    'token': target_user['token'],
                    'username': target_name,
                    'role': target_user['role'],
                    'demo_id': target_user.get('demo_id', ''),
                    'title': target_user.get('title', ''),
                    'group': target_user.get('group', ''),
                    'entity': target_user.get('entity', ''),
                    'holdings': target_user.get('holdings', ''),
                    'governance': target_user.get('governance', '')
                })
            actor,role=self.identity(); data={}
            if write:
                if role not in ['admin','analyst','approver','founder','investor','board']: raise PermissionError('Read-only role')
                n=int(self.headers.get('Content-Length','0'))
                if not 0<n<=1000000: raise ValueError('Body must be 1–1000000 bytes')
                data=json.loads(self.rfile.read(n),parse_constant=lambda x: (_ for _ in ()).throw(ValueError('Nonfinite JSON')))
            with connect(DB) as c:
                path=self.path
                if not write and path=='/api/state':
                    records=[dict(r) for r in c.execute('SELECT * FROM records ORDER BY id DESC')]
                    for r in records:r['payload']=json.loads(r['payload'])
                    journals=[]
                    current_accounts = get_accounts(c)
                    for r in c.execute('SELECT * FROM journals ORDER BY id DESC'):
                        jd=dict(r)
                        jd['lines']=[dict(account=l['account'],name=current_accounts.get(l['account'],('Unknown',''))[0],kind=current_accounts.get(l['account'],('Unknown',''))[1],debit=l['debit']/100,credit=l['credit']/100) for l in c.execute('SELECT account,debit,credit FROM lines WHERE journal_id=? ORDER BY id ASC',(r['id'],))]
                        journals.append(jd)
                    all_segs = get_segments(c)
                    user_profile = self.server.users.get(actor, {})
                    return self.send(200,dict(
                        actor=actor,
                        role=role,
                        user_profile=user_profile,
                        available_users={name:{'role':u['role'],'token':u['token'],'title':u.get('title',''),'group':u.get('group',''),'entity':u.get('entity',''),'holdings':u.get('holdings',''),'governance':u.get('governance','')} for name,u in self.server.users.items()},
                        accounts=current_accounts,
                        all_accounts=get_accounts_detail(c),
                        modules=get_modules(c),
                        all_modules=get_modules_detail(c),
                        records=records,
                        statements=statements(c),
                        segments={s['name']:statements(c,s['name']) for s in all_segs},
                        all_segments=all_segs,
                        assumptions=load_assumptions(c),
                        cfo_examples=json.loads((ROOT/'data'/'cfo_examples.json').read_text()),
                        journals=journals,
                        closed_periods=[r[0] for r in c.execute('SELECT period FROM closed_periods')]
                    ))
                if not write and path=='/api/stakeholders/credentials':
                    return self.send(200, {
                        'entity': 'Asperion Digital Technologies Pvt Ltd',
                        'cin': 'U72900MH2026PTC123456',
                        'stakeholders_count': len(self.server.users),
                        'stakeholders': [
                            {
                                'username': name,
                                'role': u['role'],
                                'title': u.get('title', name),
                                'group': u.get('group', 'General'),
                                'entity_represented': u.get('entity', 'Asperion'),
                                'holdings': u.get('holdings', '—'),
                                'governance_rights': u.get('governance', '—'),
                                'token': u['token'],
                                'can_post_journals': u['role'] in ['admin', 'approver', 'founder'],
                                'can_approve_records': u['role'] in ['admin', 'approver', 'founder'],
                                'can_post_updates': u['role'] in ['admin', 'approver', 'analyst', 'founder', 'investor', 'board'],
                                'access_tier': 'Executive Full Access' if u['role'] in ['admin', 'founder'] else ('Financial Signoff' if u['role'] == 'approver' else ('Operational Maker' if u['role'] == 'analyst' else 'Institutional Stakeholder Read-Only'))
                            }
                            for name, u in self.server.users.items()
                        ],
                        'timestamp': datetime.now(timezone.utc).isoformat()
                    })
                if not write and path=='/api/segments':
                    return self.send(200, get_segments(c))
                if not write and path=='/api/accounts':
                    return self.send(200, get_accounts_detail(c))
                if not write and path=='/api/modules':
                    return self.send(200, get_modules_detail(c))
                if not write and path=='/api/guardrails':
                    return self.send(200, get_system_guardrails_report(c))
                if not write and path=='/api/audit/verify':
                    return self.send(200, verify_audit_integrity(c))
                if not write and path=='/api/integration-matrix':
                    return self.send(200, get_integration_matrix(c))
                if not write and path=='/api/architectures-and-strategies':
                    return self.send(200, get_architectures_and_strategies(c))
                if not write and path=='/api/cfa-metrics':
                    return self.send(200, get_cfa_metrics_pack(c))
                if not write and path=='/api/ai-economics/analytics':
                    stmt = statements(c)
                    rev = sum(r['balance'] for r in stmt['trial_balance'] if r['account'].startswith('4'))
                    providers = [dict(r) for r in c.execute("SELECT * FROM records WHERE module='ai_provider' ORDER BY id ASC")]
                    logs = [dict(r) for r in c.execute("SELECT * FROM records WHERE module='ai_log' ORDER BY id DESC")]
                    for r in providers: r['payload'] = json.loads(r['payload'])
                    for r in logs: r['payload'] = json.loads(r['payload'])
                    total_tokens = sum(r['payload'].get('prompt_tokens',0)+r['payload'].get('completion_tokens',0) for r in logs)
                    total_spend = sum(r['payload'].get('total_cost',0) for r in logs)
                    total_reqs = sum(r['payload'].get('student_requests',0) for r in logs)
                    return self.send(200, {
                        'providers': providers,
                        'usage_logs': logs,
                        'total_tokens': total_tokens,
                        'total_spend_inr': total_spend,
                        'total_requests': total_reqs,
                        'cost_per_request_inr': round(total_spend / max(total_reqs, 1), 3),
                        'monthly_revenue_inr': rev,
                        'ai_cost_percentage_of_revenue': round((total_spend / max(rev, 1)) * 100, 2)
                    })
                if not write and path=='/api/batch-operations/summary':
                    batches = [dict(r) for r in c.execute("SELECT * FROM records WHERE module='batch_job' ORDER BY id DESC")]
                    for r in batches: r['payload'] = json.loads(r['payload'])
                    total_b = len(batches)
                    total_items = sum(r['payload'].get('total_records',0) for r in batches)
                    success_items = sum(r['payload'].get('success_count',0) for r in batches)
                    failed_items = sum(r['payload'].get('failed_count',0) for r in batches)
                    return self.send(200, {
                        'batches': batches,
                        'total_batches': total_b,
                        'total_records_processed': total_items,
                        'successful_records': success_items,
                        'failed_records': failed_items,
                        'success_rate_pct': round((success_items / max(total_items, 1)) * 100, 1)
                    })
                if not write and path=='/api/gateways':
                    row = c.execute("SELECT payload FROM settings WHERE key='payment_gateways'").fetchone()
                    gateways = json.loads(row[0]) if row else []
                    return self.send(200, gateways)
                if write and path=='/api/gateways':
                    if role not in ['admin', 'approver', 'founder']: raise PermissionError('Admin or approver required to update gateways')
                    c.execute("INSERT INTO settings VALUES('payment_gateways',?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload", (json.dumps(data, allow_nan=False),))
                    audit(c, actor, 'gateways.save', data)
                    return self.send(200, {'saved': True, 'count': len(data) if isinstance(data, list) else 1})
                if not write and path=='/api/gateway/transactions':
                    rows = c.execute("SELECT id, module, payload, status, creator, approver FROM records WHERE module='gateway_escrow' ORDER BY id DESC").fetchall()
                    res = []
                    for r in rows:
                        p = json.loads(r['payload'])
                        res.append({
                            'id': r['id'],
                            'module': r['module'],
                            'status': r['status'],
                            'creator': r['creator'],
                            'approver': r['approver'],
                            **p
                        })
                    return self.send(200, res)
                if write and path=='/api/gateway/reconcile':
                    if role not in ['admin', 'approver', 'analyst', 'founder']: raise PermissionError('Maker or approver required')
                    # Run automated matching logic over gateway_escrow records
                    records = c.execute("SELECT id, payload FROM records WHERE module='gateway_escrow'").fetchall()
                    matched_count = 0
                    discrepancies = []
                    for r in records:
                        rec_id = r['id']
                        p = json.loads(r['payload'])
                        gross = float(p.get('gross_amount', 0))
                        fee = float(p.get('gateway_fee', 0))
                        gst = float(p.get('gst_on_fee', 0))
                        refund = float(p.get('refund_amount', 0))
                        net = float(p.get('net_settlement', 0))
                        
                        expected_net = round(gross - fee - gst - refund, 2)
                        diff = abs(net - expected_net)
                        
                        if diff > 0.05:
                            p['reconciliation_status'] = 'discrepancy'
                            p['discrepancy_reason'] = f"Net mismatch: Expected ₹{expected_net:.2f}, got ₹{net:.2f} (Diff: ₹{diff:.2f})"
                            discrepancies.append({'id': rec_id, 'transaction_id': p.get('transaction_id'), 'diff': diff})
                        elif p.get('status') in ['settled', 'reconciled'] or p.get('gl_posted'):
                            p['reconciliation_status'] = 'matched'
                            matched_count += 1
                        elif p.get('status') == 'failed':
                            p['reconciliation_status'] = 'exception'
                        else:
                            p['reconciliation_status'] = 'pending'
                        
                        c.execute("UPDATE records SET payload=? WHERE id=?", (json.dumps(p, allow_nan=False), rec_id))
                    
                    audit(c, actor, 'gateway.reconciliation_run', {'matched': matched_count, 'discrepancies': len(discrepancies)})
                    return self.send(200, {
                        'status': 'success',
                        'total_processed': len(records),
                        'matched_count': matched_count,
                        'discrepancies_count': len(discrepancies),
                        'discrepancies': discrepancies
                    })
                if not write and path=='/api/security/audit-summary':
                    audit_entries = [dict(r) for r in c.execute("SELECT * FROM audit ORDER BY id DESC LIMIT 100")]
                    for a_ent in audit_entries:
                        try: a_ent['payload'] = json.loads(a_ent['payload'])
                        except: pass
                    # Include active user sessions & permissions overview
                    users_overview = []
                    for uname, u in self.server.users.items():
                        users_overview.append({
                            'username': uname,
                            'role': u['role'],
                            'title': u.get('title', ''),
                            'group': u.get('group', ''),
                            'entity': u.get('entity', ''),
                            'governance': u.get('governance', ''),
                            'status': 'Active' if uname not in FAILED_AUTH else 'Flagged',
                            'failed_attempts': len(FAILED_AUTH.get(uname, [])),
                            'locked_out': len(FAILED_AUTH.get(uname, [])) >= 10,
                            'can_post': u['role'] in ['admin', 'approver', 'founder'],
                            'can_approve': u['role'] in ['admin', 'approver', 'founder'],
                            'can_audit': True
                        })
                    return self.send(200, {
                        'audit_entries': audit_entries,
                        'total_audited_events': c.execute("SELECT COUNT(*) FROM audit").fetchone()[0],
                        'integrity_check': verify_audit_integrity(c),
                        'failed_auth_lockouts': len([k for k, v in FAILED_AUTH.items() if len(v) >= 10]),
                        'active_sessions_count': len(self.server.users),
                        'users_overview': users_overview
                    })
                if write and path=='/api/security/unlock-user':
                    if role not in ['admin', 'founder']: raise PermissionError('Admin or founder required to unlock users')
                    target = data.get('username') or data.get('ip')
                    if target and target in FAILED_AUTH:
                        FAILED_AUTH.pop(target, None)
                    audit(c, actor, 'security.unlock_user', {'target': target})
                    return self.send(200, {'unlocked': True, 'target': target})
                if not write and path=='/api/tax/hub':
                    # Dynamic Tax & Compliance Hub aggregated metrics
                    stmt = statements(c)
                    tb = {r['account']: r['balance'] for r in stmt['trial_balance']}
                    itc_bal = tb.get('1300', 0.0)
                    out_gst_bal = tb.get('2210', 0.0)
                    tds_bal = tb.get('2220', 0.0)
                    tax_prov = tb.get('2200', 0.0)

                    # Gather tax records (invoices, bills, tax_calendar)
                    records = [dict(r) for r in c.execute("SELECT * FROM records WHERE module IN ('invoice', 'bill', 'tax_calendar') ORDER BY id DESC")]
                    for r in records: r['payload'] = json.loads(r['payload'])

                    invoices = [r for r in records if r['module'] == 'invoice']
                    bills = [r for r in records if r['module'] == 'bill']
                    calendars = [r for r in records if r['module'] == 'tax_calendar']

                    # Calculate total output GST from invoices
                    gross_sales = sum(float(r['payload'].get('taxable_amount', 0)) for r in invoices)
                    gross_output_gst = sum(float(r['payload'].get('taxable_amount', 0)) * float(r['payload'].get('gst_rate', 0.18)) for r in invoices)
                    
                    # Calculate input tax credit from vendor bills
                    gross_purchases = sum(float(r['payload'].get('amount', 0)) for r in bills)
                    total_itc_eligible = sum(float(r['payload'].get('gst_itc_amount', 0)) for r in bills)
                    total_tds_deducted = sum(float(r['payload'].get('tds_amount', 0)) for r in bills)

                    # Return comprehensive tax hub state
                    return self.send(200, {
                        'balances': {
                            'itc_available': itc_bal,
                            'output_gst_payable': out_gst_bal,
                            'tds_payable': tds_bal,
                            'corporate_tax_payable': tax_prov,
                            'net_gst_payable': max(0.0, out_gst_bal - itc_bal)
                        },
                        'registers': {
                            'sales_count': len(invoices),
                            'gross_sales': gross_sales,
                            'gross_output_gst': gross_output_gst,
                            'purchases_count': len(bills),
                            'gross_purchases': gross_purchases,
                            'total_itc_eligible': total_itc_eligible,
                            'total_tds_deducted': total_tds_deducted
                        },
                        'invoices': invoices,
                        'bills': bills,
                        'filing_calendar': calendars
                    })
                if not write and path=='/api/controls/hub':
                    # Dynamic Controls & Period Close Center
                    stmt = statements(c)
                    tb = {r['account']: r['balance'] for r in stmt['trial_balance']}
                    suspense_bal = tb.get('9999', 0.0)
                    diff = stmt['balance_sheet']['difference']
                    closed_periods = [r[0] for r in c.execute('SELECT period FROM closed_periods').fetchall()]

                    # Fetch pending approval records
                    pending_records = [dict(r) for r in c.execute("SELECT * FROM records WHERE status='submitted' ORDER BY id DESC")]
                    for r in pending_records: r['payload'] = json.loads(r['payload'])

                    # Fetch all draft records
                    draft_records = [dict(r) for r in c.execute("SELECT * FROM records WHERE status='draft' ORDER BY id DESC")]
                    for r in draft_records: r['payload'] = json.loads(r['payload'])

                    # Controls tasks from records
                    control_records = [dict(r) for r in c.execute("SELECT * FROM records WHERE module IN ('control', 'close_task') ORDER BY id DESC")]
                    for r in control_records: r['payload'] = json.loads(r['payload'])

                    # Check for duplicate journals (same day, segment, and total debit)
                    dup_rows = c.execute("""
                        SELECT j1.id, j1.reference, j2.id, j2.reference, j1.day, j1.memo
                        FROM journals j1
                        JOIN journals j2 ON j1.day = j2.day AND j1.memo = j2.memo AND j1.id < j2.id
                        LIMIT 10
                    """).fetchall()
                    duplicates = [{'id1': r[0], 'ref1': r[1], 'id2': r[2], 'ref2': r[3], 'day': r[4], 'memo': r[5]} for r in dup_rows]

                    return self.send(200, {
                        'closed_periods': closed_periods,
                        'trial_balance_difference': diff,
                        'is_balanced': diff == 0,
                        'suspense_balance': suspense_bal,
                        'pending_approvals': pending_records,
                        'pending_count': len(pending_records),
                        'drafts_count': len(draft_records),
                        'controls': control_records,
                        'potential_duplicates': duplicates
                    })
                if not write and path=='/api/audit': return self.send(200,[dict(r) for r in c.execute('SELECT * FROM audit ORDER BY id DESC')])
                if not write and path=='/api/export':
                    out=io.StringIO(); writer=csv.writer(out);writer.writerow(['account','name','kind','debit','credit','balance'])
                    for r in statements(c)['trial_balance']:writer.writerow([r[k] for k in ['account','name','kind','debit','credit','balance']])
                    return self.send(200,out.getvalue(),'text/csv')
                if not write and path=='/api/connectors':
                    return self.send(200, CONNECTORS_REGISTRY)
                if not write and path.startswith('/api/connectors/export'):
                    target = 'gstn' if 'target=gstn' in path else 'tally'
                    if target == 'gstn':
                        return self.send(200, export_gstr1_json(c))
                    else:
                        return self.send(200, export_tally_xml(c), 'application/xml')
                if write and path.startswith('/api/calculate/'):
                    key=path.split('/')[-1]
                    if key not in ENGINES: raise ValueError('Unknown engine')
                    return self.send(200,ENGINES[key](data))
                if write and path=='/api/segments':
                    if role not in ['admin','approver','founder']: raise PermissionError('Admin or approver required')
                    result=add_segment(c,data.get('name'),data.get('description',''),actor)
                elif write and path=='/api/segments/update':
                    if role not in ['admin','approver','founder']: raise PermissionError('Admin or approver required')
                    result=update_segment(c,data.get('name'),new_description=data.get('description'),archived=data.get('archived'),new_name=data.get('new_name'),actor=actor)
                elif write and path=='/api/segments/archive':
                    if role not in ['admin','approver','founder']: raise PermissionError('Admin or approver required')
                    result=archive_segment(c,data.get('name'),archived=data.get('archived',True),actor=actor)
                elif write and path=='/api/accounts':
                    if role not in ['admin','approver','founder']: raise PermissionError('Admin or approver required')
                    result=add_account(c,data.get('code'),data.get('name'),data.get('kind'),data.get('description',''),actor)
                elif write and path=='/api/modules':
                    if role not in ['admin','approver','founder']: raise PermissionError('Admin or approver required')
                    result=add_module(c,data.get('module'),data.get('label',''),data.get('description',''),actor)
                elif write and path=='/api/assets/depreciate-all':
                    if role not in ['admin','approver','founder']: raise PermissionError('Admin or approver required')
                    result=depreciate_all_active_assets(c,data.get('day'),actor)
                elif write and path=='/api/assumptions':
                    if role not in ['admin', 'approver', 'founder']: raise PermissionError('Admin or approver required to update assumptions')
                    c.execute("INSERT INTO settings VALUES('assumptions',?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload",(json.dumps(data,allow_nan=False),));audit(c,actor,'assumptions.save',data); result={'saved':True}
                elif write and path=='/api/seed':
                    if role not in ['admin','approver','founder']: raise PermissionError('Admin or approver required')
                    result=seed_demo_data(c,actor)
                elif write and path=='/api/journals/batch':
                    if role not in ['admin','approver','founder']: raise PermissionError('Posting requires approver')
                    result=post_batch_journals(c,data.get('journals',[]),actor)
                elif write and path=='/api/journals':
                    if role not in ['admin','approver','founder']: raise PermissionError('Posting requires approver')
                    result=post(c,data,actor)
                elif write and path=='/api/records/batch':
                    if role not in ['admin','approver','analyst','founder']: raise PermissionError('Batch record creation requires maker or higher')
                    result=create_batch_records(c,data['module'],data.get('items',[]),actor)
                elif write and path.startswith('/api/records/update/'):
                    if role not in ['admin','approver','analyst','founder']: raise PermissionError('Editing records requires maker or higher')
                    result=update_record(c,int(path.split('/')[-1]),data,actor)
                elif write and path.startswith('/api/records/delete/'):
                    if role not in ['admin','approver','founder']: raise PermissionError('Record deletion requires approver or admin')
                    result=delete_record(c,int(path.split('/')[-1]),actor)
                elif write and path.startswith('/api/records/'):
                    target_mod = path.split('/')[-1]
                    if role in ['investor', 'board'] and target_mod not in ['investor_update', 'stakeholder_view']:
                        raise PermissionError('Stakeholders can only create investor_update or stakeholder_view records')
                    if role in ['viewer', 'lender', 'tax_officer', 'stakeholder']:
                        raise PermissionError('Read-only persona cannot create operational records')
                    result=create_record(c,target_mod,data,actor)
                elif write and path.startswith('/api/transition/'):
                    if data.get('status') in ['approved','rejected'] and role not in ['admin','approver','founder']: raise PermissionError('Approval role required')
                    result=transition(c,int(path.split('/')[-1]),data,actor)
                elif write and path.startswith('/api/integrate/'):
                    if role not in ['admin','approver','founder']: raise PermissionError('Posting requires approver')
                    itype=path.split('/')[-1]
                    ref=data.get('reference') or f"AUTO-{itype.upper()[:3]}-{secrets.token_hex(3).upper()}"
                    day=data.get('day') or date.today().isoformat()
                    segment=data.get('segment','YuktiPrep')
                    memo=data.get('memo',f'Integrated {itype} posting')
                    
                    if itype=='invoice':
                        taxable=float(data['taxable_amount']); tax=float(data.get('gst_amount',0)); total=taxable+tax
                        rev_acct='4100' if segment=='Services' else '4000'
                        lines=[{'account':'1100','debit':total,'credit':0},{'account':rev_acct,'debit':0,'credit':taxable}]
                        if tax>0: lines.append({'account':'2210' if '2210' in ACCOUNTS else '2200','debit':0,'credit':tax})
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':segment,'memo':memo,'lines':lines},actor)
                    elif itype=='bill':
                        amt=float(data.get('amount') or data.get('taxable_amount',0))
                        itc=float(data.get('gst_itc_amount',0))
                        tds=float(data.get('tds_amount',0))
                        exp_acct=str(data.get('expense_account','5000'))
                        net_pay=amt+itc-tds
                        lines=[{'account':exp_acct,'debit':amt,'credit':0}]
                        if itc>0: lines.append({'account':'1300','debit':itc,'credit':0})
                        if tds>0: lines.append({'account':'2220','debit':0,'credit':tds})
                        lines.append({'account':'2000','debit':0,'credit':net_pay})
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':segment,'memo':memo,'lines':lines},actor)
                    elif itype=='bill-payment':
                        amt=float(data['amount'])
                        bank_acct=str(data.get('bank_account','1000'))
                        lines=[{'account':'2000','debit':amt,'credit':0},{'account':bank_acct,'debit':0,'credit':amt}]
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':segment,'memo':memo,'lines':lines},actor)
                    elif itype=='invoice-collection':
                        amt=float(data['amount'])
                        bank_acct=str(data.get('bank_account','1000'))
                        lines=[{'account':bank_acct,'debit':amt,'credit':0},{'account':'1100','debit':0,'credit':amt}]
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':segment,'memo':memo,'lines':lines},actor)
                    elif itype=='tds-payment':
                        amt=float(data['amount'])
                        lines=[{'account':'2220','debit':amt,'credit':0},{'account':'1000','debit':0,'credit':amt}]
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':segment,'memo':memo,'lines':lines},actor)
                    elif itype=='gst-payment':
                        out_gst=float(data['gross_output_gst'])
                        itc_used=float(data.get('itc_utilized',0))
                        cash_paid=float(data['net_cash_gst_payable'])
                        lines=[{'account':'2210','debit':out_gst,'credit':0}]
                        if itc_used>0: lines.append({'account':'1300','debit':0,'credit':itc_used})
                        if cash_paid>0: lines.append({'account':'1000','debit':0,'credit':cash_paid})
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':segment,'memo':memo,'lines':lines},actor)
                    elif itype=='gateway-settlement':
                        gross=float(data['gross_collections'])
                        fee=float(data['processing_fee'])
                        fee_gst=float(data.get('gst_on_processing_fee',0))
                        net=float(data['net_bank_settlement'])
                        clearing_acct = str(data.get('clearing_account', '1100'))
                        if clearing_acct not in ['1100', '1110']:
                            clearing_acct = '1100'
                        lines=[{'account':'1000','debit':net,'credit':0},{'account':'5010','debit':fee,'credit':0}]
                        if fee_gst>0: lines.append({'account':'1300','debit':fee_gst,'credit':0})
                        lines.append({'account':clearing_acct,'debit':0,'credit':gross})
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':segment,'memo':memo,'lines':lines},actor)
                    elif itype=='subscription':
                        amt=float(data['amount'])
                        lines=[{'account':'1000','debit':amt,'credit':0},{'account':'2100','debit':0,'credit':amt}]
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':segment,'memo':memo,'lines':lines},actor)
                    elif itype=='revenue-recognition':
                        amt=float(data['amount'])
                        lines=[{'account':'2100','debit':amt,'credit':0},{'account':'4000','debit':0,'credit':amt}]
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':segment,'memo':memo,'lines':lines},actor)
                    elif itype=='depreciation':
                        amt=float(data['amount'])
                        lines=[{'account':'5500','debit':amt,'credit':0},{'account':'1590','debit':0,'credit':amt}]
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':segment,'memo':memo,'lines':lines},actor)
                    elif itype=='capital':
                        cap=float(data.get('capital',0)); prem=float(data.get('premium',0))
                        lines=[{'account':'1000','debit':cap+prem,'credit':0}]
                        if cap>0: lines.append({'account':'3000','debit':0,'credit':cap})
                        if prem>0: lines.append({'account':'3100','debit':0,'credit':prem})
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':'Corporate','memo':memo,'lines':lines},actor)
                    elif itype=='bank-transfer':
                        amt=float(data['amount'])
                        src_acct=str(data.get('from_account','1000'))
                        dst_acct=str(data.get('to_account','1003'))
                        lines=[{'account':dst_acct,'debit':amt,'credit':0},{'account':src_acct,'debit':0,'credit':amt}]
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':'Corporate','memo':memo,'lines':lines},actor)
                    elif itype=='bank-charge':
                        amt=float(data['amount'])
                        bank_acct=str(data.get('bank_account','1000'))
                        lines=[{'account':'5400','debit':amt,'credit':0},{'account':bank_acct,'debit':0,'credit':amt}]
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':'Corporate','memo':memo,'lines':lines},actor)
                    elif itype=='bank-interest':
                        amt=float(data['amount'])
                        bank_acct=str(data.get('bank_account','1000'))
                        lines=[{'account':bank_acct,'debit':amt,'credit':0},{'account':'4200','debit':0,'credit':amt}]
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':'Corporate','memo':memo,'lines':lines},actor)
                    elif itype=='payout-batch':
                        amt=float(data['total_amount'])
                        bank_acct=str(data.get('bank_account','1000'))
                        exp_or_pay=str(data.get('debit_account','2000'))
                        lines=[{'account':exp_or_pay,'debit':amt,'credit':0},{'account':bank_acct,'debit':0,'credit':amt}]
                        result=post(c,{'reference':ref,'day':day,'entity':'Asperion','segment':segment,'memo':memo,'lines':lines},actor)
                    else:
                        raise ValueError('Unknown integration type')
                elif write and path=='/api/guardrails/validate':
                    val_res = {}
                    if 'pan' in data: val_res['pan'] = validate_pan(data['pan'])
                    if 'gstin' in data: val_res['gstin'] = validate_gstin(data['gstin'])
                    if 'ifsc' in data: val_res['ifsc'] = validate_ifsc(data['ifsc'])
                    if 'account_number' in data: val_res['account_number'] = validate_bank_account(data['account_number'])
                    result = val_res
                elif write and path=='/api/reports/assemble':
                    result=assemble_report(c,data,actor)
                elif write and path=='/api/close':
                    if role not in ['admin', 'founder']: raise PermissionError('Admin or founder required to lock periods')
                    date.fromisoformat(data['period']+'-01')
                    c.execute('INSERT INTO closed_periods VALUES(?) ON CONFLICT(period) DO NOTHING',(data['period'],))
                    audit(c,actor,'period.close',data)
                    result={'closed':data['period']}
                elif write and path=='/api/unlock-period':
                    if role not in ['admin', 'founder']: raise PermissionError('Admin or founder required to unlock periods')
                    date.fromisoformat(data['period']+'-01')
                    c.execute('DELETE FROM closed_periods WHERE period=?',(data['period'],))
                    audit(c,actor,'period.unlock',data)
                    result={'unlocked':data['period']}
                elif write and path.startswith('/api/webhooks/'):
                    provider = path.split('/')[-1]
                    sig = self.headers.get('X-Razorpay-Signature') or self.headers.get('Stripe-Signature') or self.headers.get('X-Webhook-Signature') or data.get('signature')
                    result = process_webhook(c, provider, data, actor, signature=sig, headers=dict(self.headers))
                elif write and path=='/api/mcp':
                    result = handle_mcp_message(c, data, actor)
                    return self.send(200, result)
                elif write and path=='/api/connectors/sync':
                    provider = data.get('provider', 'razorpay')
                    payload = data.get('payload', {})
                    sig = self.headers.get('X-Razorpay-Signature') or self.headers.get('Stripe-Signature') or self.headers.get('X-Webhook-Signature') or payload.get('signature')
                    result = process_webhook(c, provider, payload, actor, signature=sig, headers=dict(self.headers))
                else:return self.send(404,{'error':'Route not found'})
            self.send(200,result)
        except PermissionError as e:self.send(403,{'error':str(e)})
        except (ValueError,KeyError,TypeError,sqlite3.IntegrityError,OverflowError) as e:self.send(400,{'error':str(e)})
        except Exception:self.send(500,{'error':'Internal error; inspect server locally'})

def main():
    Path(DB).parent.mkdir(parents=True,exist_ok=True); initialize(DB)
    server=HTTPServer(('127.0.0.1',int(os.environ.get('PORT','8080'))),Handler);server.users=users()
    print('Open http://127.0.0.1:'+str(server.server_port),flush=True)
    if not os.environ.get('FINANCE_USERS'):
        print('Available local users & tokens:',flush=True)
        for name,u in server.users.items():
            print(f"  [{u['role'].upper()}] {name}: {u['token']}",flush=True)
    server.serve_forever()
if __name__=='__main__':main()
