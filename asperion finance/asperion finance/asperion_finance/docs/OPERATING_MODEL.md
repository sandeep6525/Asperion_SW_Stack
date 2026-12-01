# Finance operating model

Asperion is the configured legal entity; YuktiPrep and Services are product segments. No invented subsidiary or separate YuktiPrep legal balance sheet. Shared expenses remain in Corporate until a reviewed allocation journal is entered.

| Process | Owner | Mechanism and evidence | Review |
|---|---|---|---|
| Capital assessment | Founder + CA | Funding pipeline, cap table output, cash requirements, capital authorization review, term-sheet evidence | Per funding event |
| Planning | Founder / finance analyst | Save assumptions; compare base, downside and upside runs; approved budget register | Monthly |
| Sales to cash | Growth + finance | Invoice/subscription register; collection reference; deferred and recognized revenue journals | Daily collections, monthly recognition |
| Procure to pay | Requester + approver | Bill record → submit → independent approval → separate journal → payment evidence | Weekly |
| Treasury | Founder | Reconciled cash journal, debt schedules, shortfall projection, bank evidence | Weekly |
| Capital expenditure | Founder + operations | Asset record, acquisition journal, useful-life decision and depreciation journal | Monthly |
| Compliance | External CA / company secretary | Tax-calendar tasks, due dates verified externally, filing evidence reference | Monthly/event based |
| Risk | Named risk owner | Likelihood × impact (1–5 each), mitigation, residual assessment, evidence | Monthly |
| Performance | Founder + growth | Segment P&L, contribution, CAC, MRR retention and variance outputs | Weekly/monthly |
| Close | Finance + founder | Reconciliations, independent review record, period lock, export and backup | Monthly |

## Risk taxonomy and escalation

Track liquidity, collections, customer concentration, pricing, AI cost volatility, cyber loss, fraud, compliance, operational availability and key-person dependence. Score likelihood/impact explicitly; record rationale and source. Scores are prioritization aids, not probabilities. Set appetite thresholds by approved policy: for example, management can designate 15+ as escalated, but the application does not automatically prescribe an appetite or send alerts.

Fields beyond title/owner are configurable register payloads. Suggested risk fields: due_date, likelihood, impact, mitigation, residual_likelihood, residual_impact, residual_score, evidence, contingency_cash and review_date. Only inherent likelihood/impact are validated by the risk module; residual scoring and evidence are reviewer responsibilities.

## Close sequence

1. Reconcile cash to statements; resolve unexplained differences.
2. Verify receivable/payable balances against counterparties and registers.
3. Reconcile subscriptions, deferrals and recognition; review refunds and disputes.
4. Post payroll, vendor costs, depreciation, interest and reviewed tax entries.
5. Review product allocations; avoid recording the same expense twice.
6. Validate trial balance and balance-sheet difference, variance and debt schedules.
7. Record independent review and evidence in close tasks; close the period.
8. Export and create a consistent SQLite backup. Closed periods have no UI reopening route. Corrections normally post in the next open period with reference to the original.

## Reversals

Do not update a posted journal. Post an exactly opposite journal with a unique reference, original ID in reversal_of, same entity/segment and a correction memo. Then post the corrected transaction. The reversal must fall in an open period.
