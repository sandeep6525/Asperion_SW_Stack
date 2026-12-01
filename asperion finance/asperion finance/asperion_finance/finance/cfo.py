"""CFO decision models; explicit assumptions, no external transactions."""
import math


def num(x,name,negative=False):
    if isinstance(x,bool) or not isinstance(x,(int,float)) or not math.isfinite(x) or (x<0 and not negative):
        raise ValueError(f'{name} must be a finite '+('number' if negative else 'nonnegative number'))
    return x


def count(x,name,limit=120):
    if type(x) is not int or not 1<=x<=limit:raise ValueError(f'{name} must be an integer 1–{limit}')
    return x


def fields(a,keys,negative=False):
    for k in keys:num(a[k],k,negative)


def treasury(a):
    """Direct 13-week treasury with explicit committed vs uncommitted receipts."""
    fields(a,['opening_cash','minimum_cash']);cash=a['opening_cash'];rows=[]
    weeks=a['weeks']
    if not isinstance(weeks,list) or len(weeks)!=13:raise ValueError('Exactly 13 weekly inputs required')
    keys=['collections','committed_funding','payroll','vendors','tax','debt_service','capex','other_outflows']
    for i,w in enumerate(weeks,1):
        fields(w,keys);opening=cash;inflow=w['collections']+w['committed_funding'];out=sum(w[k] for k in keys[2:]);cash+=inflow-out
        rows.append(dict(week=i,opening_cash=opening,inflows=inflow,outflows=out,closing_cash=cash,buffer_headroom=cash-a['minimum_cash']))
    return dict(rows=rows,lowest_cash=min(a['opening_cash'],min(r['closing_cash'] for r in rows)),first_buffer_breach=0 if a['opening_cash']<a['minimum_cash'] else next((r['week'] for r in rows if r['buffer_headroom']<0),None),required_liquidity=max(0,a['minimum_cash']-min(a['opening_cash'],min(r['closing_cash'] for r in rows))),basis='Only committed funding entered. No automatic borrowing or probability-weighted pipeline cash.')


def three_statement(a):
    opening=a['opening'];fields(opening,['cash','receivables','net_ppe','payables','deferred_revenue','tax_payable','debt','equity']);num(opening['retained_earnings'],'retained_earnings',True)
    def difference(b):return b['cash']+b['receivables']+b['net_ppe']-sum(b[k] for k in ['payables','deferred_revenue','tax_payable','debt','equity','retained_earnings'])
    if abs(difference(opening))>.01:raise ValueError('Opening balance sheet must balance within ₹0.01')
    periods=a['periods'];count(len(periods),'period count');b=dict(opening);rows=[]
    keys=['billings','recognized_revenue','collections','cogs','opex','supplier_payments','depreciation','interest_paid','tax_expense','tax_paid','capex','equity_raised','debt_draw','debt_repayment']
    for i,p in enumerate(periods,1):
        fields(p,keys);old=dict(b)
        b['receivables']+=p['billings']-p['collections'];b['deferred_revenue']+=p['billings']-p['recognized_revenue']
        b['payables']+=p['cogs']+p['opex']-p['supplier_payments'];b['tax_payable']+=p['tax_expense']-p['tax_paid'];b['net_ppe']+=p['capex']-p['depreciation'];b['debt']+=p['debt_draw']-p['debt_repayment'];b['equity']+=p['equity_raised']
        for k in ['receivables','deferred_revenue','payables','tax_payable','net_ppe','debt']:
            if b[k]<-.01:raise ValueError(f'Period {i}: negative {k}; revise opening balances or period flows')
        gross=p['recognized_revenue']-p['cogs'];ebitda=gross-p['opex'];profit=ebitda-p['depreciation']-p['interest_paid']-p['tax_expense'];b['retained_earnings']+=profit
        operating=p['collections']-p['supplier_payments']-p['interest_paid']-p['tax_paid'];investing=-p['capex'];financing=p['equity_raised']+p['debt_draw']-p['debt_repayment'];b['cash']+=operating+investing+financing
        indirect=profit+p['depreciation']-(b['receivables']-old['receivables'])+(b['payables']-old['payables'])+(b['deferred_revenue']-old['deferred_revenue'])+(b['tax_payable']-old['tax_payable'])
        rows.append(dict(period=i,pnl=dict(revenue=p['recognized_revenue'],gross_profit=gross,ebitda=ebitda,depreciation=p['depreciation'],interest=p['interest_paid'],tax=p['tax_expense'],net_income=profit),cashflow=dict(operating=operating,investing=investing,financing=financing,net_change=operating+investing+financing,indirect_operating=indirect,reconciliation_difference=round(operating-indirect,8)),balance_sheet=dict(b),balance_check=round(difference(b),8)))
    return dict(rows=rows,first_cash_shortfall=next((r['period'] for r in rows if r['balance_sheet']['cash']<0),None),basis='Simplified linked monthly service-business statements. Billings create receivables and deferrals; recognition releases deferrals. COGS/opex accrue into payables; supplier payments settle those costs. Interest is paid and classified operating. Tax expense is supplied, not calculated. No inventory, dividends, asset disposals or indirect taxes.')


