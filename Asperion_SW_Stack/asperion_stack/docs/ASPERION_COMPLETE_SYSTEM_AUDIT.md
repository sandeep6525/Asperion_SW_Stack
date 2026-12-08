# Asperion OS — Complete System Audit

**Date:** 2026-12-08  
**Scope:** 27 Operating Modules + 3 Dedicated Portals (`33` FastAPI routers, `31` React views, `147` SQLAlchemy models)  
**Active Database:** SQLite (`asperion.db`, WAL mode) — `.env` absent; PostgreSQL migration script ready at `scripts/migrate_sqlite_to_postgres.py`.

## 1. Executive Audit Summary
- **Backend API & RBAC:** All `33` FastAPI routers mounted in `app/main.py` are mapped in `API_PREFIX_MODULE_MAP` (`app/core/security.py`). All `/api/v1/*` non-auth endpoints enforce Bearer JWT + RBAC + action-level permissions.
- **Organization Hierarchy:** Implemented full `SUPER_ADMIN -> DEPARTMENT -> DEPARTMENT HEAD -> STAFF` hierarchy (`POST /api/v1/organization/departments/{dept_id}/staff`, `can_delegate` control, department ceilings, explicit `DENY`, and immediate revocation).
- **Critical Gaps Fixed During Audit:**
  1. **Unauthenticated File/Report Downloads (31 links across 10 views):** Replaced raw `<a href="/api/v1/...">` links (which failed with `401` due to missing `Authorization` header) with `downloadWithAuth` in `frontend/src/utils/authenticatedDownload.ts` across `VaultView`, `HRMSView`, `SecOpsView`, `TeamsView`, `SharePointView`, `TrainingView`, `ITSMView`, `EmployeePortalView`, `ClientPortalView`, and `VendorPortalView`.
  2. **Hardcoded Fallback Arrays (`AICloudView.tsx`):** Removed static sample initializers for `models`, `mcps`, `cloudNodes`, `certs`, and `alertRules` so UI state reflects live database responses.
  3. **SDLC ADR Creation (`app/schemas/sdlc.py`, `app/api/sdlc.py`):** Added `status` support to `ADRCreate` instead of unconditionally ignoring input status.
  4. **SecOps Passkey Adoption Metric (`app/api/analytics.py`):** Added fallback to `PasskeyCredential` when `IAMCredential` has `0` rows.
  5. **Module Metadata (`frontend/src/types/modules.ts`):** Corrected `crypto-tools` endpoint metadata from `/api/v1/ai-cloud/certificates` to `/api/v1/crypto/hash`.
- **Remaining Known Limitations / Unimplemented Items:**
  - `EmployeePortalView.tsx`: "Download Form 16 (TRACES)" button displays an informational notice (`Form 16 ... available after Q4 TDS return filing`) rather than a live TRACES integration.
  - `AICloudView.tsx` & `HRMSView.tsx` fallback CTC helper: `HRMSView.tsx` keeps a local fallback CTC preview if `/api/v1/hrms/calc-ctc` is unreachable.
  - `CAMPAIGN_APPROVAL` workflow in `OrganizationView` is configuration/audit-only (no Marketing Campaign execution engine).

