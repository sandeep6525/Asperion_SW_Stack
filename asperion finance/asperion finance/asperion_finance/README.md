# Asperion / YuktiPrep Finance Workbench v1.1 — CFO Edition

A runnable, dependency-free Python finance application with browser UI and SQLite persistence. Designed for founder/CFO planning and an internal finance pilot. Not an audited ERP or statutory filing system.

## Run

Requires Python 3.11+. Extract the ZIP, open a terminal in this directory, then:

```sh
python -m finance.server
```

Windows: double-click `run.bat` or run the command above. Linux/macOS: `sh run.sh`.
Open http://127.0.0.1:8080 and paste the local access token printed in the terminal. No pip install or internet connection is needed.
The server binds only to loopback. The token is kept in browser memory and expires when the default server session restarts. Data persists in `data/finance.db`.

## CFO models added in v1.1

Open **CFO workspace** after connecting. Eight new models cover linked three-statement planning, 13-week treasury, workforce/founder cost planning, subscriber cohorts, funding requirements/timing, debt covenants, capital allocation and a board decision scorecard. Each model supports saved inputs and downloadable JSON results. `Load illustrative example` uses clearly separated sample data; company inputs stay unfilled until confirmed.

Existing database assumptions remain intact; newly introduced model defaults are merged when reading old settings. Back up your database, replace source files, and point FINANCE_DB at the existing database if its location changes. No schema change is needed.

Read `docs/CFO_MODELS.md` for inputs, formulas, constraints and CFO review cadence.

## Included

- Corporate finance: funding rounds, whole-share issuance, premium, authorized capital checks, founder dilution, post-round ESOP pool, DCF, NPV, payback and WACC.
- Financial management: up to 120 monthly cash projection periods, breakeven, cash shortfall, budget variance, operating and subscription KPIs, tax-exclusive unit economics, CAC and contribution LTV.
- Treasury: amortization and first-year DSCR; reproducible cash scenario simulation.
- Accounting: immutable balanced double-entry journals, integer-paise storage, chart of accounts, all-date trial balance, P&L, balance sheet, product-segment statements, linked reversal entries, CSV export.
- Revenue operations: equal-month subscription recognition schedules, including final rounding adjustment; deferred revenue account.
- Finance registers: budgets, invoices, bills, bank reconciliation evidence, tax calendar, fixed assets, funding pipeline, risks, controls, month close, subscriptions and cost allocations.
- Governance: draft → submitted → approved/rejected → completed, maker/approver separation for register approval, optimistic record versions, role checks, unique journal references, period locks and transactional audit events.

## Your starting inputs

User-reported historical figures are stored in `data/assumptions.json`: ₹12 lakh development spend, ₹3.5 lakh monthly operating spend, 200 registered users, ₹1 lakh paid-up capital, ₹10 lakh authorized capital, ₹1 face value, and ₹30–40 lakh founder contribution range. Reconfirm their dates, scope and reconciliation. None creates an opening journal automatically. Historical spend is not opening cash, registered users are not paying subscribers, and founder cash does not establish valuation or cost of equity.

Unknown prices, cash balances, churn, CAC and valuation remain `null`. Calculators reject incomplete inputs. DCF, debt, appraisal and variance examples are illustrative, not valuations or approved loan terms. All rates are decimal fractions.

## First working session

1. Connect; review known input context.
2. Models: choose an engine, complete JSON inputs, calculate and optionally save assumptions.
3. Ledger: replace the example journal with reconciled opening balances. Use account 2100 for advance subscription collections and recognize revenue separately.
4. Workflows: create risk, budget and close records with owner, due date and evidence. Note record ID and version when progressing status.
5. Configure two users for maker/approver separation. Approvals do not automatically post journals.
6. Review ledger, lock reviewed periods and export trial balance. Follow the operating guide before live use.

## Multiple users and roles

Set `FINANCE_USERS` to a JSON object before launch; use long random tokens:

```json
{"founder":{"token":"REPLACE_WITH_RANDOM_SECRET_1","role":"admin"},"analyst":{"token":"REPLACE_WITH_RANDOM_SECRET_2","role":"analyst"},"reviewer":{"token":"REPLACE_WITH_RANDOM_SECRET_3","role":"approver"},"auditor":{"token":"REPLACE_WITH_RANDOM_SECRET_4","role":"viewer"}}
```

Load secrets using your OS environment or secret manager, not source control. Admin: posting, records, approvals and closing. Analyst: models, assumptions, draft records, submission/completion. Approver: posting and record approvals. Viewer: read/export only. Read access covers the whole organization; no entity-level isolation. Journals are posted directly by authorized approvers and do not use the register approval workflow. Audit data is application append-only but a database administrator can alter it.

## Verification

```sh
python -m unittest discover -s tests -v
node --check web/app.js
```

See `docs/API.md`, `docs/OPERATING_MODEL.md`, `docs/MODEL_DICTIONARY.md`, `docs/PRODUCTION.md` and `docs/SOURCES.md`.

## Scope and limitations

This is a complete runnable internal pilot, with implemented calculation and accounting engines and generic finance registers. Invoices/bills are register records, not auto-posting subledgers; bank reconciliation records evidence but does not match imported bank feeds. No payment initiation, bank integration, invoice PDF, GST/TDS computation or filing, payroll calculation, PAS-3 filing, SSO/MFA, attachment upload, consolidation across legal entities, automated depreciation, actual cashflow classification, currency conversion, or asynchronous integrations. No live market or tax rates. The new CFO model links a simplified service-business P&L, balance sheet and cashflow forecast. It is separate from the actual ledger and excludes inventory, indirect tax, dividends and asset disposals. No investment recommendation or lending eligibility decision is automated.
