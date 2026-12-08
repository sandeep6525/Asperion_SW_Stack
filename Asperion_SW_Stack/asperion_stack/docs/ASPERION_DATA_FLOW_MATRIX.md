# Asperion OS — End-to-End Data Flow Matrix

Every core feature follows the strict 10-stage pipeline:
`React View -> Axios (Bearer JWT) -> rbac_auth_middleware -> FastAPI Router -> Pydantic Validation -> Business Logic -> SQLAlchemy / Finance Transaction -> JSON/Blob Response -> React State Update -> UI Refresh`.

| Module | Frontend Page | API Endpoint(s) | Service / Engine | Primary DB Tables | Permission Key | Verified Result |
|---|---|---|---|---|---|---|
| Auth & Session | `LoginPage.tsx`, `AuthContext.tsx` | `/api/v1/auth/{login,me,logout,impersonate}` | `app/core/security.py` | `user_accounts`, `revoked_tokens` | Public (`login`) / Bearer (`me`) | PASS (`USR-DIR-001`..`USR-VND-001`) |
| Org & Hierarchy | `OrganizationView.tsx` | `/api/v1/organization/*` | `app/api/organization.py` | `departments`, `department_members`, `department_permissions`, `organization_audit_logs` | `organization`, `admin-users` | PASS (`19/19` tests + Chrome E2E) |
| User Admin Compat | `UserManagementView.tsx` | `/api/v1/admin/users/*` | `app/api/admin_users.py` | `user_accounts`, `audit_logs` | `DIRECTOR` (`require_superadmin`) | PASS |
| Executive MIS | `DashboardView.tsx` | `/api/v1/dashboard/overview` | `app/api/dashboard.py` | `invoices`, `ap_bills`, `employees`, `projects`, `vendors`, `security_incidents` | `dashboard` | PASS |
| Finance ERP | `FinanceView.tsx` | `/api/v1/finance/*` | `app/api/finance.py` | `chart_of_accounts`, `invoices`, `ap_bills`, `cash_flow_forecasts` | `finance` | PASS |
| Finance Workbench | `FinanceWorkbenchView.tsx` | `/api/v1/finance-workbench/*` | `app/engines/finance_sidecar.py`, `app/finance_engine/store.py` | `journals`, `lines`, `records`, `audit`, `closed_periods`, `settings` | `finance-workbench`, `finance` | PASS (`0` unbalanced of `628` journals) |
| HRMS & Payroll | `HRMSView.tsx` | `/api/v1/hrms/*`, `/api/v1/attendance/*` | `app/api/hrms.py`, `app/engines/attendance_engine.py` | `employees`, `payroll_records`, `leave_records`, `attendance_records`, `hr_letters` | `hrms` | PASS (DOCX/Payslip via `downloadWithAuth`) |
| PMO & Delivery | `PMOView.tsx` | `/api/v1/pmo/*` | `app/api/pmo.py` | `projects`, `project_milestones`, `wbs_tasks`, `raid_items`, `change_requests` | `pmo` | PASS |
| SDLC & DevSecOps | `SDLCView.tsx` | `/api/v1/sdlc/*` | `app/api/sdlc.py` | `requirements`, `adrs`, `defects`, `pull_requests`, `releases` | `sdlc` | PASS |
| CRM & Contracting | `CRMView.tsx` | `/api/v1/crm-enterprise/*`, `/api/v1/crm-legal/*` | `app/api/crm_enterprise.py`, `crm_legal.py` | `prospects`, `opportunities`, `customer_accounts`, `client_contracts` | `crm` | PASS |
| Procurement | `ProcurementView.tsx` | `/api/v1/procurement/*` | `app/api/procurement.py` | `vendors`, `vendor_contracts`, `goods_received_notes`, `sourcing_events` | `procurement` | PASS |
| SecOps & CERT-In | `SecOpsView.tsx` | `/api/v1/cybersecurity/*` | `app/api/cybersecurity.py` | `security_incidents`, `security_alerts`, `threat_intel_indicators`, `cert_in_reports` | `secops` | PASS |
| Document Vault | `VaultView.tsx` | `/api/v1/vault/{categories,documents,download/*}` | `app/api/vault.py` | Filesystem (`docs/` & `uploads/`) | `vault` | PASS (`200 OK` with `downloadWithAuth`) |
| Teams & Chat | `TeamsView.tsx` | `/api/v1/communications/*` | `app/api/communications.py` | `comm_channels`, `comm_messages`, `comm_attachments` | `teams` | PASS |
| SharePoint | `SharePointView.tsx` | `/api/v1/sharepoint/*` | `app/api/sharepoint.py` | `knowledge_articles`, `community_questions` | `sharepoint` | PASS |
| Training | `TrainingView.tsx` | `/api/v1/training/*` | `app/api/training.py` | `training_tracks`, `training_modules`, `employee_training_enrollments` | `training` | PASS |
| ITSM & CMDB | `ITSMView.tsx` | `/api/v1/itsm/*` | `app/api/itsm.py` | `cmdb_nodes`, `problem_records`, `change_records`, `sla_contracts` | `itsm` | PASS |
| Analytics | `AnalyticsView.tsx` | `/api/v1/analytics/*` | `app/api/analytics.py` | Cross-module SQLAlchemy aggregations | `analytics`, `dashboard` | PASS |
| Employee Portal | `EmployeePortalView.tsx` | `/api/v1/portals/employee/*` | `app/api/portals.py` | `employees`, `leave_records`, `attendance_records` | `portal-employee` | PARTIAL (Form 16 notice) |
| Client Portal | `ClientPortalView.tsx` | `/api/v1/portals/client/*` | `app/api/portals.py` | `projects`, `invoices`, `change_requests`, `support_tickets` | `portal-client` | PASS |
| Vendor Portal | `VendorPortalView.tsx` | `/api/v1/portals/vendor/*` | `app/api/portals.py` | `vendors`, `purchase_orders`, `grns`, `ap_bills` | `portal-vendor` | PASS |
