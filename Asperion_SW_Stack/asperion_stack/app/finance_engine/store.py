import sqlite3
import json
import hashlib
import re
from decimal import Decimal, InvalidOperation
from datetime import date, datetime, timezone

ACCOUNTS={
    '1000':('Cash in Bank & Aggregated Reserves','asset'),
    '1001':('HDFC Bank - Primary Current A/c','asset'),
    '1002':('ICICI Bank - Gateway Escrow A/c','asset'),
    '1003':('SBI - Statutory Tax Remittance A/c','asset'),
    '1010':('Treasury Liquid Overnight Yield A/c','asset'),
    '1100':('Trade Receivables','asset'),
    '1110':('Payment Gateway In-Transit','asset'),
    '1200':('Prepayments & Advances','asset'),
    '1300':('GST Input Tax Credit (ITC)','asset'),
    '1500':('Computer Equipment & Hardware','asset'),
    '1590':('Accumulated depreciation','contra_asset'),
    '2000':('Trade Payables (Creditors)','liability'),
    '2100':('Deferred subscription revenue','liability'),
    '2200':('Tax payable (Corporate)','liability'),
    '2210':('Output GST Payable','liability'),
    '2220':('TDS Payable (Section 194J/C/192)','liability'),
    '2230':('PF & ESI Statutory Payable','liability'),
    '2300':('Debt & Borrowings','liability'),
    '3000':('Share capital','equity'),
    '3100':('Share premium','equity'),
    '3200':('Opening reserves','equity'),
    '4000':('Subscription revenue','revenue'),
    '4100':('Services revenue','revenue'),
    '4200':('Bank Interest & Treasury Income','revenue'),
    '5000':('AI and cloud costs','expense'),
    '5010':('Payment gateway charges','expense'),
    '5100':('Salaries & Employee Benefits','expense'),
    '5200':('Marketing & Student Acquisition','expense'),
    '5300':('Administration & Operations','expense'),
    '5310':('Legal & Professional / CA Fees','expense'),
    '5320':('Software & SaaS Subscriptions','expense'),
    '5400':('Interest & Bank Charges','expense'),
    '5500':('Depreciation','expense')
}
MODULES=['budget','invoice','bill','bank_reconciliation','tax_calendar','fixed_asset','funding_pipeline','risk','control','close_task','subscription','cost_allocation','bank_account','investor','investor_update','payout_batch','stakeholder_view','business_plan','capital_milestone','pricing_tier','acquisition_funnel','compute_delivery','people_operations','architecture_spec','strategic_objective','implementation_mechanism','cfa_benchmark','gateway_escrow','ai_provider','ai_log','batch_job','planning_calc','financial_scenario']

DEFAULT_SEGMENTS=[
    {'name':'Corporate','description':'Headquarters, treasury, general administration, executive & statutory operations'},
    {'name':'YuktiPrep','description':'Retail B2C EdTech platform, student test-prep subscriptions & LMS'},
    {'name':'Services','description':'B2B enterprise consulting, bespoke AI model deployment & implementation'},
    {'name':'Asperion AI Studio','description':'Self-serve developer API platform, generative inference tokens & fine-tuning'},
    {'name':'YuktiEnterprise','description':'Higher-ed institutional university licenses, campus ERP integration & LMS contracts'}
]

DEFAULT_MODULES=[
    {'module':'budget','label':'Budget & Variance Control','description':'Budget allocation, departmental envelopes & burn control'},
    {'module':'invoice','label':'Sales Invoicing & AR','description':'GST sales invoices, customer billing & accounts receivable'},
    {'module':'bill','label':'Vendor Bills & AP','description':'Vendor bills, cloud compute expenses & accounts payable'},
    {'module':'bank_reconciliation','label':'Bank Reconciliation','description':'Bank statement clearing & automated ledger balance matching'},
    {'module':'tax_calendar','label':'Tax & Statutory Calendar','description':'GSTR-1, GSTR-3B, TDS 194J/C & Advance tax filing scheduler'},
    {'module':'fixed_asset','label':'Fixed Asset Register','description':'Hardware, servers, ML workstations & Companies Act Schedule II depreciation'},
    {'module':'funding_pipeline','label':'Funding & Capital Pipeline','description':'Venture rounds, investor term sheets & equity capital roadmap'},
    {'module':'risk','label':'Enterprise Risk Matrix','description':'Strategic, operational, liquidity & AI compute risk scoring'},
    {'module':'control','label':'Internal Financial Controls','description':'ICFR controls, maker-checker separation & compliance evidence'},
    {'module':'close_task','label':'Period Close Checklist','description':'Monthly/quarterly financial close milestones & checklists'},
    {'module':'subscription','label':'Subscription Contracts','description':'Recurring SaaS/EdTech institutional licenses & deferred revenue'},
    {'module':'cost_allocation','label':'Cost Allocation Register','description':'Inter-segment and shared infra overhead cost apportionment'},
    {'module':'bank_account','label':'Treasury & Bank Master','description':'HDFC, ICICI, SBI accounts, IFSC codes & real-time balances'},
    {'module':'investor','label':'Investor Cap Table Master','description':'Equity shares, seed CCPS, ESOP pool & stakeholder ownership'},
    {'module':'investor_update','label':'Investor Updates','description':'Quarterly stakeholder letters, growth KPIs & strategic updates'},
    {'module':'payout_batch','label':'Payout & Disbursements Batch','description':'Bulk vendor and payroll disbursements via bank payment gateways'},
    {'module':'stakeholder_view','label':'Stakeholder Analytics Register','description':'Tailored analytics packs for founders, VCs, lenders & tax authorities'},
    {'module':'business_plan','label':'Business Planning & Targets','description':'Translate revenue targets into budgets and connect product, sales, marketing, and operations'},
    {'module':'capital_milestone','label':'Capital Milestones & Delivery','description':'Connect funding tranches with delivery responsibilities, use of funds, and progress reporting'},
    {'module':'pricing_tier','label':'Pricing & Profitability Rules','description':'Delivery costs, contribution margins, discount approval tiers, and breakeven rules'},
    {'module':'acquisition_funnel','label':'Customer Acquisition & Leads','description':'Ad spend, lead capture, CRM funnel economics, and customer onboarding'},
    {'module':'compute_delivery','label':'Product Delivery & AI Compute','description':'GPU inference, cloud infra, external APIs, and latency/spend tracking'},
    {'module':'people_operations','label':'People, Payroll & Operations','description':'Hiring affordability, payroll CTC planning, reimbursements, and procurement gates'},
    {'module':'architecture_spec','label':'Architectures & Systems Blueprint','description':'Enterprise layers, cloud GPU topology, data pipelines & high-availability specs'},
    {'module':'strategic_objective','label':'Strategies & Roadmaps (OKRs)','description':'Multi-horizon growth roadmaps, revenue targets, key results & strategic milestones'},
    {'module':'implementation_mechanism','label':'Implementation Mechanisms & Gates','description':'Circuit breakers, discount pricing locks, treasury sweeps & failover routes'},
    {'module':'cfa_benchmark','label':'CFA Metrics & Benchmarks','description':'DuPont 5-stage ROE, ROIC vs WACC, Altman Z-score, free cash flow & earnings quality metrics'},
    {'module':'gateway_escrow','label':'Payment Gateway Escrows','description':'Razorpay/Stripe T+1 clearing accounts, unsettled batches & merchant reserve tracking'},
    {'module':'ai_provider','label':'AI Providers & Model Fleet','description':'LLM provider configs, token rates, model pricing, budget quotas and secure API credentials'},
    {'module':'ai_log','label':'AI Token Consumption Telemetry','description':'Prompt & completion token tracking, compute burn, cost per student/request and latency'},
    {'module':'batch_job','label':'Batch Operations & Mass Processing','description':'Bulk journal imports, mass billing runs, reconciliation batches and audit trails'},
    {'module':'planning_calc','label':'Financial Planning Calculators','description':'Break-even, cash runway, loan EMI, depreciation, valuation & tax calculators'},
    {'module':'financial_scenario','label':'Scenario Stress-Testing Hub','description':'Base, Bull, Bear and Severe downside macroeconomic shocks and liquidity stress models'}
]

