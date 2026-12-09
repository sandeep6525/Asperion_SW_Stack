# Asperion OS — Module Integration Matrix (All 30 Registered Modules)

**Date:** 2026-12-08  
**Registry Source:** `app/core/permissions.py` (`MODULE_PERMISSION_REGISTRY`) & `app/core/security.py` (`API_PREFIX_MODULE_MAP`)

| # | Module ID | Frontend View | API Prefix | Primary Scope | RBAC & Scope Integration | Status |
|---|---|---|---|---|---|---|
| 1 | `dashboard` | `DashboardView.tsx` | `/api/v1/dashboard/` | `ORGANIZATION` | Pillar-filtered live SQL KPIs + `ScopeContextBar` | Verified |
| 2 | `governance` | `GovernanceView.tsx` | `/api/v1/governance/` | `ORGANIZATION` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 3 | `crm` | `CRMView.tsx` | `/api/v1/crm-enterprise/`, `/api/v1/crm-legal/` | `DEPARTMENT` | Prefix RBAC + `ScopeContextBar` | Verified |
| 4 | `finance` | `FinanceView.tsx` | `/api/v1/finance/` | `ORGANIZATION` | Prefix RBAC + `ScopeContextBar` (628 journals preserved) | Verified |
| 5 | `finance-workbench` | `FinanceWorkbenchView.tsx` | `/api/v1/finance-workbench/` | `ORGANIZATION` | `useAuth` + prefix RBAC + immutable audit hash chain | Verified |
| 6 | `hrms` | `HRMSView.tsx` | `/api/v1/hrms/`, `/api/v1/attendance/` | `DEPARTMENT` | Scope-aware `list_employees`/`list_leaves` + `ScopeContextBar` | Verified |
| 7 | `pmo` | `PMOView.tsx` | `/api/v1/pmo/` | `DEPARTMENT` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 8 | `sdlc` | `SDLCView.tsx` | `/api/v1/sdlc/` | `DEPARTMENT` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 9 | `procurement` | `ProcurementView.tsx` | `/api/v1/procurement/` | `ORGANIZATION` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 10 | `guardrails` | `GuardrailsView.tsx` | `/api/v1/guardrails/` | `GLOBAL` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 11 | `iso-standards` | `ISOStandardsView.tsx` | `/api/v1/iso/`, `/api/v1/iso-standards/` | `ORGANIZATION` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 12 | `ai-cloud` | `AICloudView.tsx` | `/api/v1/ai-cloud/` | `GLOBAL` | Prefix RBAC (`DIRECTOR` only) + `ScopeContextBar` | Verified |
| 13 | `agentic-ai` | `AgenticAIView.tsx` | `/api/v1/agentic-ai/` | `GLOBAL` | Prefix RBAC (`DIRECTOR` only) + `ScopeContextBar` | Verified |
| 14 | `operations` | `OperationsView.tsx` | `/api/v1/operations/` | `ORGANIZATION` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 15 | `crypto-tools` | `CryptoToolsView.tsx` | `/api/v1/crypto/` | `GLOBAL` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 16 | `infrastructure` | `InfrastructureView.tsx` | `/api/v1/infrastructure/` | `ORGANIZATION` | Prefix RBAC + `ScopeContextBar` | Verified |
| 17 | `secops` | `SecOpsView.tsx` | `/api/v1/secops/`, `/api/v1/cybersecurity/` | `GLOBAL` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 18 | `vault` | `VaultView.tsx` | `/api/v1/vault/` | `DEPARTMENT` | Prefix RBAC + `ScopeContextBar` | Verified |
| 19 | `strategy` | `StrategyView.tsx` | `/api/v1/strategy/` | `ORGANIZATION` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 20 | `analytics` | `AnalyticsView.tsx` | `/api/v1/analytics/` | `ORGANIZATION` | Prefix RBAC + `ScopeContextBar` + real SQL metrics | Verified |
| 21 | `internal-support` | `InternalSupportView.tsx` | `/api/v1/internal-support/`, `/api/v1/tickets/` | `OWN` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 22 | `itsm` | `ITSMView.tsx` | `/api/v1/itsm/` | `ORGANIZATION` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 23 | `teams` | `TeamsView.tsx` | `/api/v1/communications/` | `TEAM` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 24 | `sharepoint` | `SharePointView.tsx` | `/api/v1/sharepoint/` | `ORGANIZATION` | Prefix RBAC + `ScopeContextBar` + audit logs | Verified |
| 25 | `training` | `TrainingView.tsx` | `/api/v1/training/` | `OWN` | Prefix RBAC + `ScopeContextBar` | Verified |
| 26 | `admin-users` | `UserManagementView.tsx` | `/api/v1/admin/` | `GLOBAL` | `useAuth` + `require_superadmin` + audit logs | Verified |
| 27 | `organization` | `OrganizationView.tsx` | `/api/v1/organization/` | `DEPARTMENT` | `useAuth` + dept authority + delegation ceilings + audit | Verified |
| 28 | `portal-employee` | `EmployeePortalView.tsx` | `/api/v1/employees*`, `/api/v1/portals/employee/` | `OWN` | Token-bound `/employees/me` + role/dept scoped directory | Verified |
| 29 | `portal-client` | `ClientPortalView.tsx` | `/api/v1/portals/client/` | `ORGANIZATION` | `useAuth` + `_enforce_client_scope` (`403` cross-client) | Verified |
| 30 | `portal-vendor` | `VendorPortalView.tsx` | `/api/v1/portals/vendor/` | `ORGANIZATION` | `_enforce_vendor_scope` (`403` cross-vendor) | Verified |
