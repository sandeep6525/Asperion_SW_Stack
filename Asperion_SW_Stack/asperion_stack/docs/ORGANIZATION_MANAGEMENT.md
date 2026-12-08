# Asperion OS — Dynamic Organization & Department Management

**Module ID:** `organization` (`/organization`)  
**Backend Router:** `app/api/organization.py` (`/api/v1/organization`)  
**Frontend View:** `frontend/src/views/OrganizationView.tsx`

## 1. Database Models (`app/models/organization.py` & `app/models/hrms.py`)
- `departments` (`Department`): Dynamic departments (`id`, `code`, `name`, `head_employee_id`, `head_name`, `description`, `is_active`, `created_at`, `updated_at`). Supports auto-generated codes (`code="AUTO"` → `<SLUG>-<HEX4>`).
- `department_members` (`DepartmentMember`): Links `department_id` to `user_uid`, `user_email`, `department_role` (`HEAD`, `ADMIN`, `MANAGER`, `MEMBER`), `assigned_by`, `UniqueConstraint("department_id", "user_uid")`.
- `department_roles` (`DepartmentRoleDefinition`): Per-department custom roles (`role_code`, `role_name`, `description`, `default_level`, `created_by`).
- `department_permissions` (`DepartmentPermission`): Per-department module grants (`department_id`, `module_id`, `permission_level`, `actions_json`, `data_scope`, `is_explicit_deny`, `updated_by`), validated against `REGISTRY_BY_ID`.
- `department_workflows` (`DepartmentWorkflow`): Configurable approval/escalation workflows (`workflow_type`, `name`, `stages_json`, `notification_recipients_json`, `is_active`).
- `department_dashboard_configs` (`DepartmentDashboardConfig`): Configurable department widgets, visible reports, and `data_scope`.
- `permission_templates` (`PermissionTemplate`): Reusable permission sets (`code`, `name`, `module_permissions_json`).
- `organization_audit_logs` (`OrganizationAuditLog`): Immutable audit log (`actor_user_uid`, `actor_email`, `actor_role`, `action`, `target_type`, `target_id`, `previous_value`, `new_value`, `created_at`).

## 2. API Endpoints (`/api/v1/organization`)
- `GET /overview`: Scoped organization counts + centralized `MODULE_PERMISSION_REGISTRY` metadata.
- `GET /departments`, `POST /departments` (supports `code="AUTO"`, `data_scope`, `template_id`), `GET /departments/{dept_id}`, `PATCH /departments/{dept_id}`, `POST /departments/{dept_id}/archive`: Dynamic department lifecycle.
- `POST /departments/{dept_id}/assign-head`, `POST /departments/{dept_id}/members`, `DELETE /departments/{dept_id}/members/{user_uid}`: Head & member management.
- `GET /departments/{dept_id}/roles`, `POST /departments/{dept_id}/roles`: Department role definitions.
- `PUT /departments/{dept_id}/permissions`, `PUT /users/{user_uid}/permissions`: Department & individual module permissions (validated against `REGISTRY_BY_ID`).
- `GET /departments/{dept_id}/workflows`, `PUT /departments/{dept_id}/workflows`: Workflow builder.
- `GET /departments/{dept_id}/dashboard-config`, `PUT /departments/{dept_id}/dashboard-config`, `GET /departments/{dept_id}/dashboard-data`: Department dashboard config & scoped live metrics.
- `GET /templates`, `POST /templates`, `POST /departments/{dept_id}/apply-template/{template_id}`: Permission templates.
- `GET /audit-logs`: Immutable audit history.