def get_segments(c):
    row=c.execute("SELECT payload FROM settings WHERE key='custom_segments'").fetchone()
    if not row:
        return list(DEFAULT_SEGMENTS)
    try:
        custom=json.loads(row['payload'])
        names={s['name'] for s in custom}
        merged=list(custom)
        for s in DEFAULT_SEGMENTS:
            if s['name'] not in names:
                merged.append(s)
        return merged
    except Exception:
        return list(DEFAULT_SEGMENTS)

def add_segment(c,name,description='',actor='system'):
    name=(name or '').strip()
    if not name or len(name)<2 or len(name)>60:
        raise ValueError('Segment name must be between 2 and 60 characters')
    segments=get_segments(c)
    for s in segments:
        if s['name'].lower()==name.lower():
            raise ValueError(f"Segment '{name}' already exists")
    new_seg={'name':name,'description':description.strip(),'created_by':actor,'created_at':datetime.now(timezone.utc).isoformat(),'archived':False}
    segments.append(new_seg)
    c.execute("INSERT OR REPLACE INTO settings(key, payload) VALUES('custom_segments', ?)",(json.dumps(segments),))
    audit(c,actor,'segment.create',new_seg)
    return new_seg

def update_segment(c,name,new_description=None,archived=None,new_name=None,actor='system'):
    name=(name or '').strip()
    segments=get_segments(c)
    target=None
    for s in segments:
        if s['name'].lower()==name.lower():
            target=s
            break
    if not target:
        raise ValueError(f"Segment '{name}' not found")
    if new_name is not None and new_name.strip():
        nn=new_name.strip()
        if nn.lower() != name.lower():
            for s in segments:
                if s['name'].lower() == nn.lower():
                    raise ValueError(f"Segment '{nn}' already exists")
            target['name']=nn
    if new_description is not None:
        target['description']=new_description.strip()
    if archived is not None:
        target['archived']=bool(archived)
    target['updated_by']=actor
    target['updated_at']=datetime.now(timezone.utc).isoformat()
    c.execute("INSERT OR REPLACE INTO settings(key, payload) VALUES('custom_segments', ?)",(json.dumps(segments),))
    audit(c,actor,'segment.update',{'name':name,'target':target})
    return target

def archive_segment(c,name,archived=True,actor='system'):
    return update_segment(c,name,archived=archived,actor=actor)


def get_accounts(c):
    base=dict(ACCOUNTS)
    row=c.execute("SELECT payload FROM settings WHERE key='custom_accounts'").fetchone()
    if row:
        try:
            custom=json.loads(row['payload'])
            for code,info in custom.items():
                base[code]=tuple(info[:2])
        except Exception:
            pass
    return base

def get_accounts_detail(c):
    row=c.execute("SELECT payload FROM settings WHERE key='custom_accounts'").fetchone()
    custom={}
    if row:
        try:
            custom=json.loads(row['payload'])
        except Exception:
            pass
    result=[]
    for code,(name,kind) in ACCOUNTS.items():
        result.append({
            'code':code,
            'name':name,
            'kind':kind,
            'description':'Standard Schedule III / Ind AS Chart of Accounts',
            'is_custom':False
        })
    for code,info in custom.items():
        name=info[0]
        kind=info[1]
        desc=info[2] if len(info)>2 else 'Custom Account'
        result.append({
            'code':code,
            'name':name,
            'kind':kind,
            'description':desc,
            'is_custom':True
        })
    return sorted(result,key=lambda x:x['code'])

def add_account(c,code,name,kind,description='',actor='system'):
    code=str(code).strip()
    if not code.isdigit() or not (4<=len(code)<=6):
        raise ValueError('Account code must be a 4-6 digit numeric string')
    if kind not in ['asset','contra_asset','liability','equity','revenue','expense']:
        raise ValueError('Invalid account kind. Must be asset, contra_asset, liability, equity, revenue, or expense')
    name=(name or '').strip()
    if not name or len(name)<2 or len(name)>100:
        raise ValueError('Account name must be between 2 and 100 characters')
    
    current=get_accounts(c)
    if code in current:
        raise ValueError(f"Account code {code} already exists ({current[code][0]})")
    
    row=c.execute("SELECT payload FROM settings WHERE key='custom_accounts'").fetchone()
    custom=json.loads(row['payload']) if row else {}
    custom[code]=[name,kind,description.strip(),actor,datetime.now(timezone.utc).isoformat()]
    c.execute("INSERT OR REPLACE INTO settings(key, payload) VALUES('custom_accounts', ?)",(json.dumps(custom),))
    audit(c,actor,'account.create',{'code':code,'name':name,'kind':kind,'description':description})
    return {'code':code,'name':name,'kind':kind,'description':description}

def get_modules(c):
    row=c.execute("SELECT payload FROM settings WHERE key='custom_modules'").fetchone()
    if not row:
        return [m['module'] for m in DEFAULT_MODULES]
    try:
        custom=json.loads(row['payload'])
        merged=[m['module'] for m in DEFAULT_MODULES]
        for m in custom:
            if m['module'] not in merged:
                merged.append(m['module'])
        return merged
    except Exception:
        return [m['module'] for m in DEFAULT_MODULES]

def get_modules_detail(c):
    row=c.execute("SELECT payload FROM settings WHERE key='custom_modules'").fetchone()
    custom_list=json.loads(row['payload']) if row else []
    result=[]
    seen=set()
    for m in DEFAULT_MODULES:
        seen.add(m['module'])
        result.append({
            'module':m['module'],
            'label':m['label'],
            'description':m.get('description',''),
            'is_custom':False
        })
    for m in custom_list:
        if m['module'] not in seen:
            seen.add(m['module'])
            result.append({
                'module':m['module'],
                'label':m.get('label',m['module'].replace('_',' ').title()),
                'description':m.get('description',''),
                'is_custom':True
            })
    return result

def add_module(c,module_name,label='',description='',actor='system'):
    module_name=(module_name or '').strip().lower().replace(' ','_')
    if not module_name or not module_name.replace('_','').isalnum():
        raise ValueError('Module identifier must be alphanumeric and underscore only')
    existing=get_modules(c)
    if module_name in existing:
        raise ValueError(f"Module '{module_name}' already exists")
    
    row=c.execute("SELECT payload FROM settings WHERE key='custom_modules'").fetchone()
    custom=json.loads(row['payload']) if row else []
    new_mod={
        'module':module_name,
        'label':label.strip() or module_name.replace('_',' ').title(),
        'description':description.strip(),
        'created_by':actor,
        'created_at':datetime.now(timezone.utc).isoformat()
    }
    custom.append(new_mod)
    c.execute("INSERT OR REPLACE INTO settings(key, payload) VALUES('custom_modules', ?)",(json.dumps(custom),))
    audit(c,actor,'module.create',new_mod)
    return new_mod

def connect(path):
    c=sqlite3.connect(path); c.row_factory=sqlite3.Row; c.execute('PRAGMA foreign_keys=ON'); c.execute('PRAGMA journal_mode=WAL'); return c

