# CFO Workspace API & Decision Models Reference

## Overview
The CFO Workspace provides 8 analytical decision engines exposed via `POST /api/calculate/{engineKey}` and integrated into the React frontend.

## Registered Models

### 1. `cfo-three-statement`
- **Purpose:** 12-month integrated Ind AS 1 forecasting connecting P&L, Balance Sheet, and Statement of Cash Flows.
- **Inputs:** `opening` balance sheet dictionary (cash, receivables, net_ppe, payables, deferred_revenue, tax_payable, debt, equity, retained_earnings), `months`, `growth_rate`.
- **Outputs:** `rows` array containing `period`, `pnl`, `balance_sheet`, `cashflow`, and `balance_check` (verifying Assets = Liabilities + Equity at each step).

### 2. `cfo-treasury`
- **Purpose:** 13-week direct cash forecasting with safety buffer headroom.
- **Inputs:** `opening_cash`, `minimum_cash`, `weeks` (array of 13 objects with collections, funding, payroll, vendor, tax, debt_service, capex).
- **Outputs:** `rows` (weekly closing cash, inflows, outflows, buffer headroom), `lowest_cash`, `first_buffer_breach`, `required_liquidity`.

### 3. `cfo-workforce`
- **Purpose:** Workforce headcount ramp, payroll loading, and one-off recruitment cash planning.
- **Inputs:** `roles` array (role, headcount, monthly_salary, employer_rate, start_month, end_month), `months`.
- **Outputs:** `rows` (monthly salary, employer cost, one-off costs, total), `total` cumulative outlay.

### 4. `cfo-cohorts`
- **Purpose:** Subscriber cohort retention, ARPU, churn, and CAC payback horizon.
- **Inputs:** `cohorts` array (name, start_month, users, monthly_arpu, monthly_churn, acquisition_spend).
- **Outputs:** `cohorts` array with `ending_active_users`, `cumulative_contribution_after_cac`, and `payback_months`.

### 5. `cfo-fundraise`
- **Purpose:** Capital requirements, dilution buffering, and campaign lead-time milestone planning.
- **Inputs:** `opening_cash`, `minimum_cash`, `raise_cost_rate`, `lead_time_months`, `periods`.
- **Outputs:** `net_capital_required`, `gross_raise_required`, `start_raise_by_month`.

### 6. `cfo-covenants`
- **Purpose:** Bank loan and NBFC covenant surveillance (Debt/EBITDA, DSCR, Minimum Liquidity).
- **Inputs:** `cash`, `debt`, `annual_ebitda`, `annual_debt_service`.
- **Outputs:** `rows` (metric, actual value, contract threshold, headroom, pass/fail status).

### 7. `cfo-allocation`
- **Purpose:** Capital rationing, project NPV prioritization, and profitability index ranking.
- **Inputs:** `budget`, `projects` array (name, initial_cost, future_cashflows, discount_rate).
- **Outputs:** `selected` projects list, `capital_used`, `total_npv`.

### 8. `cfo-board`
- **Purpose:** Fiduciary board performance variance scorecard.
- **Inputs:** `actuals` and `targets` across Key Financial Indicators.
- **Outputs:** `rows` with actual vs target delta and board approval status (`on_track` or `review_required`).