def workforce(a):
    months=count(a['months'],'months');rows=[dict(month=m,salary=0,employer_cost=0,one_off=0,total=0) for m in range(1,months+1)]
    for r in a['roles']:
        fields(r,['monthly_salary','employer_rate','recruitment_cost','equipment_cost']);count(r['headcount'],'headcount',10000);start=count(r['start_month'],'start_month');end=count(r['end_month'],'end_month')
        if end<start:raise ValueError('End month before start')
        for row in rows:
            if start<=row['month']<=end:
                salary=r['headcount']*r['monthly_salary'];extra=salary*r['employer_rate'];once=r['headcount']*(r['recruitment_cost']+r['equipment_cost']) if row['month']==start else 0
                row['salary']+=salary;row['employer_cost']+=extra;row['one_off']+=once;row['total']+=salary+extra+once
    return dict(rows=rows,total=sum(r['total'] for r in rows),basis='Founder, employees and contractors may be separate rows. Employer loading is user-supplied; not statutory payroll computation. Equipment is a cash item here, not a payroll expense classification.')


def cohorts(a):
    months=count(a['months'],'months');cohort_rows=[];totals=[dict(month=m,active_users=0,revenue=0,contribution=0,acquisition_spend=0) for m in range(1,months+1)]
    for c in a['cohorts']:
        start=count(c['start_month'],'start_month');fields(c,['users','monthly_arpu','monthly_variable_cost','monthly_churn','acquisition_spend'])
        if c['monthly_churn']>1:raise ValueError('Churn must be 0–1')
        if start>months:raise ValueError('Cohort start outside horizon')
        users=c['users'];cum=-c['acquisition_spend'];payback=None
        for month in range(start,months+1):
            if month>start:users*=1-c['monthly_churn']
            revenue=users*c['monthly_arpu'];contribution=users*(c['monthly_arpu']-c['monthly_variable_cost']);cum+=contribution
            if payback is None and cum>=0:payback=month-start+1
            t=totals[month-1];t['active_users']+=users;t['revenue']+=revenue;t['contribution']+=contribution
            if month==start:t['acquisition_spend']+=c['acquisition_spend']
        cohort_rows.append(dict(name=c['name'],ending_active_users=users,cumulative_contribution_after_cac=cum,payback_months=payback))
    return dict(rows=totals,cohorts=cohort_rows,basis='Monthly net ARPU and constant churn per acquisition cohort; full contribution in acquisition month. No prepaid billing or revenue-deferral modeling; use linked statements separately.')


def fundraise(a):
    fields(a,['opening_cash','minimum_cash','raise_cost_rate','lead_time_months']);cash=a['opening_cash'];lowest=cash;first=0 if cash<a['minimum_cash'] else None;rows=[]
    if a['raise_cost_rate']>=1:raise ValueError('Raise cost rate must be below 1')
    for i,p in enumerate(a['periods'],1):
        fields(p,['cash_inflows','cash_outflows']);cash+=p['cash_inflows']-p['cash_outflows'];lowest=min(lowest,cash)
        if first is None and cash<a['minimum_cash']:first=i
        rows.append(dict(month=i,unfunded_cash=cash))
    count(len(rows),'period count');net=max(0,a['minimum_cash']-lowest);gross=net/(1-a['raise_cost_rate'])
    return dict(rows=rows,net_capital_required=net,gross_raise_required=gross,estimated_raise_cost=gross-net,first_buffer_breach=first,start_raise_by_month=max(0,first-math.ceil(a['lead_time_months'])) if first is not None else None,basis='Required capital assumes one raise received before any buffer breach. Month 0 means start now; lead time is an explicit assumption, not a guarantee.')