def initialize(path):
    with connect(path) as c:
        c.executescript('''CREATE TABLE IF NOT EXISTS journals(id INTEGER PRIMARY KEY, reference TEXT UNIQUE NOT NULL, day TEXT NOT NULL, entity TEXT NOT NULL, segment TEXT NOT NULL, memo TEXT NOT NULL, reversal_of INTEGER UNIQUE REFERENCES journals(id));
        CREATE TABLE IF NOT EXISTS lines(id INTEGER PRIMARY KEY,journal_id INTEGER NOT NULL REFERENCES journals(id),account TEXT NOT NULL,debit INTEGER NOT NULL,credit INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS records(id INTEGER PRIMARY KEY,module TEXT NOT NULL,payload TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'draft',version INTEGER NOT NULL DEFAULT 1,creator TEXT NOT NULL,approver TEXT);
        CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,at TEXT NOT NULL,actor TEXT NOT NULL,action TEXT NOT NULL,payload TEXT NOT NULL,prev_hash TEXT,hash TEXT);
        CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,payload TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS closed_periods(period TEXT PRIMARY KEY);
        
        -- High-Performance Enterprise Indexes for Ledger & Modules
        CREATE INDEX IF NOT EXISTS idx_lines_journal ON lines(journal_id);
        CREATE INDEX IF NOT EXISTS idx_lines_account ON lines(account);
        CREATE INDEX IF NOT EXISTS idx_journals_day ON journals(day);
        CREATE INDEX IF NOT EXISTS idx_journals_segment ON journals(segment);
        CREATE INDEX IF NOT EXISTS idx_records_module ON records(module);
        CREATE INDEX IF NOT EXISTS idx_records_status ON records(status);
        CREATE INDEX IF NOT EXISTS idx_audit_at ON audit(at);
        ''')
        # Check and migrate columns if prev_hash or hash missing
        cols = [r['name'] for r in c.execute("PRAGMA table_info(audit)").fetchall()]
        if 'prev_hash' not in cols:
            try: c.execute("ALTER TABLE audit ADD COLUMN prev_hash TEXT")
            except Exception: pass
        if 'hash' not in cols:
            try: c.execute("ALTER TABLE audit ADD COLUMN hash TEXT")
            except Exception: pass

def audit(c,actor,action,payload):
    at_str=datetime.now(timezone.utc).isoformat()
    payload_str=json.dumps(payload,allow_nan=False,sort_keys=True)
    last_row=c.execute("SELECT hash FROM audit ORDER BY id DESC LIMIT 1").fetchone()
    prev_hash=last_row['hash'] if (last_row and last_row['hash']) else 'GENESIS_ASPERION_FINANCE_2026'
    entry_hash=hashlib.sha256(f"{prev_hash}|{at_str}|{actor}|{action}|{payload_str}".encode('utf-8')).hexdigest()
    c.execute('INSERT INTO audit(at,actor,action,payload,prev_hash,hash) VALUES(?,?,?,?,?,?)',(at_str,actor,action,payload_str,prev_hash,entry_hash))

def verify_audit_integrity(c):
    from .guardrails import verify_audit_hash_chain
    rows=c.execute("SELECT id,at,actor,action,payload,prev_hash,hash FROM audit ORDER BY id ASC").fetchall()
    return verify_audit_hash_chain(rows)

def cents(value):
    try: d=Decimal(str(value))
    except InvalidOperation: raise ValueError('Invalid money')
    if not d.is_finite() or d<0 or d.as_tuple().exponent < -2: raise ValueError('Money must be nonnegative with at most 2 decimals')
    n=int(d*100)
    if n>10**15: raise ValueError('Amount too large')
    return n

def post(c,a,actor):
    day=date.fromisoformat(a['day']).isoformat()
    if c.execute('SELECT 1 FROM closed_periods WHERE period=?',(day[:7],)).fetchone(): raise ValueError('Period is closed')
    if a['entity']!='Asperion': raise ValueError('Only Asperion legal entity configured; YuktiPrep is a product segment')
    valid_segments=[s['name'] for s in get_segments(c)]
    if a['segment'] not in valid_segments: raise ValueError(f"Invalid segment: {a['segment']}. Allowed: {', '.join(valid_segments)}")
    lines=a['lines']
    if not 2<=len(lines)<=100: raise ValueError('Supply 2–100 lines')
    checked=[]
    accounts=get_accounts(c)
    for line in lines:
        if line['account'] not in accounts: raise ValueError(f"Unknown account: {line['account']}")
        d,cr=cents(line.get('debit',0)),cents(line.get('credit',0))
        if bool(d)==bool(cr): raise ValueError('Each line must have exactly one positive side')
        checked.append((line['account'],d,cr))
    if sum(l[1] for l in checked)!=sum(l[2] for l in checked): raise ValueError('Journal is not balanced')
    if a.get('reversal_of') is not None:
        original=c.execute('SELECT entity,segment FROM journals WHERE id=?',(a['reversal_of'],)).fetchone()
        if not original or original['entity']!=a['entity'] or original['segment']!=a['segment']: raise ValueError('Reversal must match original entity and segment')
        previous=c.execute('SELECT account,credit,debit FROM lines WHERE journal_id=?',(a['reversal_of'],)).fetchall()
        if sorted(checked)!=sorted(tuple(r) for r in previous): raise ValueError('Reversal must exactly reverse original lines')
    if not a.get('reference') or not a.get('memo'): raise ValueError('Reference and memo required')
    cur=c.execute('INSERT INTO journals(reference,day,entity,segment,memo,reversal_of) VALUES(?,?,?,?,?,?)',(a['reference'],day,a['entity'],a['segment'],a['memo'],a.get('reversal_of')))
    c.executemany('INSERT INTO lines(journal_id,account,debit,credit) VALUES(?,?,?,?)',[(cur.lastrowid,*l) for l in checked]); audit(c,actor,'journal.post',a)
    return {'id':cur.lastrowid}

def statements(c,segment=None):
    where=' WHERE j.segment=?' if segment else ''; args=(segment,) if segment else ()
    rows=c.execute('SELECT l.account,SUM(l.debit) debit,SUM(l.credit) credit FROM lines l JOIN journals j ON j.id=l.journal_id'+where+' GROUP BY l.account',args).fetchall()
    trial=[]; totals=dict(asset=0,contra_asset=0,liability=0,equity=0,revenue=0,expense=0)
    acct_map={}
    accounts=get_accounts(c)
    for r in rows:
        acct_info=accounts.get(r['account'],(f"Account {r['account']}",'expense'))
        name,kind=acct_info[0],acct_info[1]
        debit=r['debit']/100; credit=r['credit']/100
        balance=debit-credit if kind in ['asset','expense'] else credit-debit
        totals[kind]+=balance; trial.append(dict(account=r['account'],name=name,kind=kind,debit=debit,credit=credit,balance=balance))
        acct_map[r['account']]=balance
    profit=totals['revenue']-totals['expense']; assets=totals['asset']-totals['contra_asset']; liabilities_equity=totals['liability']+totals['equity']+profit
    
    # Dynamic Statement of Cash Flows
    cash=acct_map.get('1000',0)
    capex=acct_map.get('1500',0)
    eq_raised=acct_map.get('3000',0)+acct_map.get('3100',0)
    debt_flow=acct_map.get('2300',0)
    fin_cf=eq_raised+debt_flow
    inv_cf=-capex
    op_cf=cash-fin_cf-inv_cf
    
    # Financial Ratios & Health
    cur_assets=cash+acct_map.get('1100',0)+acct_map.get('1200',0)
    cur_liab=acct_map.get('2000',0)+acct_map.get('2100',0)+acct_map.get('2200',0)
    quick_assets=cash+acct_map.get('1100',0)
    total_eq=totals['equity']+profit
    
    ratios=dict(
        current_ratio=round(cur_assets/cur_liab,2) if cur_liab>0 else None,
        quick_ratio=round(quick_assets/cur_liab,2) if cur_liab>0 else None,
        cash_ratio=round(cash/cur_liab,2) if cur_liab>0 else None,
        working_capital=round(cur_assets-cur_liab,2),
        debt_to_equity=round(acct_map.get('2300',0)/total_eq,2) if total_eq>0 else 0,
        gross_margin_pct=round(((totals['revenue']-acct_map.get('5000',0))/totals['revenue']*100),2) if totals['revenue']>0 else None,
        net_profit_margin_pct=round((profit/totals['revenue']*100),2) if totals['revenue']>0 else None,
        defensive_interval_days=round((cash/(totals['expense']/30))*30,1) if totals['expense']>0 else None
    )
    
    return dict(
        trial_balance=trial,
        pnl=dict(revenue=totals['revenue'],expenses=totals['expense'],profit=profit),
        balance_sheet=dict(assets=assets,liabilities=totals['liability'],equity=totals['equity'],current_profit=profit,difference=round(assets-liabilities_equity,2)),
        cash_flow=dict(operating_cashflow=round(op_cf,2),investing_cashflow=round(inv_cf,2),financing_cashflow=round(fin_cf,2),net_cash=round(cash,2)),
        ratios=ratios,
        basis='All posted dates; segment reports are management views, not separate legal entities.'
    )

