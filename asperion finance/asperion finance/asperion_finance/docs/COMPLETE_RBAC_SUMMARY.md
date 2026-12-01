# ASPERION FINANCE WORKBENCH
# COMPLETE ROLE-BASED ACCESS CONTROL (RBAC) SUMMARY

**Project:** Asperion / YuktiPrep Corporate Finance & Operations Workbench  
**Architecture:** React 19 + TypeScript + Python Backend + SQLite  
**Security Model:** Backend-Enforced Role-Based Access Control  
**Status:** Implementation Complete & Verified  
**Date:** 12 November 2026

---

## 1. Executive Summary

A centralized, institutional-grade Role-Based Access Control (RBAC) architecture has been implemented across the Asperion Finance Workbench.

The system provides controlled access to financial modules, operational sub-registers, accounting operations, dual maker-checker approval workflows, statutory reports, and administrative functions under **Ind AS accounting standards**.

The architecture enforces permissions at both frontend and backend levels:

- 10 distinct persona roles.
- 35 granular permissions.
- Centralized permission and role mappings.
- Dedicated role-specific dashboards.
- Permission-aware dynamic sidebar navigation.
- Protected React routes with unauthorized redirects.
- Backend API authorization and rate-limited brute-force lockout.
- Maker-checker segregation of duties.
- Strict auditor read-only access.
- External stakeholder data isolation.

---

## 2. Technology Architecture

| Layer | Implementation |
|---|---|
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS |
| Routing | React Router v7 |
| Permission management | Centralized RBAC configuration (`permissions.ts` & `rolePermissions.ts`) |
| State management | TanStack Query v5 + Context API + React permission hooks |
| Component security | Declarative `PermissionGuard` component |
| Backend | Python 3.13 (`finance.server`) |
| Persistence & Integrity | SQLite with integer-paise double-entry & SHA-256 HMAC Merkle chains |
| Authentication | Hardened Bearer token + Rate-limited session enclave |
| API authorization | Backend role enforcement (`finance/server.py` & `finance/store.py`) |
| Automated Testing | Python unittest (`tests/`) + Dedicated RBAC test suite (`test_rbac_suite.py`) |

---

## 3. Permission Architecture

### Permission Catalog
Location: `frontend/src/config/permissions.ts`

Contains 35 granular permissions covering:
- Dashboard access (`dashboard.view`).
- Banking operations (`banking.view`, `banking.create`, `banking.edit`, `banking.transfer`).
- Journal management (`journal.view`, `journal.create`, `journal.post`, `journal.batch_post`).
- Register management (`registers.view`, `register.create`, `register.edit`, `register.delete`).
- Workflow transitions (`register.submit`, `register.approve`).
- Financial reporting (`reports.view`, `report.export`).
- Audit access (`audit.view`, `audit.verify`).
- System settings & chart of accounts (`settings.manage`, `accounts.manage`, `segments.manage`, `users.manage`).
- Accounting period closure (`period.close`).
- Demo data operations (`demo.seed`, `assumptions.manage`).

### Role Mapping
Location: `frontend/src/config/rolePermissions.ts`

Defines permission sets for all 10 persona roles (`admin`, `approver`, `analyst`, `viewer`, `founder`, `investor`, `board`, `lender`, `tax_officer`, `stakeholder`).

### Permission Hooks
Location: `frontend/src/hooks/usePermissions.ts`

Exports:
- `useRole()`: Returns active user persona role.
- `usePermissions()`: Returns active permission array.
- `useHasPermission(permission)`: Checks if current persona holds an exact permission.
- `useCanAccessModule(path)`: Dynamically checks if the navigation path is accessible.

### Component Protection
Location: `frontend/src/components/auth/PermissionGuard.tsx`

Controls conditional rendering of buttons, forms, and actions based on statutory permissions.

---

## 4. Role-Specific Dashboards

Directory: `frontend/src/features/dashboards/`

### 4.1 Administrator Dashboard (`AdminDashboard.tsx`)
- Global administrative controls and registered module telemetry.
- Period hard-locking and statutory close.
- Sub-register monitoring and SHA-256 audit log inspection.
- System settings and batch mass run execution.

