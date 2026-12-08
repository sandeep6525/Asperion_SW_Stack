"""
Asperion Enterprise OS - Dynamic Organization, Department Membership,
Department Permission Inheritance, Templates, and Immutable Audit Models.
"""
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from app.database import Base


class DepartmentMember(Base):
    __tablename__ = "department_members"
    __table_args__ = (UniqueConstraint("department_id", "user_uid", name="uq_dept_member_uid"),)

    id = Column(Integer, primary_key=True, index=True)
    department_id = Column(Integer, ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, index=True)
    user_uid = Column(String(40), nullable=False, index=True)
    user_email = Column(String(120), nullable=False, index=True)
    department_role = Column(String(30), default="MEMBER", nullable=False)  # HEAD, ADMIN, MANAGER, MEMBER
    assigned_by = Column(String(120), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class DepartmentPermission(Base):
    __tablename__ = "department_permissions"
    __table_args__ = (UniqueConstraint("department_id", "module_id", name="uq_dept_module_perm"),)

    id = Column(Integer, primary_key=True, index=True)
    department_id = Column(Integer, ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, index=True)
    module_id = Column(String(60), nullable=False, index=True)
    permission_level = Column(String(20), default="VIEW", nullable=False)  # NO_ACCESS..MANAGE
    actions_json = Column(Text, default='["view"]')
    data_scope = Column(String(30), default="DEPARTMENT", nullable=False)
    is_explicit_deny = Column(Boolean, default=False, nullable=False)
    can_delegate = Column(Boolean, default=True, nullable=False)
    updated_by = Column(String(120), nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class PermissionTemplate(Base):
    __tablename__ = "permission_templates"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(60), unique=True, index=True, nullable=False)
    name = Column(String(120), nullable=False)
    description = Column(Text, nullable=True)
    module_permissions_json = Column(Text, default="{}", nullable=False)
    created_by = Column(String(120), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class OrganizationAuditLog(Base):
    __tablename__ = "organization_audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    actor_user_uid = Column(String(40), nullable=False, index=True)
    actor_email = Column(String(120), nullable=False, index=True)
    actor_role = Column(String(40), nullable=False)
    action = Column(String(60), nullable=False, index=True)
    target_type = Column(String(40), nullable=False)  # DEPARTMENT, USER, TEMPLATE
    target_id = Column(String(80), nullable=False, index=True)
    previous_value = Column(Text, nullable=True)
    new_value = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, index=True)


class DepartmentRoleDefinition(Base):
    __tablename__ = "department_roles"
    __table_args__ = (UniqueConstraint("department_id", "role_code", name="uq_dept_role_code"),)

    id = Column(Integer, primary_key=True, index=True)
    department_id = Column(Integer, ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, index=True)
    role_code = Column(String(40), nullable=False)
    role_name = Column(String(100), nullable=False)
    description = Column(Text, nullable=True)
    default_level = Column(String(20), default="VIEW", nullable=False)
    created_by = Column(String(120), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class DepartmentWorkflow(Base):
    __tablename__ = "department_workflows"
    __table_args__ = (UniqueConstraint("department_id", "workflow_type", name="uq_dept_workflow_type"),)

    id = Column(Integer, primary_key=True, index=True)
    department_id = Column(Integer, ForeignKey("departments.id", ondelete="CASCADE"), nullable=False, index=True)
    workflow_type = Column(String(60), nullable=False)
    name = Column(String(150), nullable=False)
    stages_json = Column(Text, default="[]", nullable=False)
    notification_recipients_json = Column(Text, default="[]", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_by = Column(String(120), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class DepartmentDashboardConfig(Base):
    __tablename__ = "department_dashboard_configs"

    id = Column(Integer, primary_key=True, index=True)
    department_id = Column(Integer, ForeignKey("departments.id", ondelete="CASCADE"), unique=True, nullable=False, index=True)
    widgets_json = Column(Text, default='["dept_headcount","dept_members","dept_workflows","dept_notifications"]', nullable=False)
    visible_reports_json = Column(Text, default='["headcount_summary","audit_activity"]', nullable=False)
    data_scope = Column(String(30), default="DEPARTMENT", nullable=False)
    updated_by = Column(String(120), nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
