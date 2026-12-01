# Pilot-to-production implementation boundary

The supplied application is a single-process, local internal tool. The Python standard-library HTTP server is not a hardened public application server. Dockerfile preserves loopback binding and is an image-build reference, not a ready network deployment.

Before organizational rollout: replace static tokens with organization SSO/MFA and session lifecycle; use a production framework with request timeouts, throttling and TLS; implement record-specific journal maker-checker approval and signed posting evidence; add entity-level authorization; use PostgreSQL transactions and migrations for concurrent teams; configure external immutable audit retention and encrypted, restore-tested backups. Add automated end-to-end browser tests before changes to the UI. None of these integrations is represented as already enabled.

Implement connectors using provider sandboxes and verified contracts for bank feeds, Razorpay settlement/refund reconciliation, HR/payroll, invoicing and statutory filing. No credentials are bundled. Never infer a payment or filing action from a register approval. Add provider idempotency keys and reconciliation controls before enabling automated posting.

Finance-specific work: extend the simplified linked CFO statements to inventory, indirect taxes and broader accruals; extend cohort forecasts to prepaid plans and refunds; multi-round cap tables and preference waterfalls, statutory share rounding and issue documentation review, import validation, automated recurring recognition and depreciation, evidence attachment storage, reconciliation matching and exception queues.

Source data and assumptions require owner sign-off. Do not treat a mathematically valid output as independently verified valuation, bank sanction or legal compliance. Current Indian tax rates, forms, thresholds and OPC conversion requirements are deliberately not encoded.
