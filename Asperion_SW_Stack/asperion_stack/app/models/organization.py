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


class OrganizationProfile(Base):
    __tablename__ = "organization_profiles"

    id = Column(Integer, primary_key=True, index=True)
    # Section A — Basic Organization Details
    organization_name = Column(String(255), nullable=False)
    legal_name = Column(String(255), nullable=True)
    organization_type = Column(String(80), default="Private Limited", nullable=False)
    cin = Column(String(50), nullable=True)
    gstin = Column(String(30), nullable=True)
    pan = Column(String(20), nullable=True)
    incorporation_date = Column(String(20), nullable=True)
    website = Column(String(255), nullable=True)
    official_email = Column(String(150), nullable=True)
    official_phone = Column(String(40), nullable=True)

    # Section B — Address Details
    address_line_1 = Column(String(255), nullable=False)
    address_line_2 = Column(String(255), nullable=True)
    country = Column(String(100), default="India", nullable=False)
    state = Column(String(100), nullable=False)
    city = Column(String(100), nullable=False)
    district = Column(String(100), nullable=True)
    postal_code = Column(String(20), nullable=False)
    registered_office_address = Column(Text, nullable=True)
    corporate_office_address = Column(Text, nullable=True)

    # Section C — Primary Contact Person
    contact_name = Column(String(150), nullable=False)
    contact_designation = Column(String(120), nullable=True)
    contact_email = Column(String(150), nullable=False)
    contact_mobile = Column(String(40), nullable=False)
    contact_alt_phone = Column(String(40), nullable=True)

    # Section D — Company Branding
    logo_url = Column(String(500), nullable=True)
    favicon_url = Column(String(500), nullable=True)
    primary_color = Column(String(20), default="#2563eb", nullable=False)
    secondary_color = Column(String(20), default="#0f172a", nullable=False)

    # Section E — Additional Details
    industry = Column(String(120), nullable=True)
    employee_count = Column(Integer, nullable=True)
    fiscal_year_start = Column(String(30), default="April", nullable=False)
    default_currency = Column(String(10), default="INR", nullable=False)
    timezone = Column(String(80), default="Asia/Kolkata", nullable=False)
    description = Column(Text, nullable=True)

    status = Column(String(30), default="Active", nullable=False)  # Draft | Active
    is_setup_complete = Column(Boolean, default=False, nullable=False)
    updated_by = Column(String(120), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class RegisteredApplication(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    app_code = Column(String(60), unique=True, index=True, nullable=False)
    app_name = Column(String(150), nullable=False)
    description = Column(Text, nullable=False)
    icon = Column(String(80), default="fa-cubes", nullable=False)
    category = Column(String(80), default="Operations", nullable=False)
    route_path = Column(String(200), nullable=False)
    display_order = Column(Integer, default=100, nullable=False)
    status = Column(String(20), default="Active", nullable=False)  # Active | Inactive
    logo_url = Column(String(500), nullable=True)
    department = Column(String(100), nullable=True)
    owner = Column(String(120), nullable=True)
    version = Column(String(40), nullable=True)
    docs_url = Column(String(500), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class ApplicationSubmenu(Base):
    __tablename__ = "application_submenus"
    __table_args__ = (UniqueConstraint("application_id", "submenu_code", name="uq_app_submenu_code"),)

    id = Column(Integer, primary_key=True, index=True)
    application_id = Column(Integer, ForeignKey("applications.id", ondelete="CASCADE"), nullable=False, index=True)
    submenu_code = Column(String(60), nullable=False)
    submenu_name = Column(String(150), nullable=False)
    route_path = Column(String(200), nullable=False)
    icon = Column(String(80), default="fa-circle-dot", nullable=False)
    display_order = Column(Integer, default=10, nullable=False)
    description = Column(Text, nullable=True)
    required_permission = Column(String(120), nullable=True)
    status = Column(String(20), default="Active", nullable=False)  # Active | Inactive
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class OrganizationDocument(Base):
    __tablename__ = "organization_documents"

    id = Column(Integer, primary_key=True, index=True)
    document_name = Column(String(255), nullable=False)
    document_category = Column(String(120), nullable=False, index=True)
    document_type = Column(String(80), nullable=True)
    document_number = Column(String(120), nullable=True)
    issue_date = Column(String(20), nullable=True)
    expiry_date = Column(String(20), nullable=True)
    issuing_authority = Column(String(150), nullable=True)
    description = Column(Text, nullable=True)
    file_name = Column(String(255), nullable=False)
    file_path = Column(String(500), nullable=False)
    mime_type = Column(String(120), nullable=True)
    file_size_bytes = Column(Integer, default=0, nullable=False)
    visibility = Column(String(40), default="Internal", nullable=False)  # Internal | Restricted | Public
    security_classification = Column(String(30), default="UNCLASSIFIED", nullable=False)  # SECURE | NON_SECURE | UNCLASSIFIED
    department = Column(String(100), nullable=True)
    version = Column(Integer, default=1, nullable=False)
    is_archived = Column(Boolean, default=False, nullable=False)
    uploaded_by = Column(String(150), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class DocumentAccessGrant(Base):
    __tablename__ = "document_access_grants"
    __table_args__ = (UniqueConstraint("document_id", "grantee_email", name="uq_doc_grantee_email"),)

    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("organization_documents.id", ondelete="CASCADE"), nullable=False, index=True)
    grantee_email = Column(String(150), nullable=False)
    grantee_role = Column(String(60), nullable=True)
    permission_level = Column(String(30), default="VIEW", nullable=False)
    granted_by = Column(String(150), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