def covenants(a):
    fields(a,['cash','debt','annual_cash_available','annual_debt_service']);num(a['annual_ebitda'],'annual_ebitda',True);rows=[]
    metrics={'minimum_cash':a['cash'],'minimum_dscr':a['annual_cash_available']/a['annual_debt_service'] if a['annual_debt_service'] else None,'maximum_net_leverage':(a['debt']-a['cash'])/a['annual_ebitda'] if a['annual_ebitda']>0 else None}
    for name,value in metrics.items():
        threshold=a['thresholds'].get(name)
        if threshold is None:rows.append(dict(metric=name,value=value,threshold=None,status='not_set',headroom=None));continue
        num(threshold,name);maximum=name.startswith('maximum');head=None if value is None else threshold-value if maximum else value-threshold
        rows.append(dict(metric=name,value=value,threshold=threshold,status='not_assessable' if head is None else 'pass' if head>=0 else 'breach',headroom=head))
    return dict(rows=rows,basis='User-defined management/lender thresholds only. Nonpositive EBITDA makes leverage not assessable. Debt service zero makes DSCR not assessable. Apply contractual definitions before use.')


def allocation(a):
    num(a['budget'],'budget');num(a['discount_rate'],'discount_rate');projects=a['projects']
    if not isinstance(projects,list) or not 1<=len(projects)<=18:raise ValueError('Supply 1–18 independent indivisible projects')
    items=[]
    for p in projects:
        num(p['initial_cost'],'initial_cost');count(len(p['future_cashflows']),'future cashflow periods');pv=0
        for t,f in enumerate(p['future_cashflows'],1):pv+=num(f,'cashflow',True)/(1+a['discount_rate'])**t
        items.append(dict(name=p['name'],cost=p['initial_cost'],npv=pv-p['initial_cost']))
    best_value=0;best=[];spent=0
    def solve(i,cost,value,chosen):
        nonlocal best_value,best,spent
        if i==len(items):
            if value>best_value:best_value=value;best=list(chosen);spent=cost
            return
        solve(i+1,cost,value,chosen)
        p=items[i]
        if cost+p['cost']<=a['budget']:solve(i+1,cost+p['cost'],value+p['npv'],chosen+[i])
    solve(0,0,0,[])
    return dict(projects=items,selected=[items[i]['name'] for i in best],total_npv=best_value,capital_used=spent,unallocated=a['budget']-spent,basis='Exact subset selection maximizing NPV under initial cash budget. Independent, indivisible projects; excludes dependencies, execution risk and future-period financing constraints.')


def board(a):
    num(a['minimum_cash'],'minimum_cash');rows=[]
    for r in a['metrics']:
        actual=r['actual'];target=r['target'];direction=r['direction']
        if direction not in ['higher','lower']:raise ValueError('Direction must be higher or lower')
        if actual is not None:num(actual,'actual',True)
        if target is not None:num(target,'target',True)
        delta=None if actual is None or target is None else actual-target
        rows.append(dict(name=r['name'],actual=actual,target=target,variance=delta,status='unknown' if delta is None else 'on_track' if (delta>=0 if direction=='higher' else delta<=0) else 'attention',owner=r['owner']))
    cash=a['cash']
    if cash is not None:num(cash,'cash',True)
    return dict(as_of=a['as_of'],cash=cash,cash_buffer_headroom=None if cash is None else cash-a['minimum_cash'],scorecard=rows,attention_items=[r['name'] for r in rows if r['status']=='attention'],unresolved_items=[r['name'] for r in rows if r['status']=='unknown'],decisions=a['decisions'],basis='Management input scorecard, not automatically reconciled actuals. Unknown actuals stay unknown; policy targets are explicitly supplied.')

CFO_ENGINES={'cfo-treasury':treasury,'cfo-three-statement':three_statement,'cfo-workforce':workforce,'cfo-cohorts':cohorts,'cfo-fundraise':fundraise,'cfo-covenants':covenants,'cfo-allocation':allocation,'cfo-board':board}
