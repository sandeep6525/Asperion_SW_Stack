# RBAC IMPLEMENTATION REPORT: ASPERION FINANCE WORKBENCH

## Executive Summary
A comprehensive, institutional-grade Role-Based Access Control (RBAC) architecture has been implemented across both the frontend React application and the Python backend server. The model ensures strict compliance with **Ind AS statutory governance**, **maker-checker dual segregation of duties**, and **fine-grained resource access restrictions**.

---

## 1. Architectural Highlights

### A. Centralized RBAC Definitions
- **Permission Catalog**: Defined in `frontend/src/config/permissions.ts` with 35 granular permissions covering views, actions, postings, workflows, and configurations.
- **Role Permission Mapping**: Defined in `frontend/src/config/rolePermissions.ts` mapping each of the 10 statutory personas to explicit authorized permissions.
- **Permission Hooks**:
  - `useRole()`: Returns the active authenticated persona role.
  - `usePermissions()`: Returns the list of permitted actions for the current role.
  - `useHasPermission(permission)`: Evaluates whether an action is permitted.
  - `useCanAccessModule(path)`: Dynamically checks navigation and routing authorization.

### B. Dynamic Navigation & Component Guarding
- **Dynamic Sidebar**: `frontend/src/components/layout/Sidebar.tsx` dynamically evaluates `useCanAccessModule(item.path)` for every navigation item and hides unauthorized modules automatically.
- **Route Guards**: `frontend/src/app/routeGuards.tsx` intercepts unauthorized direct URL access and redirects unpermitted roles to `/unauthorized`.
- **Action Guarding**: `frontend/src/components/auth/PermissionGuard.tsx` wraps sensitive UI elements (e.g., Post Journal, Approve Record, Seed Data, Period Close) to ensure they are never presented to unauthorized personas.

### C. Dedicated Role-Based Dashboards
The workbench features tailored dashboard experiences in `frontend/src/features/dashboards/`:
1. **AdminDashboard**: Global superuser telemetry, closed periods, module status, audit verification, and system settings.
2. **CFODashboard**: Liquid cash, cumulative revenue, pending sub-ledger approval queues, and 8 quantitative decision engines.
3. **AnalystDashboard**: Active drafts, submissions in flight, approved voucher history, and quick draft creation links.
4. **AuditorDashboard**: Read-only trial balance invariant indicator, audited journal voucher statistics, and ICFR audit trail access.
5. **FounderDashboard**: Executive promoter overview, Business & Tech matrix, equity ownership (80%), and growth KPIs.
6. **StakeholderDashboard**: Personalized views for Institutional Investors, Board Members, Commercial Lenders, Tax Regulators, and ESOP Beneficiaries.

### D. Hardened Backend Enforcement (`finance/server.py` & `finance/store.py`)
- **Journal Posting**: Only `admin`, `approver`, and `founder` can post balanced vouchers. Requests from analysts, auditors, or stakeholders return HTTP 403 Forbidden.
- **Record Creation**: Operational records (`bill`, `invoice`, `bank_account`, etc.) require maker role (`analyst`, `admin`, `approver`, `founder`). Read-only personas (Auditor, Lender, Tax Officer) return HTTP 403.
- **Record Approval & Maker-Checker**: Approval requires approver role AND prohibits self-approval (`actor == creator` raises ValueError `Maker cannot approve own record`).
- **Accounting Period Close**: Only `admin` role is permitted to lock accounting periods.
- **Assumptions Modification**: Only `admin`, `approver`, and `founder` are permitted to alter quantitative assumptions.

---

## 2. File Artifacts Created / Modified

| File Path | Description |
|---|---|
| `finance/server.py` | Enhanced backend authorization checks for all REST write APIs. |
| `frontend/src/config/permissions.ts` | Complete permission constants catalog. |
| `frontend/src/config/rolePermissions.ts` | Role-to-permission mapping dictionary. |
| `frontend/src/hooks/usePermissions.ts` | Reusable React permission hooks. |
| `frontend/src/components/auth/PermissionGuard.tsx` | Reusable UI permission guard component. |
| `frontend/src/features/dashboards/` | Role-specific dashboard package with shared headers and metrics. |
| `frontend/src/components/layout/Sidebar.tsx` | Permission-driven dynamic sidebar navigation. |
| `frontend/src/app/routeGuards.tsx` | Route-level permission enforcement and redirects. |
| `frontend/src/app/router.tsx` | Declarative route protection across all modules. |
| `test_rbac_suite.py` | Automated unit test suite verifying backend RBAC rules. |

