# ASPERION FINANCE — REMAINING MODULES RBAC MATRIX

**Standard:** 10 Statutory Personas & 35 Granular Permissions  
**Enforcement:** Dual-Layer Enforcement (Frontend Nav/Route Guard + Backend Token Validation)

---

## 1. 10 Institutional Personas

1. `admin`: System Administrator & Superuser.
2. `approver`: Chief Financial Officer (CFO) & Financial Controller.
3. `analyst`: Financial Analyst & Operational Maker.
4. `viewer`: Statutory Auditor (Deloitte / Big-4 Standards Review Desk).
5. `founder`: Founder & CEO (Executive Promoter Group).
6. `investor`: Institutional Venture Capital (Alpha Peak Ventures Fund I).
7. `board`: Independent Non-Executive Board Director.
8. `lender`: Commercial Banking & Treasury Partner (HDFC Bank).
9. `tax_officer`: GSTN Directorate & Income Tax Statutory Officer.
10. `stakeholder`: ESOP Pool Trustee & Employee Beneficiary.

---

## 2. Granular Permissions Across the 11 Remaining Modules

| Module Route | Permission Key | Admin | Approver (CFO) | Analyst (Maker) | Founder | Auditor (Viewer) | Investors & Board |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|
| `/cfo-workspace` | `cfo_workspace.view` | ✅ Full | ✅ Full | ❌ Restricted | ✅ Full | ❌ Restricted | ❌ Restricted |
| `/ai-compute` | `ai_economics.view` | ✅ Full | ✅ Full | ✅ View/Sim | ✅ Full | ❌ Restricted | ❌ Restricted |
| `/batch-operations` | `batch_operations.view` | ✅ Execute | ✅ Execute | ✅ Draft | ✅ Execute | ❌ Restricted | ❌ Restricted |
| `/planning` | `planning.view` | ✅ Full | ✅ Full | ✅ Full | ✅ Full | ❌ Restricted | ❌ Restricted |
| `/financial-health` | `financial_health.view` | ✅ Full | ✅ Full | ✅ Full | ✅ Full | ✅ Read-Only | ✅ Read-Only |
| `/security` | `security_guardrails.view`| ✅ Admin | ✅ Governance | ❌ Restricted | ✅ Full | ✅ Audit Only | ❌ Restricted |
| `/reports` | `reports.view` | ✅ Export | ✅ Export | ✅ View | ✅ Export | ✅ Audit Read | ✅ Investor View |
| `/tax-compliance` | `tax_compliance.view` | ✅ Settle | ✅ Settle | ❌ Restricted | ✅ Settle | ✅ Audit View | ❌ Restricted |
| `/controls-close` | `controls_close.view` | ✅ Freeze | ✅ Review | ❌ Restricted | ✅ Review | ✅ Audit View | ❌ Restricted |
| `/connectors` | `connectors.view` | ✅ Config | ✅ Config | ✅ Test | ✅ View | ❌ Restricted | ❌ Restricted |
| `/scenarios` | `scenarios.view` | ✅ Full | ✅ Full | ✅ Run | ✅ Full | ❌ Restricted | ❌ Restricted |

---

## 3. Maker-Checker Segregation of Duties

- **Voucher Posting:** Only `admin`, `approver`, and `founder` can invoke `/api/journals`, `/api/journals/batch`, and `/api/integrate/*`.
- **Period Close:** Strictly restricted to `admin` persona with pre-close checklist verification.
- **Audit Verification:** Anyone with `audit.view` can inspect the immutable chain, but only `admin`, `approver`, and `viewer` can trigger deep cryptographic HMAC verification.
