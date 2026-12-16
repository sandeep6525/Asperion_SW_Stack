# ASPERION OS 2.0 — APPLICATION-WIDE FORM, TABLE & DATABASE AUDIT

**Date:** 2026-12-15  
**Scope:** Application-wide audit of main modules, submenus, forms, tables, API endpoints, database models, RBAC, and test suite.

---

## 1. Required Audit Tracker

| Module | Submenu | Table | Create Form | Edit Form | Input Validation | API | DB Mapping | CRUD | RBAC | Browser QA | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Finance | 13-Week Cash Flow | PASS | PASS | NOT APPLICABLE | PASS | PASS | PASS | BLOCKED (Auth) | PASS (401) | NOT TESTED | PASS (Repaired) |
| Finance | AR Invoices | PASS | PASS | NOT APPLICABLE | PASS | PASS | PASS | BLOCKED (Auth) | PASS (401) | NOT TESTED | PASS (Repaired) |
| Finance | AP Vendor Bills & TDS | PASS | PASS | NOT APPLICABLE | PASS | PASS | PASS | BLOCKED (Auth) | PASS (401) | NOT TESTED | PASS (Repaired) |
| Finance | Chart of Accounts | PASS | PASS | PASS (API) | PASS | PASS | PASS | BLOCKED (Auth) | PASS (401) | NOT TESTED | PASS (Repaired) |
| Governance & OPC | Board Resolutions | PASS | PASS | PASS (API) | PASS | PASS | PASS | BLOCKED (Auth) | PASS (401) | NOT TESTED | PASS (Repaired) |
| Governance & OPC | Compliance Calendar | PASS | PASS | PASS (API) | PASS | PASS | PASS | BLOCKED (Auth) | PASS (401) | NOT TESTED | PASS (Repaired) |
| Governance & OPC | Corporate Policies | PASS | PASS | PASS (API) | PASS | PASS | PASS | BLOCKED (Auth) | PASS (401) | NOT TESTED | PASS (Repaired) |
| Governance & OPC | Audit Trail | PASS | NOT APPLICABLE | NOT APPLICABLE | NOT APPLICABLE | PASS | PASS | NOT APPLICABLE | PASS (401) | NOT TESTED | PASS |
| Executive MIS | DashboardView | PASS | NOT APPLICABLE | NOT APPLICABLE | NOT APPLICABLE | PASS | PASS | NOT APPLICABLE | PASS | NOT TESTED | PASS |
| Finance Workbench | FinanceWorkbenchView | PASS | NOT APPLICABLE | NOT APPLICABLE | NOT APPLICABLE | PASS | PASS | NOT APPLICABLE | PASS | NOT TESTED | PASS |
| Training | TrainingView | PASS | NOT APPLICABLE | NOT APPLICABLE | NOT APPLICABLE | PASS | PASS | NOT APPLICABLE | PASS | NOT TESTED | PASS |
| Generic Module | GenericModuleView | PASS | NOT APPLICABLE | NOT APPLICABLE | NOT APPLICABLE | PASS | PASS | NOT APPLICABLE | PASS | NOT TESTED | PASS |
| CRM & Contracting | CRMView (10 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| HRMS & CTC Engine | HRMSView (19 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| PMO & Delivery | PMOView (6 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Vendor Procurement | ProcurementView (13 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| SDLC & DevSecOps | SDLCView (13 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| SecOps & CERT-In | SecOpsView (16 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Master Document Vault | VaultView (6 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Strategy, KPIs & Decisions | StrategyView (11 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Guardrails & Architectures | GuardrailsView (1 write call) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| ISO Standards & QMS | ISOStandardsView (5 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| AI APIs & MCPs | AICloudView (6 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Agentic AI & Swarm | AgenticAIView (3 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Operations & BCP | OperationsView (5 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Cryptography & PKI | CryptoToolsView (9 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| IT, Cloud & Passkeys | InfrastructureView (3 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| ITSM | ITSMView (11 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Organization | OrganizationView (5 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Teams | TeamsView (10 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| SharePoint | SharePointView (5 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| User Management | UserManagementView (5 write calls) | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Portals | Client/Employee/Vendor/InternalSupport | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |

---

## 2. Root Cause of Backend Test Suite Errors (152 Errors)

- **Root Cause:** `app/seed_data.py` (`seed_database()`) is called in test fixtures (e.g. `tests/test_ticketing_notifications.py:24`) against a SQLite database that already contains `employees.emp_code = 'ADT-EMP-002'` (`Priya Nair`), causing `sqlite3.IntegrityError: UNIQUE constraint failed: employees.emp_code`.
- **Recommendation:** Make `seed_database()` idempotent (check if `ADT-EMP-002` / seed records already exist before inserting) or isolate test fixtures with fresh in-memory SQLite engines.