## 2. Module Status Matrix
| Module | Frontend | API | Database | RBAC | Chrome Test | Status |
|---|---|---|---|---|---|---|
| Executive MIS (`dashboard`) | `DashboardView.tsx` | `/api/v1/dashboard/*` | Live SQLAlchemy | `VIEW` / Role-scoped | PASS | **PASS** |
| Governance & OPC (`governance`) | `GovernanceView.tsx` | `/api/v1/governance/*` | `entity_masters`, `board_resolutions`, etc. | `ADMIN`/Role-scoped | PASS | **PASS** |
| CRM & Contracting (`crm`) | `CRMView.tsx` | `/api/v1/crm-enterprise/*`, `/api/v1/crm-legal/*` | `prospects`, `opportunities`, `client_contracts` | Module + Dept RBAC | PASS | **PASS** |
| Finance, Tax & AP/AR (`finance`) | `FinanceView.tsx` | `/api/v1/finance/*` | `invoices`, `ap_bills`, `chart_of_accounts` | `FINANCE_HEAD`/`DIRECTOR` | PASS | **PASS** |
| Finance Workbench (`finance-workbench`) | `FinanceWorkbenchView.tsx` | `/api/v1/finance-workbench/*` | `journals`, `lines`, `audit`, `closed_periods` | Proxy + Role map | PASS | **PASS** |
| HRMS & CTC (`hrms`) | `HRMSView.tsx` | `/api/v1/hrms/*`, `/api/v1/attendance/*` | `employees`, `payroll_records`, `leaves` | `HR_HEAD`/Dept RBAC | PASS | **PASS** |
| PMO & Delivery (`pmo`) | `PMOView.tsx` | `/api/v1/pmo/*` | `projects`, `wbs_tasks`, `raid_items` | `DELIVERY_HEAD`/Dept | PASS | **PASS** |
| SDLC & DevSecOps (`sdlc`) | `SDLCView.tsx` | `/api/v1/sdlc/*` | `adrs`, `defects`, `releases` | `DELIVERY_HEAD`/`SOC_LEAD` | PASS | **PASS** |
| Vendor Procurement (`procurement`) | `ProcurementView.tsx` | `/api/v1/procurement/*` | `vendors`, `vendor_contracts`, `grns` | Role-scoped | PASS | **PASS** |
| Guardrails (`guardrails`) | `GuardrailsView.tsx` | `/api/v1/guardrails/*` | `guardrail_rules`, etc. | Role-scoped | PASS | **PASS** |
| ISO Standards (`iso-standards`) | `ISOStandardsView.tsx` | `/api/v1/iso-standards/*` | `iso_certifications`, `iso_controls` | Role-scoped | PASS | **PASS** |
| AI APIs & Multi-Cloud (`ai-cloud`) | `AICloudView.tsx` | `/api/v1/ai-cloud/*` | `ai_model_configs`, `mcp_servers` | Role-scoped | PASS | **PASS** |
| Agentic AI (`agentic-ai`) | `AgenticAIView.tsx` | `/api/v1/agentic-ai/*` | `enterprise_agents`, `agentic_missions` | Role-scoped | PASS | **PASS** |
| Operations & BCP/DR (`operations`) | `OperationsView.tsx` | `/api/v1/operations/*` | `bcp_dr_snapshots`, `dpdp_consents` | Role-scoped | PASS | **PASS** |
| Cryptography & PKI (`crypto-tools`) | `CryptoToolsView.tsx` | `/api/v1/crypto/*` | Stateless/audit | Role-scoped | PASS | **PASS** |
| IT, Cloud & Passkeys (`infrastructure`) | `InfrastructureView.tsx` | `/api/v1/infrastructure/*` | `it_assets`, `passkey_credentials` | `SOC_LEAD`/Role | PASS | **PASS** |
| SecOps & CERT-In (`secops`) | `SecOpsView.tsx` | `/api/v1/cybersecurity/*` | `security_incidents`, `threat_intel_indicators` | `SOC_LEAD`/Role | PASS | **PASS** |
| Master Document Vault (`vault`) | `VaultView.tsx` | `/api/v1/vault/*` | Filesystem + metadata | Role + `downloadWithAuth` | PASS | **PASS** |
| Strategy & KPIs (`strategy`) | `StrategyView.tsx` | `/api/v1/strategy/*` | `strategic_kpis`, `roadmap_items` | Role-scoped | PASS | **PASS** |
| Visual Intelligence (`analytics`) | `AnalyticsView.tsx` | `/api/v1/analytics/*` | Live SQLAlchemy aggregations | Role-scoped | PASS | **PASS** |
| Internal Service Desk (`internal-support`) | `InternalSupportView.tsx` | `/api/v1/internal-support/*` | `internal_tickets`, `notifications` | Role-scoped | PASS | **PASS** |
| ITSM & CMDB (`itsm`) | `ITSMView.tsx` | `/api/v1/itsm/*` | `cmdb_nodes`, `change_records`, `slas` | Role-scoped | PASS | **PASS** |
| Asperion Teams (`teams`) | `TeamsView.tsx` | `/api/v1/communications/*` | `comm_channels`, `comm_messages` | Authenticated + Dept | PASS | **PASS** |
| SharePoint & SOPs (`sharepoint`) | `SharePointView.tsx` | `/api/v1/sharepoint/*` | `knowledge_articles`, `community_questions` | Authenticated + Dept | PASS | **PASS** |
| Training Academy (`training`) | `TrainingView.tsx` | `/api/v1/training/*` | `training_tracks`, `training_modules` | Authenticated + Dept | PASS | **PASS** |
| User Governance Compat (`admin-users`) | `UserManagementView.tsx` | `/api/v1/admin/users/*` | `user_accounts`, `audit_logs` | `DIRECTOR` only | PASS | **PASS** |
| Org, Depts & RBAC (`organization`) | `OrganizationView.tsx` | `/api/v1/organization/*` | `departments`, `department_members`, `department_permissions`, `organization_audit_logs` | `DIRECTOR` / Scoped `HEAD` | PASS | **PASS** |
| Employee Portal (`portal-employee`) | `EmployeePortalView.tsx` | `/api/v1/portals/employee/*` | `employees`, `leave_records`, `attendance_records` | `EMPLOYEE`/Self-scoped | PARTIAL (Form 16 notice) | **PARTIAL** |
| Client Portal (`portal-client`) | `ClientPortalView.tsx` | `/api/v1/portals/client/*` | `projects`, `invoices`, `support_tickets` | `CLIENT`/Tenant-scoped | PASS | **PASS** |
| Vendor Portal (`portal-vendor`) | `VendorPortalView.tsx` | `/api/v1/portals/vendor/*` | `vendors`, `purchase_orders`, `grns`, `ap_bills` | `VENDOR`/Tenant-scoped | PASS | **PASS** |