def create_record(c,module,a,actor):
    if module not in get_modules(c): raise ValueError(f"Unknown module: {module}")
    if not a.get('title') or not a.get('owner'): raise ValueError('title and owner required')
    if module=='risk':
        for k in ['likelihood','impact']:
            if type(a.get(k)) is not int or not 1<=a[k]<=5: raise ValueError('Risk scores must be 1–5')
        a['inherent_score']=a['likelihood']*a['impact']
    elif module=='bank_account':
        if a.get('ifsc_code'):
            from .guardrails import validate_ifsc
            v = validate_ifsc(a['ifsc_code'])
            if not v['valid']: raise ValueError(v['message'])
        if a.get('account_number'):
            from .guardrails import validate_bank_account
            v = validate_bank_account(a['account_number'])
            if not v['valid']: raise ValueError(v['message'])
    elif module=='invoice':
        if a.get('gstin'):
            from .guardrails import validate_gstin
            v = validate_gstin(a['gstin'])
            if not v['valid']: raise ValueError(v['message'])
    cur=c.execute('INSERT INTO records(module,payload,creator) VALUES(?,?,?)',(module,json.dumps(a,allow_nan=False),actor)); audit(c,actor,'record.create',{'id':cur.lastrowid,'module':module,'payload':a}); return dict(id=cur.lastrowid)

def transition(c,ident,a,actor):
    r=c.execute('SELECT * FROM records WHERE id=?',(ident,)).fetchone()
    if not r: raise ValueError('Record missing')
    if a['version']!=r['version']: raise ValueError('Stale version; reload')
    target=a['status']; allowed={'draft':['submitted'],'submitted':['approved','rejected'],'approved':['completed'],'rejected':[],'completed':[]}
    if target not in allowed[r['status']]: raise ValueError('Invalid status transition')
    if target in ['approved','rejected'] and actor==r['creator']: raise ValueError('Maker cannot approve own record')
    c.execute('UPDATE records SET status=?,version=version+1,approver=? WHERE id=?',(target,actor if target in ['approved','rejected'] else r['approver'],ident)); audit(c,actor,'record.transition',dict(id=ident,status=target)); return dict(id=ident,status=target,version=r['version']+1)

def update_record(c,ident,a,actor):
    r=c.execute('SELECT * FROM records WHERE id=?',(ident,)).fetchone()
    if not r: raise ValueError('Record missing')
    if r['status']!='draft': raise ValueError('Only draft records can be edited')
    if not a.get('title') or not a.get('owner'): raise ValueError('title and owner required')
    if r['module']=='risk':
        for k in ['likelihood','impact']:
            if type(a.get(k)) is not int or not 1<=a[k]<=5: raise ValueError('Risk scores must be 1–5')
        a['inherent_score']=a['likelihood']*a['impact']
    elif r['module']=='bank_account':
        if a.get('ifsc_code'):
            from .guardrails import validate_ifsc
            v = validate_ifsc(a['ifsc_code'])
            if not v['valid']: raise ValueError(v['message'])
        if a.get('account_number'):
            from .guardrails import validate_bank_account
            v = validate_bank_account(a['account_number'])
            if not v['valid']: raise ValueError(v['message'])
    elif r['module']=='invoice':
        if a.get('gstin'):
            from .guardrails import validate_gstin
            v = validate_gstin(a['gstin'])
            if not v['valid']: raise ValueError(v['message'])
    c.execute('UPDATE records SET payload=?,version=version+1 WHERE id=?',(json.dumps(a,allow_nan=False),ident))
    audit(c,actor,'record.update',{'id':ident,'module':r['module'],'payload':a})
    return {'id':ident,'version':r['version']+1}

def delete_record(c,ident,actor):
    r=c.execute('SELECT * FROM records WHERE id=?',(ident,)).fetchone()
    if not r: raise ValueError('Record missing')
    if r['status']!='draft': raise ValueError('Only draft records can be deleted')
    c.execute('DELETE FROM records WHERE id=?',(ident,))
    audit(c,actor,'record.delete',{'id':ident,'module':r['module']})
    return {'id':ident,'deleted':True}

def create_batch_records(c, module, records_list, actor):
    if module not in get_modules(c): raise ValueError(f"Unknown module: {module}")
    if not isinstance(records_list, list) or not records_list: raise ValueError('records_list must be a non-empty array')
    created_ids = []
    for itm in records_list:
        res = create_record(c, module, itm, actor)
        created_ids.append(res['id'])
    audit(c, actor, 'records.batch_create', {'module': module, 'count': len(created_ids), 'ids': created_ids})
    return {'created_count': len(created_ids), 'ids': created_ids}

def post_batch_journals(c, journals_list, actor):
    if not isinstance(journals_list, list) or not journals_list: raise ValueError('journals_list must be a non-empty array')
    posted_ids = []
    for j in journals_list:
        res = post(c, j, actor)
        posted_ids.append(res['id'])
    audit(c, actor, 'journals.batch_post', {'count': len(posted_ids), 'ids': posted_ids})
    return {'posted_count': len(posted_ids), 'ids': posted_ids}