### 4.2 CFO Dashboard (`CFODashboard.tsx`)
- Liquid treasury cash monitoring across current and escrow accounts.
- Recognized Ind AS revenue monitoring.
- Sub-ledger maker-checker approval queue.
- 8 quantitative decision engines (DCF, WACC, Burn, CAC/LTV).

### 4.3 Financial Analyst Dashboard (`AnalystDashboard.tsx`)
- Draft voucher and register entry management.
- In-flight submission tracking.
- Maker workstation for invoices, bills, and bank records.
- Reconciliation tools without direct posting or approval access.

### 4.4 Auditor Dashboard (`AuditorDashboard.tsx`)
- Read-only trial balance invariant indicator (Debit == Credit).
- Chronological journal voucher history and line inspection.
- Immutable audit log inspection.
- HMAC cryptographic verification report.

### 4.5 Founder Dashboard (`FounderDashboard.tsx`)
- Strategic capital, cash runway, and net burn rate.
- Equity ownership breakdown (80% Common Promoter Pool).
- 8 business pillar integration matrix linking EdTech LMS to ERP.
- Executive board packs and governance memos.

### 4.6 Stakeholder Dashboard (`StakeholderDashboard.tsx`)
- Tailored views for Institutional Investors, Angel Syndicates, Board Members, Commercial Lenders, Tax Regulators, and ESOP Beneficiaries.
- Personalized entity representation, holding allocation, and governance rights.

---

## 5. Role-Based Access Matrix

| Operation | Admin | CFO Approver | Analyst Maker | Auditor Viewer | Founder CEO | Investors / Stakeholders |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| Dashboard View | Full | Treasury | Maker | Read-Only | Executive | Stakeholder Specific |
| Financial Statements | ✅ | ✅ | ✅ | ✅ (Read) | ✅ | ✅ (Read) |
| Create Drafts | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ |
| Submit Records | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ |
| Approve Records | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ |
| Journal Posting | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ |
| Period Closing | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| System Admin | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Audit Inspection | ✅ | ✅ | ❌ | ✅ (Read) | ✅ | ❌ |

---

## 6. Backend Security Enforcement

Implemented in `finance/server.py` and `finance/store.py`:

1. **Journal Posting**: Only `admin`, `approver`, and `founder` can post vouchers. Other roles receive HTTP 403.
2. **Record Creation**: Operational records require maker or higher (`admin`, `approver`, `analyst`, `founder`). Read-only personas receive HTTP 403.
3. **Dual Maker-Checker Segregation**: Transition to `approved` or `rejected` verifies `actor != creator` (`Maker cannot approve own record`).
4. **Period Closure**: Strictly restricted to `admin`.
5. **Assumption Updates**: Restricted to `admin`, `approver`, and `founder`.

---

## 7. Automated Testing Results

### RBAC Test Suite (`test_rbac_suite.py`)
- **Admin full access & period closing**: PASS
- **CFO approval capabilities & restrictions**: PASS
- **Analyst drafting & maker-checker enforcement**: PASS
- **Auditor strict read-only enforcement**: PASS
- **External stakeholder data isolation**: PASS
- **Summary**: **5 of 5 RBAC integration tests PASSED**.

### Backend Unit & Regression Suite (`tests/`)
- **Total Tests**: 69
- **Passed**: 69
- **Failed**: 0
- **Execution Time**: ~3.07s — **OK**

### Frontend Production Build
- **Build Tool**: Vite v8.3.8 + TypeScript
- **Target**: `web_dist/`
- **Result**: **Zero TypeScript or build errors**.

---

## 8. Summary Document Index
- Specification Matrix: [ROLE_PERMISSION_MATRIX.md](file:///E:/asperion%20finance/asperion%20finance/asperion%20finance/asperion_finance/docs/ROLE_PERMISSION_MATRIX.md)
- Implementation Details: [RBAC_IMPLEMENTATION_REPORT.md](file:///E:/asperion%20finance/asperion%20finance/asperion%20finance/asperion_finance/docs/RBAC_IMPLEMENTATION_REPORT.md)
- Verification & Test Log: [RBAC_TEST_REPORT.md](file:///E:/asperion%20finance/asperion%20finance/asperion%20finance/asperion_finance/docs/RBAC_TEST_REPORT.md)

