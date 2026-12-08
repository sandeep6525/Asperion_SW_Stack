# Asperion OS — Dynamic Employee Profile & Role-Based Dashboard Redesign Report

**Date:** 2026-12-08  
**Backup Created:** `backups/asperion_emp_profile_20261208_142456.db`  
**Status:** Implemented and Verified (Uncommitted / Unpushed for Review)

---

## 1. Existing Architecture Findings

1. **Hardcoded Default Employee (`ADT-EMP-001`):**  
   `EmployeePortalView.tsx` initialized `useState('ADT-EMP-001')` and `app/api/portals.py` (`GET /api/v1/portals/employee/dashboard-data`) defaulted `emp_code: str = "ADT-EMP-001"`, causing every non-`EMPLOYEE` role (Director, HR Head, Finance Head, Delivery Head, SOC Lead) to see Arjun Sharma's profile.
2. **Fabricated Fallback Data:**  
   `app/api/portals.py` returned hardcoded sample strings and numbers (`"+91-9876543210"`, `"AAACA1234D"`, `"ICICI Bank - Main Branch"`, `1200000.0` CTC, `98000.0` net pay) whenever an `Employee` or `SalaryStructure` record lacked those fields.
3. **Role Coverage Gap:**  
   `app/core/permissions.py` restricted `portal-employee` `allowed_roles` to `["DIRECTOR", "EMPLOYEE"]`, preventing `FINANCE_HEAD`, `HR_HEAD`, `DELIVERY_HEAD`, and `SOC_LEAD` from accessing their own Employee Profile & Self-Service portal.

---

## 2. Database Models Reused (Zero Duplicate Tables)

- `UserAccount` (`app/models/auth.py`) — authenticated identity, role, title, department, avatar, active status.
- `Employee`, `Department`, `SalaryStructure`, `PayrollRecord`, `LeaveRecord` (`app/models/hrms.py`).
- `AttendanceRecord` (`app/models/attendance.py`).
- `DepartmentMember`, `OrganizationAuditLog` (`app/models/organization.py`).
- `Project`, `WBSTask` (`app/models/pmo.py`).
- `ITAsset` (`app/models/infrastructure.py`).
- `EmployeeTrainingEnrollment` (`app/models/training.py`).
- `InternalTicket`, `SystemNotification` (`app/models/ticketing_notifications.py`).

---

## 3. API Endpoints Changed or Created

- **`app/api/employees.py` (New Unified Router):**
  - `GET /api/v1/employees/me`: Resolves the authenticated user strictly from `request.state.user` (never from frontend-supplied IDs), joins `UserAccount`, optional `Employee`, `DepartmentMember`, `Department`, and live attendance, leave, tasks, projects, training, assets, tickets, notifications, and authorized compensation/statutory records (`null` / `[]` when unavailable).
  - `GET /api/v1/employees`: Role- and department-scoped directory (`search`, `department`, `designation`, `status` filters). Organization-wide for `DIRECTOR`/`HR_HEAD`; department-scoped for Department Heads; `403` for `EMPLOYEE`, `CLIENT`, `VENDOR`.
  - `GET /api/v1/employees/{employee_id}`: Enforces self-only for `EMPLOYEE`, department-only for Department Heads, org-wide for `DIRECTOR`/`HR_HEAD`, and strips sensitive statutory/compensation fields unless self or authorized (`DIRECTOR`, `HR_HEAD`, `FINANCE_HEAD`).
  - `POST /api/v1/employees`: Creates `Employee` records (`DIRECTOR` / `HR_HEAD`), syncs `UserAccount`, and logs `CREATE_EMPLOYEE` audit entries.
  - `PUT /api/v1/employees/{employee_id}`: Updates `Employee` and synchronizes `UserAccount` (`name`, `title`, `department`, `avatar_url`, `is_active`) + `DepartmentMember`; restricts employment fields to HR/Admin (`403` on employee self-escalation).
  - `GET /api/v1/employees/{employee_id}/audit-logs`: Returns employee activity/audit history for authorized Admin/HR/Department Heads.