def depreciate_all_active_assets(c, day=None, actor='system'):
    day = day or date.today().isoformat()
    period = day[:7]
    month_str = period.replace('-', '')
    
    rows = c.execute("SELECT id, payload, status FROM records WHERE module='fixed_asset'").fetchall()
    posted = []
    skipped = []
    
    for r in rows:
        payload = json.loads(r['payload'])
        tag = payload.get('asset_tag') or f"AST-{r['id']}"
        ref = f"DEP-{tag}-{month_str}"
        
        # Check if already posted for this period
        existing = c.execute("SELECT 1 FROM journals WHERE reference=?", (ref,)).fetchone()
        if existing:
            skipped.append({'id': r['id'], 'asset_tag': tag, 'reference': ref, 'reason': 'Already depreciated for this period'})
            continue
            
        cost = float(payload.get('cost', 0))
        salvage = float(payload.get('salvage_value', 0))
        useful_months = int(payload.get('useful_life_months') or (int(payload.get('useful_life_years', 3)) * 12))
        monthly_dep = float(payload.get('monthly_depreciation', 0))
        
        if monthly_dep <= 0:
            if useful_months > 0 and cost > salvage:
                monthly_dep = round((cost - salvage) / useful_months, 2)
            else:
                monthly_dep = 0.0
                
        if monthly_dep <= 0:
            skipped.append({'id': r['id'], 'asset_tag': tag, 'reason': 'Zero depreciation calculated'})
            continue
            
        journal_payload = {
            'reference': ref,
            'day': day,
            'entity': 'Asperion',
            'segment': payload.get('segment') or 'Corporate',
            'memo': f"Monthly Depreciation for {payload.get('title', tag)} ({tag}) - {period}",
            'lines': [
                {'account': '5500', 'debit': monthly_dep, 'credit': 0},
                {'account': '1590', 'debit': 0, 'credit': monthly_dep}
            ]
        }
        res = post(c, journal_payload, actor)
        posted.append({
            'journal_id': res['id'],
            'record_id': r['id'],
            'asset_tag': tag,
            'title': payload.get('title', tag),
            'segment': payload.get('segment') or 'Corporate',
            'amount': monthly_dep,
            'reference': ref
        })
        
    audit(c, actor, 'assets.depreciate_all', {'period': period, 'posted_count': len(posted), 'total_amount': sum(p['amount'] for p in posted)})
    return {
        'period': period,
        'day': day,
        'posted_count': len(posted),
        'skipped_count': len(skipped),
        'depreciated_assets': posted,
        'skipped_assets': skipped,
        'total_depreciation': round(sum(p['amount'] for p in posted), 2)
    }

def assemble_report(c,params,actor):
    period_type=params.get('period_type','monthly')
    period=params.get('period','2026-11')
    profile=params.get('profile','investor')
    
    stmt=statements(c)
    all_segs=[s['name'] for s in get_segments(c)]
    seg_stmts={s:statements(c,s) for s in all_segs}
    
    records=[dict(r) for r in c.execute('SELECT * FROM records ORDER BY id DESC')]
    for r in records:r['payload']=json.loads(r['payload'])
    
    budgets=[r for r in records if r['module']=='budget']
    risks=[r for r in records if r['module']=='risk']
    compliance_tasks=[r for r in records if r['module'] in ['tax_calendar','control','close_task']]
    invoices=[r for r in records if r['module']=='invoice']
    bills=[r for r in records if r['module']=='bill']
    bank_accounts=[r for r in records if r['module']=='bank_account']
    investors=[r for r in records if r['module']=='investor']
    investor_updates=[r for r in records if r['module']=='investor_update']
    payout_batches=[r for r in records if r['module']=='payout_batch']
    
    titles={
        'investor':'Investor Performance Update & Financial Results',
        'board':'Board of Directors Memorandum & Statutory Pack',
        'management':'Management Operational & Budget Variance Review',
        'statutory':'Statutory Tax & Regulatory Audit Statement'
    }
    
    metadata=dict(
        entity='Asperion Digital Technologies Pvt Ltd',
        cin='U72900MH2026PTC123456',
        report_title=titles.get(profile,'Financial Performance Report'),
        period_type=period_type.capitalize(),
        period=period,
        profile=profile,
        currency='INR (₹)',
        generated_at=datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC'),
        prepared_by=actor,
        approved_by='CFO / Authorized Signatory'
    )
    
    cash_bal=next((r['balance'] for r in stmt['trial_balance'] if r['account']=='1000'),0)
    rev=stmt['pnl']['revenue']
    exp=stmt['pnl']['expenses']
    profit=stmt['pnl']['profit']
    runway=round(cash_bal/350000,1) if cash_bal>0 else 0
    
    summary=dict(
        cash_balance=cash_bal,
        revenue=rev,
        expenses=exp,
        net_profit=profit,
        runway_months=runway,
        status='Reconciled & Balanced' if stmt['balance_sheet']['difference']==0 else 'Unbalanced'
    )

    from .models import stakeholder_perspectives_analyzer, thought_leadership_generator
    perspectives = stakeholder_perspectives_analyzer(dict(
        cash_balance=cash_bal,
        monthly_burn=350000,
        arr=rev*12 if rev>0 else 240000,
        annual_revenue=rev,
        debt_amount=0,
        gross_tech_margin_pct=82.5,
        rule_of_40_score=65.0,
        active_students=200
    ))

    thought_memo = thought_leadership_generator(dict(
        quarter=period if 'Q' in period else 'Q4 FY26',
        active_students=200,
        gross_margin_pct=82.5
    ))
    
    return dict(
        metadata=metadata,
        summary=summary,
        statements=stmt,
        segments=seg_stmts,
        budgets=budgets,
        risks=risks,
        compliance=compliance_tasks,
        invoices=invoices,
        bills=bills,
        bank_accounts=bank_accounts,
        investors=investors,
        investor_updates=investor_updates,
        payout_batches=payout_batches,
        perspectives=perspectives,
        thought_memo=thought_memo
    )

