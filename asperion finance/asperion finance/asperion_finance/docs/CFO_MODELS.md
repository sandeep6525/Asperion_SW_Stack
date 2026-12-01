# CFO models — v1.1

These eight executable models complement the original finance engines. Use CFO workspace in the browser or the authenticated model API. Examples are deliberately separated in `data/cfo_examples.json`; they do not assert actual Asperion cash, revenue, headcount cost or valuation. Company working templates are in `data/assumptions.json`. A saved illustrative example becomes a working assumption and must be reviewed before business use.

## 1. Integrated three-statement forecast

Inputs: reconciled opening cash, receivables, net PPE, payables, deferred revenue, tax payable, debt, contributed equity and retained earnings. The opening balance sheet must balance. Supply 1–120 monthly rows of billings, recognized revenue, collections, COGS, opex, supplier payments, depreciation, cash interest, tax expense/payment, capex, equity raised and debt movements.

Mechanism:
- Receivables = opening + billings − collections.
- Deferred revenue = opening + billings − recognized revenue.
- Payables = opening + COGS + opex − supplier payments.
- Net PPE = opening + capex − depreciation.
- Tax payable = opening + tax expense − tax paid.
- Profit = recognized revenue − COGS − opex − depreciation − interest − tax.
- Operating cashflow = collections − supplier payments − cash interest − tax paid.
- Investing cashflow = −capex.
- Financing cashflow = equity raised + debt draw − debt repayment.
- Retained earnings increase by profit. Closing cash increases by the three cashflow categories.

Every period reports a balance-sheet equation check and a direct/indirect operating-cashflow reconciliation. These should both equal zero within floating-point tolerance. Negative cash identifies a financing gap; negative receivables, deferred revenue, payable liabilities, net PPE or debt are rejected rather than silently treated as valid.

This service-business model assumes invoiced service value is initially deferred and subsequently recognized. Same-period recognized billings produce no net deferral. For prepaid annual subscriptions, bill and collect in the collection month, then recognize each service month. Inventory, asset disposals, dividends, tax-rate calculation, GST/TDS, accrued unpaid interest and lease accounting are outside this model. Actuals are not automatically loaded from the ledger, and calculated forecasts never post journals.

## 2. 13-week treasury

Supply exactly 13 weeks of collections, committed funding, payroll, vendors, tax, debt service, capex and other outflows, plus opening cash and a management-defined minimum cash reserve. Each week reconciles beginning cash + inflows − outflows. Outputs identify the first reserve breach, minimum forecast cash and additional liquidity needed to protect the reserve. Fundraising pipeline prospects should not be entered as committed receipts.

## 3. Workforce and founder costs

Inputs: forecast months and role rows with headcount, monthly salary, employer loading, hiring start/end month, recruitment and equipment costs. Salary/load accrue during active months; one-off costs occur on the start month. Founder pay is a separate role. Outputs show monthly and total cash cost. This is not payroll compliance or a capitalization policy; equipment cash must not also be counted in capex when integrating the plan. Empty roster means no modeled hires, not a verified zero employment budget.

## 4. Subscription cohorts

Each acquisition cohort supplies a start month, initial users, net monthly ARPU, variable cost per user, churn and acquisition spend. Users receive a full contribution in the acquisition month and churn from the following month. Outputs show total monthly users/revenue/contribution and cohort contribution payback. Revenue is monthly service revenue, not an annual-plan cash collection. No early refunds or prepaid billing assumption is implied.

## 5. Fundraising requirement and timing

Supply opening cash, reserve target, financing cost rate, lead time and monthly cash inflows/outflows excluding the proposed raise. Net capital needed = max(0, reserve − lowest projected cash), including opening cash. Gross raise = net need / (1−financing cost rate). The first reserve breach minus rounded-up lead time indicates the latest modeled start month, with 0 meaning start now. If the business is already below the reserve at opening, the first breach is month 0. This is a deterministic single-raise model, not a promise of investor availability or bank approval.

## 6. Debt and liquidity covenants

Inputs: cash, debt, annual EBITDA, annual cash available for debt service, annual debt service, and explicit thresholds. Outputs assess minimum cash, minimum DSCR and maximum net leverage with headroom. Missing thresholds remain `not_set`; zero debt service or nonpositive EBITDA produces `not_assessable` for the associated ratio. Contract-specific definitions, cure periods and lender reporting remain manual. Threshold examples are illustrative policy choices.

## 7. Capital allocation

Supply an initial cash budget, periodic discount rate and 1–18 independent projects, each with initial cost and future periodic cashflows. An exact subset search chooses indivisible projects maximizing aggregate NPV within the initial budget. It may choose no projects when all have negative NPV. It does not rank by vanity metrics or assume that all spending creates value. Dependencies, mandatory projects, mutually exclusive alternatives and future financing constraints require an extended model.

## 8. Board decision scorecard

Supply reporting date, cash, reserve target, metrics with actual/target/direction/owner, and decision items. The scorecard shows variance, on-track/attention status and unresolved inputs. Lower-is-better and higher-is-better metrics are supported. There are no invented targets or automatic traffic-light thresholds. This is an input-driven management report; it does not independently reconcile the reported figures to the ledger. Exported results include the model inputs used for that calculation.

## CFO operating rhythm

| Cadence | CFO responsibility | Required evidence |
|---|---|---|
| Weekly | Treasury reserve and funding gap; collections and commitments | Reconciled bank cash and documented committed inflows |
| Monthly | Linked statements, hiring affordability, cohort contribution and covenant headroom | Approved forecast assumptions, actual close, payroll/contract evidence |
| Quarterly | Capital allocation, financing strategy and board decisions | NPV alternatives, downside cases, approved risk appetite and accountable owners |
| Before raising | Net/gross requirement, lead time, existing dilution/ESOP model and capital authorization | Reconciled opening funds, legal/CA review, term sheet and use-of-funds plan |

Use separate saved input sets or exported result files for base/downside/upside cases. All model inputs use INR and decimal rates. No live market data, statutory tax rate or regulatory threshold is embedded.