- **`app/api/portals.py`:** Removed `emp_code: str = "ADT-EMP-001"` default and removed fabricated fallback phone/PAN/bank/salary constants in `get_employee_portal_data`.
- **`app/core/security.py` & `app/core/permissions.py` & `app/main.py`:** Registered `/api/v1/employees/me`, `/api/v1/employees/`, `/api/v1/employees` in `API_PREFIX_MODULE_MAP`, included `employees_router`, and enabled `portal-employee` for all 6 internal roles (`DIRECTOR`, `FINANCE_HEAD`, `HR_HEAD`, `DELIVERY_HEAD`, `SOC_LEAD`, `EMPLOYEE`).

---

## 4. Role-Wise Data Visibility

| Role | `/api/v1/employees/me` | `/api/v1/employees` Directory | `/api/v1/employees/{id}` | Compensation / Statutory |
|---|---|---|---|---|
| `DIRECTOR` | Own profile (`200`) | Org-wide (`200`) | Any internal (`200`) | Authorized (`200`) |
| `HR_HEAD` | Own profile (`200`) | Org-wide (`200`) | Any internal (`200`) | Authorized (`200`) |
| `FINANCE_HEAD` | Own profile (`200`) | Finance dept only (`200`) | Own + Finance dept (`200`), others `403` | Own + Finance authorized |
| `DELIVERY_HEAD` | Own profile (`200`) | Delivery dept only (`200`) | Own + Delivery dept (`200`), others `403` | Own only |
| `SOC_LEAD` | Own profile (`200`) | InfoSec dept only (`200`) | Own + InfoSec dept (`200`), others `403` | Own only |
| `EMPLOYEE` | Own profile (`200`) | Denied (`403`) | Own only (`200`), others `403` | Own only |
| `CLIENT` / `VENDOR` | Denied (`403`) | Denied (`403`) | Denied (`403`) | Denied (`403`) |

---

## 5. UI Components Changed

- **`frontend/src/views/EmployeePortalView.tsx`:**
  - Replaced hardcoded `ADT-EMP-001` state and `"Switch Staff"` dropdown with dynamic `/api/v1/employees/me` loading, loading skeletons, and clean empty states (`"No records available"`).
  - Built unified profile header (avatar/initials, name, employee ID, status, designation, department, manager, location, joining date) and tabbed workspace (`My Profile & Overview`, `Attendance & Leaves`, `Tasks, Projects & Assets`, `Compensation & Statutory`).
  - Added role-gated **`Employee Directory (Admin)` / `Department Team Directory`** tab with search, department/designation/status filters, Create Employee modal, profile drill-down, Edit Profile modal, and `refreshProfile()` synchronization.

---

## 6. Verification & Test Results

- **Backend Verification Suite (`pytest`):**  
  `.\venv\Scripts\pytest.exe tests/test_employee_profiles_rbac.py tests/test_department_organization_rbac.py tests/test_rbac_security.py tests/test_dashboard_data_flow_and_isolation.py -v`  
  **Result:** `16 passed in 32.26s` (`0` failed, `0` skipped).
- **Frontend Build & Lint:**  
  `npm run build` (`2934` modules, `0` errors) and `npm run lint` (`176` files, `0` errors, `718` warnings).
- **Chrome E2E (`http://localhost:5175` → `http://127.0.0.1:8888`):**  
  `CHROME_EMPLOYEE_PORTAL_E2E_PASSED`:
  - All 6 internal accounts (`director@asperion.in`, `finance@asperion.in`, `hr@asperion.in`, `delivery@asperion.in`, `soc@asperion.in`, `employee@asperion.in`) rendered their own distinct profiles.
  - `EMPLOYEE` had no Directory tab and received `403` on `/api/v1/employees` and `/api/v1/employees/ADT-EMP-002`.
  - `FINANCE_HEAD`, `DELIVERY_HEAD`, `SOC_LEAD` received `403` on out-of-department `/api/v1/employees/ADT-EMP-002`.
  - `CLIENT` and `VENDOR` received `403` on all `/api/v1/employees*` and `/api/v1/portals/employee/dashboard-data` endpoints.

---

## 7. Remaining Issues

- Existing users in `asperion.db` who only have `UserAccount` rows (and no separate `employees` row, such as `director@asperion.in` or `hr@asperion.in`) dynamically render from `UserAccount` + `DepartmentMember` and show `"No records available"` for HR-only fields until an HR `Employee` record is created for them.
- All changes remain uncommitted and unpushed for review.
