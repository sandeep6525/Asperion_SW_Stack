# Financial models and conventions

INR currency; prices and costs in input units. Rates use decimals, not percentages. Accounting transactions allow at most 2 decimal places and use integer paise. Planning uses floating-point arithmetic and rounds only displayed monthly output.

| Engine | Mechanism | Decision use and limits |
|---|---|---|
| forecast | Users_t = users_(t-1) × (1-churn) + new users; revenue = users × monthly price; EBITDA = revenue − variable costs − operating spend − marketing | Immediate monthly cash collections only. Funding and capex occur in month 1. Opex must exclude separately entered marketing and variable costs. No GST, depreciation, working capital or debt service. Negative cash is a funding gap. |
| capital | Issue price = pre-money / existing shares; round new shares upward; post = pre-money + actual proceeds | Existing ordinary shares assumed founder-owned. ESOP pool is created after investment and dilutes founder and investor proportionally; not a pre-money pool top-up. Existing fully diluted investors/options must be modeled separately. Authorized-capital test uses face value, not premium. |
| unit-economics | Net revenue = tax-inclusive price / (1+tax rate); contribution = net revenue − gross-price gateway fees − term costs | Costs must cover entire plan term. Plan duration supports monthly, quarterly, annual and 15-month comparisons by separate model runs. Fee tax, refunds, channel attribution and cohort behavior excluded. |
| appraisal | NPV = sum of CF_t / (1+r)^t, including CF_0; interpolated undiscounted payback | Rate period must match cashflow period. No IRR solver or reinvestment assumption. |
| debt | Equal periodic repayment at annual rate /12; full amortization | No fees, moratorium, rate resets or prepayments. DSCR uses user annual cash available divided by payments during first 12 or fewer months. |
| wacc | E/(D+E) × Ke + D/(D+E) × Kd × (1-tax) | Market value weights and usable tax deductions assumed. No automatic cost-of-equity estimate. Founder investment is not a financing opportunity-cost rate. |
| simulation | Seeded triangular acquisition multiplier (0.5, 1, 1.5) and opex multiplier (0.9, 1, 1.3), fixed within each trial | Illustrative sensitivity distributions; P10/P50/P90 ending cash and shortfall frequency; no calibrated probabilities or dependencies. |
| dcf | PV annual unlevered FCF + Gordon terminal PV; equity = EV − debt + cash | Annual discount rate > terminal growth. No automatic defensible startup valuation; compare to funding negotiations and independently assessed evidence. |
| metrics | Gross profit, EBITDA, EBIT, PAT, MRR, ARR run rate, NRR/GRR, current/quick ratio, DSO/DPO/DIO, CCC and CAC | All financial inputs must use consistent periods. ARR is a run rate, not recognized annual revenue. Receivables/payables/inventory should be average balances for turnover metrics. |
| variance | Actual − budget; favorable sign depends on revenue/expense | Zero-budget percentage variance is null. |
| recognition | Contract value split over N service months, remainder in final month | No partial-month proration, refund obligations or automatic ledger posting. |

Unknowns return errors or null ratios rather than fabricated values. DCF example cashflows, lending rates and project discount rates are illustrative. SaaS LTV assumes constant churn and contribution; at zero churn LTV is unknown rather than infinite. No external pricing or tax assumptions are embedded.

## Example subscription journal mechanism

For an illustrative tax-free ₹12,000 annual collection: debit cash ₹12,000 / credit deferred revenue ₹12,000. Each service month debit deferred revenue ₹1,000 / credit subscription revenue ₹1,000. Enter tax liabilities separately according to a reviewed policy; do not hard-code a statutory tax classification from this example.
