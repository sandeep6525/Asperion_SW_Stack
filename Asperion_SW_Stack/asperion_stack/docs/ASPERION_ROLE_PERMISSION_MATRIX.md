# Asperion OS — Role & Permission Matrix

**Date:** 2026-12-08  
**Permission Levels:** `NO_ACCESS` | `VIEW` | `CREATE` | `EDIT` | `APPROVE` | `MANAGE` | `SUPER_ADMIN`  
**Data Scopes:** `OWN` | `ASSIGNED` | `TEAM` | `DEPARTMENT` | `ORGANIZATION` | `GLOBAL`

## 1. Role-Wise Default & Effective Capabilities

| Role | User ID | Department | Dashboard Pillars | Employee Directory | Org Mgmt | Portal Scope |
|---|---|---|---|---|---|---|
| `DIRECTOR` | `USR-DIR-001` | `Executive Board` | All 7 pillars | Org-wide (`MANAGE`) | Full (`SUPER_ADMIN`) | All internal |
| `FINANCE_HEAD` | `USR-FIN-002` | `Finance & Accounts` | `financials`, `procurement` | Finance dept only (`VIEW`) | Own dept (`EDIT`) | Own profile + Finance |
| `HR_HEAD` | `USR-HR-003` | `QA Human Resources` & `PGQA HR Operations` | `people_hrms`, `governance_compliance` | Org-wide (`MANAGE`) | Own depts (`EDIT`) | Own profile + HR |
| `DELIVERY_HEAD` | `USR-DEL-004` | `PMO & Engineering Delivery` | `delivery_pmo` | Delivery dept only (`VIEW`) | Own dept (`EDIT`) | Own profile + PMO |
| `SOC_LEAD` | `USR-SOC-005` | `Information Security` | `secops`, `infrastructure` | InfoSec dept only (`VIEW`) | Own dept (`EDIT`) | Own profile + SecOps |
| `EMPLOYEE` | `USR-EMP-001` | `PGQA HR Operations` | Denied (`403` executive MIS) | Denied (`403`) | Denied (`403`) | Own profile (`portal-employee`) |
| `CLIENT` | `USR-CLT-001` | `External Client` | Denied (`403`) | Denied (`403`) | Denied (`403`) | `portal-client` only (`Zenith Global`) |
| `VENDOR` | `USR-VND-001` | `External Vendor` | Denied (`403`) | Denied (`403`) | Denied (`403`) | `portal-vendor` only (`VEN-002`) |

## 2. Hierarchy Enforcement Rules

1. **Super Admin (`DIRECTOR`)**: Full organization-wide authority across all 30 modules and all 12 departments.
2. **Department Ceiling (`DepartmentPermission`)**: Defines maximum module level and `can_delegate` flag for department members.
3. **Department Head Delegation**: Can assign staff permissions (`PUT /api/v1/organization/users/{uid}/permissions`) only within shared managed departments, only for modules with `can_delegate=True`, and never exceeding the department ceiling.
4. **Explicit Deny Precedence**: `is_explicit_deny=True` or `NO_ACCESS` overrides role defaults and individual overrides.
5. **External Isolation**: `CLIENT` and `VENDOR` cannot be assigned to internal departments (`400`) or granted internal permissions (`403`).