def seed_demo_data(c,actor):
    # Only seed if no journals exist
    existing_journals=c.execute('SELECT COUNT(*) FROM journals').fetchone()[0]
    existing_records=c.execute('SELECT COUNT(*) FROM records').fetchone()[0]
    j_count=0; r_count=0
    
    if existing_journals==0:
        demo_journals=[
            {'reference':'CAP-2026-001','day':'2026-10-01','entity':'Asperion','segment':'Corporate','memo':'Paid-up equity capital issued (100,000 shares @ ₹1 face value)','lines':[{'account':'1000','debit':100000,'credit':0},{'account':'3000','debit':0,'credit':100000}]},
            {'reference':'FND-2026-001','day':'2026-10-05','entity':'Asperion','segment':'Corporate','memo':'Founder contribution and capital injection into Asperion reserves','lines':[{'account':'1000','debit':3500000,'credit':0},{'account':'3100','debit':0,'credit':3500000}]},
            {'reference':'EQP-2026-001','day':'2026-10-10','entity':'Asperion','segment':'YuktiPrep','memo':'Purchase of high-performance ML workstations & development rigs','lines':[{'account':'1500','debit':400000,'credit':0},{'account':'1000','debit':0,'credit':400000}]},
            {'reference':'DEV-2026-001','day':'2026-10-25','entity':'Asperion','segment':'YuktiPrep','memo':'October engineering payroll and development expenditures','lines':[{'account':'5100','debit':350000,'credit':0},{'account':'1000','debit':0,'credit':350000}]},
            {'reference':'INF-2026-001','day':'2026-10-28','entity':'Asperion','segment':'YuktiPrep','memo':'AWS GPU cluster & OpenAI API infrastructure services','lines':[{'account':'5000','debit':85000,'credit':0},{'account':'1000','debit':0,'credit':85000}]},
            {'reference':'SUB-2026-001','day':'2026-11-01','entity':'Asperion','segment':'YuktiPrep','memo':'Annual enterprise subscription collection (50 student licenses)','lines':[{'account':'1000','debit':240000,'credit':0},{'account':'2100','debit':0,'credit':240000}]},
            {'reference':'REC-2026-001','day':'2026-11-05','entity':'Asperion','segment':'YuktiPrep','memo':'November revenue recognition for YuktiPrep subscription batch 1','lines':[{'account':'2100','debit':20000,'credit':0},{'account':'4000','debit':0,'credit':20000}]},
            {'reference':'DEP-2026-001','day':'2026-11-08','entity':'Asperion','segment':'YuktiPrep','memo':'Monthly depreciation on development workstations (36 mo straight line)','lines':[{'account':'5500','debit':11111.11,'credit':0},{'account':'1590','debit':0,'credit':11111.11}]}
        ]
        for dj in demo_journals:
            post(c,dj,actor)
            j_count+=1

    demo_records=[
        ('budget',{'title':'YuktiPrep Q4 AI & Cloud Compute Budget','owner':'CTO / Lead Architect','segment':'YuktiPrep','category':'AI and cloud costs','budgeted_amount':300000,'period':'2026-Q4','notes':'Budget envelope for LLM inference, fine-tuning and staging'}),
        ('budget',{'title':'Engineering & Content Team Payroll Q4','owner':'Founder','segment':'YuktiPrep','category':'Salaries','budgeted_amount':1050000,'period':'2026-Q4','notes':'Covers 3 core engineers and 2 exam content curators'}),
        ('budget',{'title':'Organic Campus & Social Acquisition Campaign','owner':'Growth Lead','segment':'YuktiPrep','category':'Marketing','budgeted_amount':150000,'period':'2026-Q4','notes':'College ambassador programs and mock exam contest prizes'}),
        ('invoice',{'title':'INV-2026-001: Apex Edutech Institutional Prep Pilot','owner':'Sales Lead','customer_name':'Apex Edutech Pvt Ltd','segment':'YuktiPrep','issue_date':'2026-11-02','due_date':'2026-11-20','taxable_amount':100000,'gst_rate':0.18,'total_amount':118000,'items':'100 student premium access for 6 months'}),
        ('invoice',{'title':'INV-2026-002: Horizon Academy Mock Test Series','owner':'Sales Lead','customer_name':'Horizon Learning Academy','segment':'YuktiPrep','issue_date':'2026-11-05','due_date':'2026-11-25','taxable_amount':50000,'gst_rate':0.18,'total_amount':59000,'items':'Annual institutional prep bundle'}),
        ('bill',{'title':'BILL-AWS-882: Core Infrastructure & Elastic Compute','owner':'DevOps Lead','vendor_name':'Amazon Web Services Inc','expense_account':'5000','due_date':'2026-11-15','amount':65000,'segment':'YuktiPrep','notes':'EC2, RDS and S3 backup storage'}),
        ('bill',{'title':'BILL-OAI-104: OpenAI Platform API Tier 4 Usage','owner':'AI Lead','vendor_name':'OpenAI LLC','expense_account':'5000','due_date':'2026-11-18','amount':45000,'segment':'YuktiPrep','notes':'Model inference tokens for interactive tutor'}),
        ('bank_account',{'title':'HDFC Bank Primary Current Account','owner':'CFO','bank_name':'HDFC Bank Ltd','account_number':'05412000012345','ifsc_code':'HDFC0000541','branch':'Bandra Kurla Complex, Mumbai','currency':'INR','gl_account':'1001','purpose':'Operating Disbursals, Payroll, Vendor Payments & Working Capital','closing_balance':2450000}),
        ('bank_account',{'title':'ICICI Bank Gateway Collections Escrow Account','owner':'Finance Lead','bank_name':'ICICI Bank Ltd','account_number':'120905001928','ifsc_code':'ICIC0001209','branch':'Nariman Point, Mumbai','currency':'INR','gl_account':'1002','purpose':'Razorpay & Stripe Collections Escrow Sweep','closing_balance':500000}),
        ('bank_account',{'title':'State Bank of India Statutory Remittance Account','owner':'Chartered Accountant','bank_name':'State Bank of India','account_number':'39840192837','ifsc_code':'SBIN0000300','branch':'Fort Mumbai Main','currency':'INR','gl_account':'1003','purpose':'GST E-Challan, TDS Challan 281 & EPFO/ESIC Remittances','closing_balance':55000}),
        ('investor',{'title':'Founder & Key Promoters Equity Holding','owner':'Founder / MD','stakeholder_name':'Founders (Promoter Group)','instrument':'Equity Shares (Face Value ₹1)','shares_count':80000,'equity_pct':80.0,'committed_capital':3500000,'voting_rights_pct':80.0,'board_seat':True,'liquidation_preference':'Pari Passu Common'}),
        ('investor',{'title':'Alpha Peak Ventures (Seed Lead VC)','owner':'Managing Director','stakeholder_name':'Alpha Peak Ventures Fund I','instrument':'Series Seed CCPS','shares_count':10000,'equity_pct':10.0,'committed_capital':1500000,'voting_rights_pct':10.0,'board_seat':True,'liquidation_preference':'1x Non-Participating Preference'}),
        ('investor',{'title':'EdTech Angels Consortium Syndicate','owner':'Founder','stakeholder_name':'EdTech Angels India Syndicate','instrument':'Series Seed CCPS','shares_count':2000,'equity_pct':2.0,'committed_capital':300000,'voting_rights_pct':2.0,'board_seat':False,'liquidation_preference':'1x Non-Participating Preference'}),
        ('investor',{'title':'YuktiPrep Employee Stock Option Trust (ESOP)','owner':'Board of Directors','stakeholder_name':'YuktiPrep ESOP Pool Trust 2026','instrument':'Option Pool Reserve','shares_count':8000,'equity_pct':8.0,'committed_capital':0,'voting_rights_pct':0.0,'board_seat':False,'liquidation_preference':'Reserved Equity'}),
        ('investor_update',{'title':'Q4 FY26 Strategic Memo: The Post-Video Era in Adaptive EdTech','owner':'Founder & CEO','period':'Q4 FY26','active_students':200,'gross_margin_pct':82.5,'runway_months':10.2,'strategic_theme':'Autonomous LLM Doubt-Resolution & Frugal Compute Discipline','distribution':'All Stakeholders'}),
        ('payout_batch',{'title':'Batch Payout: Nov 2026 Core Infrastructure & SaaS Vendors','owner':'Finance Analyst','batch_id':'PAY-20261110-001','source_bank':'HDFC Bank Primary A/c','beneficiary_count':3,'total_payout_amount':145000,'status_detail':'Prepared for dual-token CFO authorization via NEFT/RTGS'}),
        ('bank_reconciliation',{'title':'HDFC Bank Current Account Reconciliation - Oct 2026','owner':'Finance Analyst','bank_name':'HDFC Bank #9012','statement_date':'2026-10-31','statement_balance':2865000,'ledger_balance':2865000,'discrepancy':0,'evidence':'Bank statement e-verified and reconciled'}),
        ('tax_calendar',{'title':'GST GSTR-3B Monthly Return Filing (Oct 2026)','owner':'Chartered Accountant','obligation_type':'GSTR-3B','due_date':'2026-11-20','period':'2026-10','estimated_liability':18000,'status_detail':'Input tax credit matched on GSTR-2B'}),
        ('tax_calendar',{'title':'TDS Payment Deposit (Challan 281 - Section 194J)','owner':'Chartered Accountant','obligation_type':'TDS 194J','due_date':'2026-11-07','period':'2026-10','estimated_liability':15000,'status_detail':'Professional and technical services TDS'}),
        ('fixed_asset',{'title':'AI Training Rig & High-End GPU Workstation #1','owner':'CTO','asset_tag':'AST-YUKTI-001','purchase_date':'2026-10-10','cost':400000,'useful_life_months':36,'salvage_value':0,'monthly_depreciation':11111.11,'segment':'YuktiPrep'}),
        ('funding_pipeline',{'title':'YuktiPrep Seed Round Pipeline (Lead: Nexus Angels)','owner':'Founder','investor_name':'Nexus Angel Syndicate','stage':'Term Sheet Review','target_amount':15000000,'pre_money':60000000,'instrument':'i-SAFE / Equity','probability':0.75,'expected_close':'2026-12-15'}),
        ('risk',{'title':'AI Model API Pricing Spike & Rate Limits','owner':'CTO','likelihood':3,'impact':4,'category':'Technology / Cost','mitigation':'Self-hosted open weights model fallback (vLLM on leased cloud GPU)','contingency_cash':300000,'residual_score':6}),
        ('risk',{'title':'Delayed Student Collection & Payment Gateway Churn','owner':'Finance Lead','likelihood':2,'impact':4,'category':'Liquidity','mitigation':'Mandate upfront UPI auto-debit and NetBanking mandate for subscriptions','contingency_cash':200000,'residual_score':4}),
        ('control',{'title':'Maker-Checker Separation on Outbound Bank Transfers > ₹25,000','owner':'Finance Lead','control_type':'Preventative','frequency':'Per Transaction','evidence':'Dual-signature token approval workflow','testing_status':'Effective'}),
        ('close_task',{'title':'Monthly Bank Statement Reconciled to Ledger Account 1000','owner':'Finance Analyst','period':'2026-11','due_date':'2026-11-30','evidence':'All statements cleared with zero unidentified items'}),
        ('subscription',{'title':'Corporate Prep Tier: 50 Student Annual Contract','owner':'Growth Lead','customer_name':'Apex Edutech','contract_value':240000,'term_months':12,'start_date':'2026-11-01','monthly_recognition':20000,'segment':'YuktiPrep'}),
        ('cost_allocation',{'title':'Shared Cloud Hosting Allocation (70% YuktiPrep / 30% Corporate)','owner':'Finance Analyst','source_segment':'Corporate','target_segment':'YuktiPrep','shared_category':'AI and cloud costs','basis':'Usage metrics','allocation_amount':45000}),
        ('business_plan',{'title':'FY27 Integrated Growth & Product Strategy','owner':'CEO & Co-Founders','target_arr':12000000,'rd_envelope':4000000,'marketing_envelope':3000000,'ops_envelope':2000000,'target_runway_months':18,'target_headcount':12,'strategic_pillars':'AI Copilot, Institutional B2B Campus Integration, Unit Margin Discipline'}),
        ('capital_milestone',{'title':'Milestone 1: YuktiPrep AI Engine v2 Launch & 500 Paid Subscribers','owner':'CTO / Head of Product','tranche_amount':5000000,'deadline':'2026-12-31','delivery_responsibilities':'Deploy fine-tuned reasoning LLM, achieve <1.2s inference latency, and onboarding pipeline','progress_pct':80,'status_detail':'On-Track / Audit Passed'}),
        ('capital_milestone',{'title':'Milestone 2: Institutional B2B Campus Integration in 10 Colleges','owner':'Head of Growth','tranche_amount':10000000,'deadline':'2027-03-31','delivery_responsibilities':'Complete LMS integration, single-sign-on (SSO), and proctored examination modules','progress_pct':35,'status_detail':'Pilot Active at Apex & Horizon'}),
        ('pricing_tier',{'title':'YuktiPrep Pro Student Subscription','owner':'Product Monetization Lead','tier_name':'Pro Monthly','price_inr':1499,'billing_frequency':'Monthly','delivery_cost_inr':280,'gross_margin_pct':81.3,'checkout_endpoint':'/api/checkout/pro','active_status':'Approved & Enforced'}),
        ('pricing_tier',{'title':'YuktiPrep Institutional Campus License','owner':'Enterprise Sales Lead','tier_name':'Institutional B2B','price_inr':4800,'billing_frequency':'Annual Per Seat','delivery_cost_inr':750,'gross_margin_pct':84.4,'checkout_endpoint':'/api/checkout/institutional','active_status':'Approved & Enforced'}),
        ('acquisition_funnel',{'title':'Campus Ambassador & Engineering Hackathon Viral Loop','owner':'Growth Lead','campaign_channel':'Campus Ambassadors','marketing_spend':120000,'leads_captured':2400,'paying_customers':280,'cac_inr':428.57,'ltv_inr':4500,'ltv_cac_ratio':10.5,'payback_months':2.8}),
        ('acquisition_funnel',{'title':'Targeted Search & Meta Performance Ad Stream','owner':'Performance Marketing Specialist','campaign_channel':'Paid Search & Meta','marketing_spend':180000,'leads_captured':1950,'paying_customers':195,'cac_inr':923.08,'ltv_inr':4500,'ltv_cac_ratio':4.87,'payback_months':6.1}),
        ('compute_delivery',{'title':'vLLM Self-Hosted Inference GPU Cluster (4x A100 Cloud)','owner':'DevOps & ML Infra Lead','service_type':'Dedicated GPU Compute','monthly_cost':110000,'monthly_queries':1200000,'unit_cost_per_query':0.091,'uptime_sla_pct':99.95,'infrastructure_provider':'CoreWeave / RunPod Cluster'}),
        ('compute_delivery',{'title':'OpenAI Platform GPT-4o Complex Evaluation & Scoring API','owner':'Lead AI Scientist','service_type':'External Foundation API','monthly_cost':45000,'monthly_queries':180000,'unit_cost_per_query':0.25,'uptime_sla_pct':99.99,'infrastructure_provider':'OpenAI API Tier 4'}),
        ('people_operations',{'title':'Lead AI Reasoning & Inference Optimization Engineer','owner':'CTO / Head of People','role_title':'Lead AI Engineer','department':'Engineering & R&D','budgeted_ctc':2200000,'requisition_status':'Approved & Active Search','approval_signoff':'CEO & CFO Dual Signoff'}),
        ('people_operations',{'title':'Senior Institutional Sales & Campus Partnership Manager','owner':'Head of Growth','role_title':'Senior Campus Growth Lead','department':'Sales & Partnerships','budgeted_ctc':1400000,'requisition_status':'Approved & Active Search','approval_signoff':'CEO & CFO Dual Signoff'}),
        ('architecture_spec',{'title':'Asperion Distributed AI & Multi-Tenant LMS Architecture','owner':'CTO','layer':'Technology & Application Layer','core_stack':'Python 3.14 Async Services, SQLite WAL, vLLM CoreWeave 4x A100 GPU Cluster','ha_and_sla':'99.95% Availability / Sub-1.2s P95 Inference','scale_capacity':'50,000 Concurrent Students / 2.5M Monthly Queries','lead_architect':'Principal AI Systems Architect'}),
        ('architecture_spec',{'title':'Institutional Financial Controls & Cryptographic Audit Ledger Architecture','owner':'CFO','layer':'Governance, ICFR & Security Layer','core_stack':'Cryptographic Double-Entry Engine, Merkle-HMAC SHA-256 Chained Stream, Dual-Signature Vault','ha_and_sla':'100% Invariant Verification on All Commits','scale_capacity':'10,000 Transactions/Hour with Zero Drift','lead_architect':'CFO & Head of Compliance'}),
        ('strategic_objective',{'title':'Horizon 1 (H1): Product-Market Fit & Compute Unit Economics Hegemony','owner':'Founder & CEO','horizon':'Horizon 1 (0-6 Months)','target_arr':12000000,'gross_margin_target':82.5,'key_results':'KR1: 500 Paid Subscribers; KR2: Inference Cost < ₹0.10/query; KR3: Positive Operating Bridge','status_detail':'Active Execution (80% On-Track)'}),
        ('strategic_objective',{'title':'Horizon 2 (H2): B2B Campus Integration & University Scale','owner':'Head of Growth','horizon':'Horizon 2 (6-18 Months)','target_arr':35000000,'gross_margin_target':84.0,'key_results':'KR1: 15 Higher-Ed College Deployments; KR2: Enterprise SSO & Proctoring Module; KR3: Series A Readiness','status_detail':'Scheduled / Pilot Active'}),
        ('implementation_mechanism',{'title':'Mechanism M-01: Autonomous Liquidity & Burn Circuit Breaker','owner':'CFO & Treasury Lead','mechanism_type':'Automated Circuit Breaker','trigger_condition':'Liquid Cash Reserves < 6 Months Net Burn Rate','enforcement_action':'Instantly freezes non-essential marketing spend (>₹25k) and blocks unbudgeted POs; notifies Board & CFO','safety_tier':'Mission-Critical Preventative Level 1','active_status':'Armed & Enforced'}),
        ('implementation_mechanism',{'title':'Mechanism M-02: Unit Margin Pricing Gatekeeper & Discount Lock','owner':'Monetization & Product Lead','mechanism_type':'Policy Enforcement Gate','trigger_condition':'Gross Margin drops below 75.0% or Discount > 15.0%','enforcement_action':'Checkout engine rejects pricing mutation; requires dual-token CFO cryptographic override','safety_tier':'Financial Invariant Preventative Level 2','active_status':'Armed & Enforced'}),
        ('implementation_mechanism',{'title':'Mechanism M-03: Real-Time Payment Gateway Sweeping & Auto-Reconciliation','owner':'Finance Analyst (Maker) & CFO (Checker)','mechanism_type':'Automated Treasury Pipeline','trigger_condition':'Daily at 23:00 IST or Gateway Escrow Balance > ₹5,00,000','enforcement_action':'Executes automated sweep to HDFC operating account and auto-reconciles against invoice ledger','safety_tier':'Operational Pipeline Automation','active_status':'Active Automation'}),
        ('implementation_mechanism',{'title':'Mechanism M-04: Inference Compute Auto-Throttling & Failover Gateway','owner':'MLOps & DevOps Lead','mechanism_type':'Infrastructure Resilience Pipeline','trigger_condition':'vLLM P95 latency > 1,800ms or GPU VRAM utilization > 92%','enforcement_action':'Defers batch grading to async queue and dynamically promotes OpenAI Platform Tier 4 fallback','safety_tier':'High-Availability Resilience Protocol','active_status':'Active Routing'}),
        ('cfa_benchmark',{'title':'FY27 Institutional CFA Core Benchmark Suite','owner':'CFO & CFA Charterholder','target_roe_pct':32.5,'target_roic_pct':26.8,'wacc_pct':14.5,'min_current_ratio':2.0,'min_defensive_interval_days':90.0,'max_debt_to_equity':0.35,'min_altman_z_score':3.5,'min_fcff_conversion_pct':65.0,'target_ccc_days':30.0,'notes':'Institutional benchmarks aligned with top-quartile SaaS & EdTech growth enterprises.'}),
        ('cfa_benchmark',{'title':'Altman Z-Score & DuPont Risk Surveillance Parameters','owner':'Risk Committee / Statutory Auditor','distress_threshold_z':1.23,'safe_zone_min_z':2.90,'accruals_quality_threshold':1.0,'tax_burden_target':0.75,'interest_burden_target':0.95,'asset_turnover_target':1.8,'equity_multiplier_cap':2.2,'notes':'Surveillance limits for automated debt covenant and capital preservation compliance.'}),
        ('stakeholder_view',{'title':'Executive Board & Seed VC Analytical Synthesis','owner':'Founder & CFO','audience':'Board of Directors & Institutional Investors','governance_theme':'Frugal AI Compute & Capital Efficiency','key_deliverables':'Runway > 12 Months, Gross Margin > 80%, Clean ICFR Audit Report','priority':'High'}),
        ('ai_provider',{'title':'Gemini Pro 1.5 Enterprise Fleet','owner':'MLOps Lead','provider':'Gemini','model':'gemini-1.5-pro','input_cost_per_m':150.0,'output_cost_per_m':600.0,'monthly_budget':100000.0,'status':'ACTIVE','api_key_masked':'sk-gem-****-8841','latency_ms':240,'context_window':'2M'}),
        ('ai_provider',{'title':'OpenAI GPT-4o Flagship API','owner':'Lead AI Scientist','provider':'OpenAI','model':'gpt-4o','input_cost_per_m':220.0,'output_cost_per_m':880.0,'monthly_budget':150000.0,'status':'ACTIVE','api_key_masked':'sk-proj-****-9102','latency_ms':310,'context_window':'128k'}),
        ('ai_provider',{'title':'Anthropic Claude 3.5 Sonnet Tier','owner':'MLOps Lead','provider':'Anthropic','model':'claude-3-5-sonnet','input_cost_per_m':250.0,'output_cost_per_m':1000.0,'monthly_budget':80000.0,'status':'BACKUP','api_key_masked':'sk-ant-****-3310','latency_ms':280,'context_window':'200k'}),
        ('ai_log',{'title':'YuktiPrep LMS Q&A Daily Inference Log','owner':'AI Platform Bot','provider':'Gemini','model':'gemini-1.5-pro','prompt_tokens':24500000,'completion_tokens':8500000,'total_cost':8775.0,'project':'YuktiPrep LMS Q&A','student_requests':14200,'date':'2026-11-18'}),
        ('ai_log',{'title':'Adaptive Mock Test Grading Inference Log','owner':'AI Platform Bot','provider':'OpenAI','model':'gpt-4o','prompt_tokens':18200000,'completion_tokens':5100000,'total_cost':8492.0,'project':'Adaptive Mock Test Grading','student_requests':8600,'date':'2026-11-18'}),
        ('batch_job',{'title':'November Retail Student Renewal Run','owner':'analyst-maker','batch_id':'BAT-202611-01','job_type':'Recurring Subscription Billing','total_records':450,'success_count':450,'failed_count':0,'status':'COMPLETED','approval_status':'APPROVED','created_by':'analyst-maker','executed_at':'2026-11-15T09:30:00Z','notes':'November retail student monthly subscription renewals'}),
        ('batch_job',{'title':'Asset Block Schedule II Depreciation Run','owner':'cfo-approver','batch_id':'BAT-202611-02','job_type':'Monthly Depreciation Run','total_records':12,'success_count':12,'failed_count':0,'status':'COMPLETED','approval_status':'APPROVED','created_by':'cfo-approver','executed_at':'2026-11-16T18:00:00Z','notes':'Asset Block Schedule II straight-line depreciation amortization'}),
        ('batch_job',{'title':'Class 2000 Trade Payables HDFC Sweep','owner':'cfo-approver','batch_id':'BAT-202611-03','job_type':'Bulk Vendor Payment Sweep','total_records':18,'success_count':18,'failed_count':0,'status':'COMPLETED','approval_status':'APPROVED','created_by':'cfo-approver','executed_at':'2026-11-18T14:15:00Z','notes':'Class 2000 trade payables batch disbursement via HDFC Corporate Sweep'}),
        ('financial_scenario',{'title':'Severe Macroeconomic & Student Churn Shock','owner':'cfo-approver','name':'Severe Macroeconomic & Churn Shock','type':'Downside Severe','growth_shock_pct':-40.0,'opex_shock_pct':25.0,'churn_rate_pct':15.0,'runway_months':8.4,'cash_shortfall_inr':1450000.0,'created_by':'cfo-approver','created_at':'2026-11-18T11:00:00Z','notes':'Simulates severe market contraction, student churn surge and cloud price hike'})
    ]
    existing_modules = {r[0] for r in c.execute('SELECT DISTINCT module FROM records').fetchall()}
    for m,p in demo_records:
        if existing_records == 0 or m not in existing_modules:
            create_record(c,m,p,actor)
            r_count+=1
            
    return {'seeded':True,'journals_created':j_count,'records_created':r_count}
