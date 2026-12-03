# Treasury & Capital Role-Based Access Control (RBAC) Matrix

## 1. Overview
Modules 10 through 13 handle sensitive corporate assets, liquid banking transactions, proprietary cap tables, and investor communications. Strict role permissions are enforced across frontend route guards and backend API decorators.

---

## 2. Granular Permissions Matrix

| Capability / Action | Route / API Endpoint | Admin | CFO (Approver) | Analyst (Maker) | Founder | Auditor | Investor / Board | Lender |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **Module 10: Banking & Cash** | | | | | | | | |
| View Cash Positions & Accounts | `GET /api/state` | ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ Full (Read) | ❌ Restricted | ✅ Cash Only |
| Unmask Bank Account Numbers | Frontend Action | ✅ Allowed | ✅ Allowed | ❌ Masked | ✅ Allowed | ❌ Masked | ❌ Masked | ❌ Masked |
| Add New Corporate Bank Account | `POST /api/records/bank_account` | ✅ Full | ✅ Full | ❌ 403 Forbidden | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Execute Inter-Bank Sweep | `POST /api/integrate/bank-transfer`| ✅ Full | ✅ Full | ❌ 403 Forbidden | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Execute Bank Reconciliation | `POST /api/calculate/bank-reconciliation`| ✅ Full | ✅ Full | ✅ Draft Only | ✅ Full | ✅ View Only | ❌ Restricted | ❌ Restricted |
| Commit Audited BRS Record | `POST /api/records/bank_reconciliation`| ✅ Full | ✅ Full | ❌ 403 Forbidden | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| **Module 11: Gateway Settlement**| | | | | | | | |
| View Settlement Batches & Log | `GET /api/state` | ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ Full (Read) | ❌ Restricted | ❌ Restricted |
| Post Settlement to GL | `POST /api/integrate/gateway-settlement`| ✅ Full | ✅ Full | ❌ 403 Forbidden | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Run MDR Simulation Engine | `POST /api/calculate/gateway-settlement`| ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ View Only | ❌ Restricted | ❌ Restricted |
| Ingest Webhook Settlement | `POST /api/webhooks/razorpay` | ✅ System | ✅ System | ❌ Forbidden | ✅ System | ❌ Forbidden | ❌ Forbidden | ❌ Forbidden |
| **Module 12: Cap Table & Waterfall**| | | | | | | | |
| View Full Cap Table & Donut | `GET /api/state` | ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ Full (Read) | ✅ Permitted | ❌ Restricted |
| Issue Shares / Add Shareholder | `POST /api/records/investor` | ✅ Full | ✅ Full | ❌ 403 Forbidden | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Run Dilution Simulation | `POST /api/calculate/dilution-simulator`| ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ Full | ❌ Restricted | ❌ Restricted |
| Run Exit Waterfall Engine | `POST /api/calculate/cap-table-waterfall`| ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ Permitted | ❌ Restricted |
| **Module 13: Investors & Stakeholders**| | | | | | | | |
| View Investor CRM & Directory | `GET /api/state` | ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ Full (Read) | ✅ Permitted | ❌ Restricted |
| Publish Quarterly Investor Memo| `POST /api/records/investor_update`| ✅ Full | ✅ Full | ❌ 403 Forbidden | ✅ Full | ❌ 403 Forbidden | ✅ Permitted | ❌ Restricted |
| Register Funding Pipeline Round | `POST /api/records/funding_pipeline`| ✅ Full | ✅ Full | ❌ 403 Forbidden | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| View Stakeholder Security Portal| UI View | ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ Isolated | ✅ Isolated |

---

## 3. Security Guardrails Summary
1. **Dual-Layer Enforcement**: Frontend hides unauthorized modals and action triggers; backend strictly enforces permissions with `403 Forbidden` responses.
2. **Account Masking Protection**: Prevents unauthorized disclosure of corporate banking details.
3. **Cryptographic Event Integrity**: All mutations write to SQLite `audit` table with cryptographic hash chaining (`prev_hash` $\rightarrow$ `hash`).
