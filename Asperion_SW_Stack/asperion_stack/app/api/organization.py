"""
Asperion Enterprise OS - Dynamic Organization, Department & Permission Management API.
Supports Super Admin full control, Delegated Admin / Department Head scoped control,
dynamic module permission matrices, permission templates, user overrides, and immutable audit logs.
"""
from datetime import datetime
import json
import re
import secrets
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel
from sqlalchemy import inspect, or_, text
from sqlalchemy.orm import Session

from app.core.permissions import (
    ALL_ACTIONS,
    DATA_SCOPES,
    LEVEL_DEFAULT_ACTIONS,
    MODULE_PERMISSION_REGISTRY,
    PERMISSION_LEVELS,
    REGISTRY_BY_ID,
)
from app.core.security import hash_password, resolve_user_permissions_with_departments
from app.database import Base, get_db
from app.models.auth import UserAccount
from app.models.hrms import Department
from app.models.organization import (
    DepartmentDashboardConfig,
    DepartmentMember,
    DepartmentPermission,
    DepartmentRoleDefinition,
    DepartmentWorkflow,
    OrganizationAuditLog,
    PermissionTemplate,
)

router = APIRouter(prefix="/organization", tags=["Organization & Dynamic RBAC"])

_LEVEL_RANK = {lvl: idx for idx, lvl in enumerate(PERMISSION_LEVELS)}


def _ensure_org_tables(db: Session) -> None:
    bind = db.get_bind()
    Base.metadata.create_all(bind=bind)
    try:
        cols = {c["name"] for c in inspect(bind).get_columns("department_permissions")}
        if "can_delegate" not in cols:
            db.execute(text("ALTER TABLE department_permissions ADD COLUMN can_delegate BOOLEAN DEFAULT TRUE"))
            db.commit()
    except Exception:
        pass


def _actor(request: Request) -> Dict[str, Any]:
    u = getattr(getattr(request, "state", None), "user", None)
    if not isinstance(u, dict) or not u.get("email"):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authenticated user required.")
    return u


def _is_super(actor: Dict[str, Any]) -> bool:
    return actor.get("role", "").upper() == "DIRECTOR"


def _log_org_audit(
    db: Session,
    actor: Dict[str, Any],
    action: str,
    target_type: str,
    target_id: str,
    previous_value: Any = None,
    new_value: Any = None,
) -> None:
    db.add(
        OrganizationAuditLog(
            actor_user_uid=str(actor.get("user_uid") or actor.get("id") or "UNKNOWN"),
            actor_email=str(actor.get("email") or "unknown"),
            actor_role=str(actor.get("role") or "UNKNOWN"),
            action=action,
            target_type=target_type,
            target_id=str(target_id),
            previous_value=json.dumps(previous_value) if previous_value is not None and not isinstance(previous_value, str) else previous_value,
            new_value=json.dumps(new_value) if new_value is not None and not isinstance(new_value, str) else new_value,
        )
    )


def _assert_dept_authority(db: Session, actor: Dict[str, Any], dept_id: int) -> Department:
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
    if _is_super(actor):
        return dept
    mem = (
        db.query(DepartmentMember)
        .filter(
            DepartmentMember.department_id == dept_id,
            DepartmentMember.user_uid == actor.get("user_uid"),
            DepartmentMember.department_role.in_(["HEAD", "ADMIN"]),
        )
        .first()
    )
    if not mem:
        raise HTTPException(
            status_code=403,
            detail="Access denied: you do not hold HEAD or ADMIN authority in this department.",
        )
    return dept


def _assert_permission_authority(
    actor: Dict[str, Any],
    module_id: str,
    requested_level: str,
    is_explicit_deny: bool = False,
    existing_explicit_deny: bool = False,
) -> None:
    lvl = requested_level.upper().strip()
    if lvl not in PERMISSION_LEVELS:
        raise HTTPException(status_code=400, detail=f"Invalid permission level '{requested_level}'.")
    if _is_super(actor):
        return
    if lvl == "SUPER_ADMIN":
        raise HTTPException(status_code=403, detail="Only Super Admin may reference SUPER_ADMIN permissions.")
    if existing_explicit_deny and not is_explicit_deny and lvl != "NO_ACCESS":
        raise HTTPException(status_code=403, detail=f"Explicit DENY on '{module_id}' cannot be overridden by a delegated admin.")
    actor_perms = actor.get("module_permissions", {})
    actor_cfg = actor_perms.get(module_id)
    if not actor_cfg and lvl != "NO_ACCESS" and not is_explicit_deny:
        raise HTTPException(status_code=403, detail=f"Cannot grant access to '{module_id}' outside your own authority.")
    if actor_cfg and not is_explicit_deny and lvl != "NO_ACCESS":
        actor_lvl = str(actor_cfg.get("level", "NO_ACCESS")).upper()
        if _LEVEL_RANK.get(lvl, 0) > _LEVEL_RANK.get(actor_lvl, 0):
            raise HTTPException(
                status_code=403,
                detail=f"Cannot grant level '{lvl}' on '{module_id}' (exceeds your '{actor_lvl}' authority).",
            )


class DeptCreateIn(BaseModel):
    code: Optional[str] = "AUTO"
    name: str
    description: Optional[str] = None
    head_user_uid: Optional[str] = None
    data_scope: str = "DEPARTMENT"
    template_id: Optional[int] = None
    initial_permissions: Optional[List["ModulePermEntry"]] = None


class DeptUpdateIn(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


class AssignHeadIn(BaseModel):
    user_uid: str


class DeptMemberAddIn(BaseModel):
    user_uid: str
    department_role: str = "MEMBER"  # HEAD, ADMIN, MANAGER, MEMBER


class DeptStaffCreateIn(BaseModel):
    full_name: str
    email: str
    password: str
    employee_uid: Optional[str] = None
    phone: Optional[str] = None
    designation: str = "Department Staff"
    department_role: str = "MEMBER"
    reporting_manager_uid: Optional[str] = None
    is_active: bool = True
    initial_permissions: Optional[List["ModulePermEntry"]] = None


class ModulePermEntry(BaseModel):
    module_id: str
    permission_level: str = "VIEW"
    actions: Optional[List[str]] = None
    data_scope: str = "DEPARTMENT"
    is_explicit_deny: bool = False
    can_delegate: bool = True


class DeptPermissionsUpdateIn(BaseModel):
    permissions: List[ModulePermEntry]


class UserPermissionsUpdateIn(BaseModel):
    permissions: List[ModulePermEntry]


class TemplateCreateIn(BaseModel):
    code: str
    name: str
    description: Optional[str] = None
    module_permissions: Dict[str, Dict[str, Any]]


class DeptRoleCreateIn(BaseModel):
    role_code: str
    role_name: str
    description: Optional[str] = None
    default_level: str = "VIEW"


class WorkflowStageIn(BaseModel):
    stage_order: int
    stage_name: str
    responsible_role: str
    approval_required: bool = True
    escalate_after_hours: int = 24


class DeptWorkflowUpsertIn(BaseModel):
    workflow_type: str
    name: str
    stages: List[WorkflowStageIn]
    notification_recipients: List[str] = []
    is_active: bool = True


class DeptDashboardConfigIn(BaseModel):
    widgets: List[str]
    visible_reports: List[str] = ["headcount_summary", "audit_activity"]
    data_scope: str = "DEPARTMENT"


@router.get("/overview")
def get_organization_overview(request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    depts = db.query(Department).order_by(Department.name.asc()).all()
    if not _is_super(actor):
        my_dept_ids = {
            m.department_id
            for m in db.query(DepartmentMember).filter(DepartmentMember.user_uid == actor.get("user_uid")).all()
        }
        depts = [d for d in depts if d.id in my_dept_ids or d.name == actor.get("department")]

    users = db.query(UserAccount).order_by(UserAccount.id.asc()).all()
    templates = db.query(PermissionTemplate).order_by(PermissionTemplate.id.asc()).all()
    return {
        "total_departments": len(depts),
        "active_departments": sum(1 for d in depts if d.is_active),
        "total_users": len(users) if _is_super(actor) else sum(1 for u in users if u.department in {d.name for d in depts}),
        "total_templates": len(templates),
        "is_super_admin": _is_super(actor),
        "registry": MODULE_PERMISSION_REGISTRY,
        "permission_levels": PERMISSION_LEVELS,
        "data_scopes": DATA_SCOPES,
        "all_actions": ALL_ACTIONS,
        "level_default_actions": LEVEL_DEFAULT_ACTIONS,
    }


@router.get("/users")
def list_organization_users(
    request: Request,
    scope: str = Query("managed"),
    db: Session = Depends(get_db),
):
    _ensure_org_tables(db)
    actor = _actor(request)
    is_super = _is_super(actor)
    if is_super:
        users = db.query(UserAccount).order_by(UserAccount.id.asc()).all()
    else:
        actor_depts = {
            m.department_id
            for m in db.query(DepartmentMember)
            .filter(DepartmentMember.user_uid == actor.get("user_uid"), DepartmentMember.department_role.in_(["HEAD", "ADMIN"]))
            .all()
        }
        if actor_depts and scope == "directory":
            users = (
                db.query(UserAccount)
                .filter(
                    UserAccount.is_active == True,
                    UserAccount.role.notin_(["DIRECTOR", "CLIENT", "VENDOR"]),
                )
                .order_by(UserAccount.id.asc())
                .all()
            )
        elif actor_depts:
            member_uids = {
                m.user_uid
                for m in db.query(DepartmentMember).filter(DepartmentMember.department_id.in_(actor_depts)).all()
            }
            users = db.query(UserAccount).filter(UserAccount.user_uid.in_(member_uids)).order_by(UserAccount.id.asc()).all() if member_uids else []
        else:
            users = db.query(UserAccount).filter(UserAccount.user_uid == actor.get("user_uid")).all()

    memberships = db.query(DepartmentMember).all()
    depts_by_id = {d.id: d.name for d in db.query(Department).all()}
    user_depts: Dict[str, List[Dict[str, Any]]] = {}
    for m in memberships:
        user_depts.setdefault(m.user_uid, []).append({
            "department_id": m.department_id,
            "department_name": depts_by_id.get(m.department_id, ""),
            "department_role": m.department_role,
        })

    out = []
    for u in users:
        try:
            overrides = json.loads(u.module_permissions_json or "{}")
        except Exception:
            overrides = {}
        out.append({
            "id": u.id,
            "user_uid": u.user_uid,
            "email": u.email,
            "name": u.name,
            "full_name": u.name,
            "role": u.role,
            "department": u.department,
            "designation": getattr(u, "title", None),
            "is_active": bool(u.is_active),
            "default_data_scope": getattr(u, "data_scope", "ORGANIZATION"),
            "module_permissions": overrides if isinstance(overrides, dict) else {},
            "departments": user_depts.get(u.user_uid, []),
        })
    return out


@router.get("/departments")
def list_org_departments(request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    depts = db.query(Department).order_by(Department.id.asc()).all()
    if not _is_super(actor):
        my_dept_ids = {
            m.department_id
            for m in db.query(DepartmentMember).filter(DepartmentMember.user_uid == actor.get("user_uid")).all()
        }
        depts = [d for d in depts if d.id in my_dept_ids or d.name == actor.get("department")]
    out = []
    for d in depts:
        m_cnt = db.query(DepartmentMember).filter(DepartmentMember.department_id == d.id).count()
        p_cnt = db.query(DepartmentPermission).filter(DepartmentPermission.department_id == d.id).count()
        head = (
            db.query(DepartmentMember)
            .filter(DepartmentMember.department_id == d.id, DepartmentMember.department_role == "HEAD")
            .first()
        )
        out.append({
            "id": d.id,
            "code": d.code,
            "name": d.name,
            "description": d.description,
            "head_name": d.head_name,
            "head_user_uid": head.user_uid if head else None,
            "is_active": d.is_active,
            "member_count": m_cnt,
            "permission_rules_count": p_cnt,
            "created_at": d.created_at.isoformat() if d.created_at else None,
        })
    return out


@router.post("/departments", status_code=201)
def create_org_department(body: DeptCreateIn, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    if not _is_super(actor):
        # Delegated admin needs 'create' on 'organization'
        org_cfg = actor.get("module_permissions", {}).get("organization", {})
        if "create" not in org_cfg.get("actions", []):
            raise HTTPException(status_code=403, detail="Insufficient permissions to create departments.")

    raw_code = (body.code or "").strip().upper()
    name = body.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Department name is required.")
    if not raw_code or raw_code == "AUTO":
        slug = re.sub(r"[^A-Z0-9]+", "-", name.upper()).strip("-")[:10] or "DEPT"
        code = f"{slug}-{secrets.token_hex(2).upper()}"
    else:
        code = raw_code
    if db.query(Department).filter(or_(Department.code == code, Department.name == name)).first():
        raise HTTPException(status_code=400, detail="Department code or name already exists.")

    head_user = None
    if body.head_user_uid:
        head_user = db.query(UserAccount).filter(UserAccount.user_uid == body.head_user_uid).first()
        if not head_user:
            raise HTTPException(status_code=404, detail="Assigned department head user not found.")

    dept = Department(
        code=code,
        name=name,
        description=body.description,
        head_name=head_user.name if head_user else None,
        is_active=True,
    )
    db.add(dept)
    db.commit()
    db.refresh(dept)

    if head_user:
        db.add(
            DepartmentMember(
                department_id=dept.id,
                user_uid=head_user.user_uid,
                user_email=head_user.email,
                department_role="HEAD",
                assigned_by=actor["email"],
            )
        )
        head_user.department = dept.name

    # Initialize default department roles & dashboard config automatically
    for r_code, r_name, r_lvl in [
        ("HEAD", "Department Head", "MANAGE"),
        ("MANAGER", "Team Manager", "APPROVE"),
        ("MEMBER", "Department Member", "CREATE"),
    ]:
        db.add(
            DepartmentRoleDefinition(
                department_id=dept.id,
                role_code=r_code,
                role_name=r_name,
                default_level=r_lvl,
                created_by=actor["email"],
            )
        )
    scope = body.data_scope.upper().strip() if body.data_scope.upper().strip() in DATA_SCOPES else "DEPARTMENT"
    db.add(
        DepartmentDashboardConfig(
            department_id=dept.id,
            data_scope=scope,
            updated_by=actor["email"],
        )
    )
    if body.template_id:
        tpl = db.query(PermissionTemplate).filter(PermissionTemplate.id == body.template_id).first()
        if tpl:
            try:
                tpl_perms = json.loads(tpl.module_permissions_json or "{}")
                for mid, cfg in tpl_perms.items():
                    if mid in REGISTRY_BY_ID and isinstance(cfg, dict):
                        lvl = str(cfg.get("level", "VIEW")).upper()
                        db.add(
                            DepartmentPermission(
                                department_id=dept.id,
                                module_id=mid,
                                permission_level=lvl if lvl in PERMISSION_LEVELS else "VIEW",
                                actions_json=json.dumps(LEVEL_DEFAULT_ACTIONS.get(lvl, ["view"])),
                                data_scope=str(cfg.get("scope", scope)).upper(),
                                is_explicit_deny=(lvl == "NO_ACCESS"),
                                updated_by=actor["email"],
                            )
                        )
            except Exception:
                pass

    if body.initial_permissions:
        for entry in body.initial_permissions:
            if entry.module_id not in REGISTRY_BY_ID:
                continue
            lvl = entry.permission_level.upper().strip()
            if lvl not in PERMISSION_LEVELS:
                lvl = "VIEW"
            escope = entry.data_scope.upper().strip()
            if escope not in DATA_SCOPES:
                escope = scope
            actions = (
                [a for a in entry.actions if a in ALL_ACTIONS]
                if entry.actions is not None
                else list(LEVEL_DEFAULT_ACTIONS.get(lvl, []))
            )
            existing_perm = (
                db.query(DepartmentPermission)
                .filter(DepartmentPermission.department_id == dept.id, DepartmentPermission.module_id == entry.module_id)
                .first()
            )
            is_deny = bool(entry.is_explicit_deny) or (lvl == "NO_ACCESS")
            if existing_perm:
                existing_perm.permission_level = lvl
                existing_perm.actions_json = json.dumps(actions)
                existing_perm.data_scope = escope
                existing_perm.is_explicit_deny = is_deny
                existing_perm.can_delegate = bool(entry.can_delegate)
                existing_perm.updated_by = actor["email"]
            else:
                db.add(
                    DepartmentPermission(
                        department_id=dept.id,
                        module_id=entry.module_id,
                        permission_level=lvl,
                        actions_json=json.dumps(actions),
                        data_scope=escope,
                        is_explicit_deny=is_deny,
                        can_delegate=bool(entry.can_delegate),
                        updated_by=actor["email"],
                    )
                )

    _log_org_audit(db, actor, "CREATE_DEPARTMENT", "DEPARTMENT", dept.code, None, {"id": dept.id, "name": dept.name, "head": head_user.user_uid if head_user else None})
    db.commit()
    return {"id": dept.id, "code": dept.code, "name": dept.name, "head_name": dept.head_name, "is_active": dept.is_active}


@router.get("/departments/{dept_id}")
def get_org_department_details(dept_id: int, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
    if not _is_super(actor):
        is_mem = db.query(DepartmentMember).filter(DepartmentMember.department_id == dept_id, DepartmentMember.user_uid == actor.get("user_uid")).first()
        if not is_mem and dept.name != actor.get("department"):
            raise HTTPException(status_code=403, detail="Access denied to this department.")

    members = (
        db.query(DepartmentMember, UserAccount)
        .join(UserAccount, DepartmentMember.user_uid == UserAccount.user_uid)
        .filter(DepartmentMember.department_id == dept_id)
        .all()
    )
    perms = db.query(DepartmentPermission).filter(DepartmentPermission.department_id == dept_id).all()
    head_row = next((dm for dm, _ in members if dm.department_role == "HEAD"), None)
    return {
        "department": {
            "id": dept.id,
            "code": dept.code,
            "name": dept.name,
            "description": dept.description,
            "head_name": dept.head_name,
            "head_user_uid": head_row.user_uid if head_row else None,
            "is_active": dept.is_active,
            "created_at": dept.created_at.isoformat() if dept.created_at else None,
        },
        "members": [
            {
                "id": dm.id,
                "user_uid": u.user_uid,
                "name": u.name,
                "email": u.email,
                "system_role": u.role,
                "department_role": dm.department_role,
                "assigned_by": dm.assigned_by,
            }
            for dm, u in members
        ],
        "permissions": [
            {
                "module_id": p.module_id,
                "permission_level": p.permission_level,
                "actions": json.loads(p.actions_json or "[]"),
                "data_scope": p.data_scope,
                "is_explicit_deny": bool(p.is_explicit_deny),
                "can_delegate": bool(getattr(p, "can_delegate", True)),
                "updated_by": p.updated_by,
            }
            for p in perms
        ],
    }


@router.patch("/departments/{dept_id}")
def update_org_department(dept_id: int, body: DeptUpdateIn, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    dept = _assert_dept_authority(db, actor, dept_id)
    prev = {"name": dept.name, "description": dept.description, "is_active": dept.is_active}
    if body.name is not None and body.name.strip():
        dept.name = body.name.strip()
    if body.description is not None:
        dept.description = body.description
    if body.is_active is not None:
        if not _is_super(actor):
            raise HTTPException(status_code=403, detail="Only Super Admin can activate/deactivate departments.")
        dept.is_active = body.is_active
    _log_org_audit(db, actor, "UPDATE_DEPARTMENT", "DEPARTMENT", dept.code, prev, {"name": dept.name, "description": dept.description, "is_active": dept.is_active})
    db.commit()
    db.refresh(dept)
    return {"id": dept.id, "code": dept.code, "name": dept.name, "description": dept.description, "is_active": dept.is_active}


@router.post("/departments/{dept_id}/assign-head")
def assign_department_head(dept_id: int, body: AssignHeadIn, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    if not _is_super(actor):
        org_cfg = actor.get("module_permissions", {}).get("organization", {})
        if "assign_users" not in org_cfg.get("actions", []) and "edit" not in org_cfg.get("actions", []):
            raise HTTPException(status_code=403, detail="Not authorized to assign department heads.")
    dept = _assert_dept_authority(db, actor, dept_id)
    target = db.query(UserAccount).filter(UserAccount.user_uid == body.user_uid).first()
    if not target:
        raise HTTPException(status_code=404, detail="Target user not found.")
    if str(target.role).upper() in ("CLIENT", "VENDOR"):
        raise HTTPException(status_code=400, detail="Client and Vendor accounts cannot be assigned as internal department heads.")

    prev_head = dept.head_name
    # Demote previous HEADs in this dept to MANAGER
    for existing_head in db.query(DepartmentMember).filter(DepartmentMember.department_id == dept_id, DepartmentMember.department_role == "HEAD").all():
        existing_head.department_role = "MANAGER"

    mem = db.query(DepartmentMember).filter(DepartmentMember.department_id == dept_id, DepartmentMember.user_uid == target.user_uid).first()
    if mem:
        mem.department_role = "HEAD"
        mem.assigned_by = actor["email"]
    else:
        db.add(DepartmentMember(department_id=dept_id, user_uid=target.user_uid, user_email=target.email, department_role="HEAD", assigned_by=actor["email"]))
    dept.head_name = target.name
    target.department = dept.name
    _log_org_audit(db, actor, "ASSIGN_HEAD", "DEPARTMENT", dept.code, {"head": prev_head}, {"head": target.name, "user_uid": target.user_uid})
    db.commit()
    return {"status": "assigned", "department_id": dept_id, "head_user_uid": target.user_uid, "head_name": target.name}


@router.post("/departments/{dept_id}/members", status_code=201)
def add_department_member(dept_id: int, body: DeptMemberAddIn, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    dept = _assert_dept_authority(db, actor, dept_id)
    target = db.query(UserAccount).filter(UserAccount.user_uid == body.user_uid).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    if str(target.role).upper() in ("CLIENT", "VENDOR"):
        raise HTTPException(status_code=400, detail="Client and Vendor accounts cannot be added to internal departments.")

    drole = body.department_role.upper().strip()
    if drole not in ("HEAD", "ADMIN", "MANAGER", "MEMBER"):
        raise HTTPException(status_code=400, detail="Invalid department_role.")
    if drole in ("HEAD", "ADMIN") and not _is_super(actor):
        raise HTTPException(status_code=403, detail="Only Super Admin may assign HEAD or ADMIN department roles.")

    existing = db.query(DepartmentMember).filter(DepartmentMember.department_id == dept_id, DepartmentMember.user_uid == target.user_uid).first()
    if existing:
        prev = existing.department_role
        existing.department_role = drole
        existing.assigned_by = actor["email"]
    else:
        prev = None
        db.add(DepartmentMember(department_id=dept_id, user_uid=target.user_uid, user_email=target.email, department_role=drole, assigned_by=actor["email"]))
    target.department = dept.name
    _log_org_audit(db, actor, "ADD_MEMBER", "DEPARTMENT", dept.code, {"user_uid": target.user_uid, "role": prev}, {"user_uid": target.user_uid, "role": drole})
    db.commit()
    return {"status": "added", "department_id": dept_id, "user_uid": target.user_uid, "department_role": drole}


@router.delete("/departments/{dept_id}/members/{user_uid}")
def remove_department_member(dept_id: int, user_uid: str, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    dept = _assert_dept_authority(db, actor, dept_id)
    mem = db.query(DepartmentMember).filter(DepartmentMember.department_id == dept_id, DepartmentMember.user_uid == user_uid).first()
    if not mem:
        raise HTTPException(status_code=404, detail="Member not found in department.")
    if mem.department_role in ("HEAD", "ADMIN") and not _is_super(actor):
        raise HTTPException(status_code=403, detail="Only Super Admin may remove a department HEAD or ADMIN.")
    prev = {"user_uid": user_uid, "department_role": mem.department_role}
    was_head = mem.department_role == "HEAD"
    db.delete(mem)
    if was_head:
        dept.head_name = None
    target_user = db.query(UserAccount).filter(UserAccount.user_uid == user_uid).first()
    if target_user and target_user.department == dept.name:
        remaining = (
            db.query(Department)
            .join(DepartmentMember, DepartmentMember.department_id == Department.id)
            .filter(DepartmentMember.user_uid == user_uid, Department.id != dept_id, Department.is_active == True)
            .first()
        )
        target_user.department = remaining.name if remaining else None
    _log_org_audit(db, actor, "REMOVE_MEMBER", "DEPARTMENT", dept.code, prev, None)
    db.commit()
    return {"status": "removed", "department_id": dept_id, "user_uid": user_uid}


@router.post("/departments/{dept_id}/staff", status_code=201)
def create_department_staff(dept_id: int, body: DeptStaffCreateIn, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    dept = _assert_dept_authority(db, actor, dept_id)

    email_clean = body.email.strip().lower()
    if not email_clean or "@" not in email_clean:
        raise HTTPException(status_code=400, detail="Valid corporate email is required.")
    if not body.full_name.strip():
        raise HTTPException(status_code=400, detail="Full name is required.")
    if not body.password or len(body.password) < 6:
        raise HTTPException(status_code=400, detail="Temporary password must be at least 6 characters.")

    if db.query(UserAccount).filter(UserAccount.email == email_clean).first():
        raise HTTPException(status_code=400, detail=f"Email '{email_clean}' is already registered.")

    emp_uid = (body.employee_uid or "").strip().upper()
    if not emp_uid:
        emp_uid = f"USR-EMP-{secrets.token_hex(3).upper()}"
    if db.query(UserAccount).filter(UserAccount.user_uid == emp_uid).first():
        raise HTTPException(status_code=400, detail=f"Employee ID '{emp_uid}' already exists.")

    drole = (body.department_role or "MEMBER").upper().strip()
    if drole not in ("MEMBER", "MANAGER", "ADMIN", "HEAD"):
        raise HTTPException(status_code=400, detail="Invalid department_role.")
    if drole in ("HEAD", "ADMIN") and not _is_super(actor):
        raise HTTPException(status_code=403, detail="Department heads may only create MEMBER or MANAGER staff accounts.")

    overrides: Dict[str, Dict[str, Any]] = {}
    if body.initial_permissions:
        dept_perm_rows = db.query(DepartmentPermission).filter(DepartmentPermission.department_id == dept_id).all()
        dept_denies = {dp.module_id for dp in dept_perm_rows if dp.is_explicit_deny or dp.permission_level == "NO_ACCESS"}
        delegatable_ceilings = {
            dp.module_id: _LEVEL_RANK.get(dp.permission_level, 0)
            for dp in dept_perm_rows
            if not dp.is_explicit_deny and dp.permission_level != "NO_ACCESS" and bool(getattr(dp, "can_delegate", True))
        }
        for entry in body.initial_permissions:
            if entry.module_id not in REGISTRY_BY_ID:
                raise HTTPException(status_code=400, detail=f"Unknown module '{entry.module_id}'.")
            _assert_permission_authority(
                actor,
                entry.module_id,
                entry.permission_level,
                is_explicit_deny=entry.is_explicit_deny,
                existing_explicit_deny=(entry.module_id in dept_denies),
            )
            lvl = entry.permission_level.upper().strip()
            if not _is_super(actor):
                if entry.module_id not in delegatable_ceilings:
                    raise HTTPException(status_code=403, detail=f"Module '{entry.module_id}' is not delegated for assignment.")
                if lvl != "NO_ACCESS" and not entry.is_explicit_deny:
                    if _LEVEL_RANK.get(lvl, 0) > delegatable_ceilings[entry.module_id]:
                        raise HTTPException(status_code=403, detail=f"Requested level '{lvl}' exceeds department ceiling.")
            scope = entry.data_scope.upper().strip()
            if scope not in DATA_SCOPES:
                scope = "DEPARTMENT"
            actions = (
                [a for a in entry.actions if a in ALL_ACTIONS]
                if entry.actions is not None
                else list(LEVEL_DEFAULT_ACTIONS.get(lvl, []))
            )
            overrides[entry.module_id] = {
                "level": lvl,
                "actions": actions,
                "scope": scope,
                "is_explicit_deny": bool(entry.is_explicit_deny) or (lvl == "NO_ACCESS"),
            }

    now = datetime.utcnow()
    new_user = UserAccount(
        user_uid=emp_uid,
        email=email_clean,
        name=body.full_name.strip(),
        password_hash=hash_password(body.password),
        role="EMPLOYEE",
        title=(body.designation or "Department Staff").strip(),
        department=dept.name,
        data_scope="DEPARTMENT",
        module_permissions_json=json.dumps(overrides) if overrides else None,
        is_active=bool(body.is_active),
        created_at=now,
        updated_at=now,
    )
    db.add(new_user)
    db.add(
        DepartmentMember(
            department_id=dept_id,
            user_uid=emp_uid,
            user_email=email_clean,
            department_role=drole,
            assigned_by=actor["email"],
        )
    )
    _log_org_audit(
        db,
        actor,
        "CREATE_STAFF_ACCOUNT",
        "USER",
        emp_uid,
        None,
        {
            "user_uid": emp_uid,
            "email": email_clean,
            "department": dept.code,
            "department_role": drole,
            "designation": new_user.title,
            "reporting_manager_uid": body.reporting_manager_uid or actor.get("user_uid"),
            "is_active": bool(body.is_active),
        },
    )
    db.commit()
    return {
        "user_uid": new_user.user_uid,
        "email": new_user.email,
        "name": new_user.name,
        "role": new_user.role,
        "department": new_user.department,
        "designation": new_user.title,
        "department_role": drole,
        "reporting_manager_uid": body.reporting_manager_uid or actor.get("user_uid"),
        "is_active": bool(new_user.is_active),
    }


@router.put("/departments/{dept_id}/permissions")
def update_department_permissions(dept_id: int, body: DeptPermissionsUpdateIn, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    if not _is_super(actor):
        raise HTTPException(status_code=403, detail="Only Super Admin can configure department module ceilings.")
    dept = _assert_dept_authority(db, actor, dept_id)

    prev_rows = {
        p.module_id: {"level": p.permission_level, "scope": p.data_scope, "deny": bool(p.is_explicit_deny)}
        for p in db.query(DepartmentPermission).filter(DepartmentPermission.department_id == dept_id).all()
    }
    new_summary = {}
    for entry in body.permissions:
        if entry.module_id not in REGISTRY_BY_ID:
            raise HTTPException(status_code=400, detail=f"Unknown module '{entry.module_id}' is not in MODULE_PERMISSION_REGISTRY.")
        existing = (
            db.query(DepartmentPermission)
            .filter(DepartmentPermission.department_id == dept_id, DepartmentPermission.module_id == entry.module_id)
            .first()
        )
        _assert_permission_authority(
            actor,
            entry.module_id,
            entry.permission_level,
            is_explicit_deny=entry.is_explicit_deny,
            existing_explicit_deny=bool(existing.is_explicit_deny) if existing else False,
        )
        lvl = entry.permission_level.upper().strip()
        if lvl == "SUPER_ADMIN":
            raise HTTPException(
                status_code=400,
                detail="SUPER_ADMIN cannot be assigned to departments; it is reserved for the Director account.",
            )
        scope = entry.data_scope.upper().strip()
        if scope not in DATA_SCOPES:
            raise HTTPException(status_code=400, detail=f"Invalid data scope '{entry.data_scope}'.")
        actions = (
            [a for a in entry.actions if a in ALL_ACTIONS]
            if entry.actions is not None
            else list(LEVEL_DEFAULT_ACTIONS.get(lvl, []))
        )
        if existing:
            existing.permission_level = lvl
            existing.actions_json = json.dumps(actions)
            existing.data_scope = scope
            existing.is_explicit_deny = bool(entry.is_explicit_deny) or (lvl == "NO_ACCESS")
            if _is_super(actor):
                existing.can_delegate = bool(entry.can_delegate)
            existing.updated_by = actor["email"]
            effective_delegate = bool(existing.can_delegate)
        else:
            effective_delegate = bool(entry.can_delegate) if _is_super(actor) else False
            db.add(
                DepartmentPermission(
                    department_id=dept_id,
                    module_id=entry.module_id,
                    permission_level=lvl,
                    actions_json=json.dumps(actions),
                    data_scope=scope,
                    is_explicit_deny=bool(entry.is_explicit_deny) or (lvl == "NO_ACCESS"),
                    can_delegate=effective_delegate,
                    updated_by=actor["email"],
                )
            )
        new_summary[entry.module_id] = {
            "level": lvl,
            "scope": scope,
            "deny": bool(entry.is_explicit_deny) or (lvl == "NO_ACCESS"),
            "can_delegate": effective_delegate,
        }

    _log_org_audit(db, actor, "UPDATE_DEPT_PERMISSION", "DEPARTMENT", dept.code, prev_rows, new_summary)
    db.commit()
    return {"status": "updated", "department_id": dept_id, "updated_modules": len(new_summary)}


@router.put("/users/{user_uid}/permissions")
def update_individual_user_permissions(user_uid: str, body: UserPermissionsUpdateIn, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    target = db.query(UserAccount).filter(UserAccount.user_uid == user_uid).first()
    if not target:
        raise HTTPException(status_code=404, detail="Target user not found.")
    if str(target.role).upper() in ("CLIENT", "VENDOR"):
        raise HTTPException(status_code=403, detail="Client and Vendor accounts cannot receive internal module permissions.")
    if target.role == "DIRECTOR" and not _is_super(actor):
        raise HTTPException(status_code=403, detail="Cannot modify Super Admin user permissions.")
    if not _is_super(actor):
        if target.user_uid == actor.get("user_uid"):
            raise HTTPException(status_code=403, detail="Department heads cannot modify their own permission authority.")
        # Delegated admin/head must manage a department that the target belongs to
        actor_depts = {
            m.department_id
            for m in db.query(DepartmentMember)
            .filter(DepartmentMember.user_uid == actor.get("user_uid"), DepartmentMember.department_role.in_(["HEAD", "ADMIN"]))
            .all()
        }
        target_depts = {
            m.department_id
            for m in db.query(DepartmentMember).filter(DepartmentMember.user_uid == target.user_uid).all()
        }
        shared_depts = actor_depts & target_depts
        if not shared_depts:
            raise HTTPException(status_code=403, detail="Target user is outside your department authority.")
    else:
        shared_depts = set()

    # Resolve department explicit denies and delegation ceilings so non-SuperAdmin cannot exceed department authority
    _, _, dept_ids = resolve_user_permissions_with_departments(db, target)
    dept_denies = set()
    delegatable_ceilings: Dict[str, int] = {}
    if dept_ids:
        dept_perm_rows = db.query(DepartmentPermission).filter(DepartmentPermission.department_id.in_(dept_ids)).all()
        for dp in dept_perm_rows:
            if dp.is_explicit_deny or dp.permission_level == "NO_ACCESS":
                dept_denies.add(dp.module_id)
                continue
            if dp.department_id in shared_depts and bool(getattr(dp, "can_delegate", True)):
                rank = _LEVEL_RANK.get(dp.permission_level, 0)
                if rank > delegatable_ceilings.get(dp.module_id, -1):
                    delegatable_ceilings[dp.module_id] = rank

    prev_json = target.module_permissions_json
    overrides: Dict[str, Dict[str, Any]] = {}
    if prev_json:
        try:
            overrides = json.loads(prev_json)
        except Exception:
            overrides = {}

    for entry in body.permissions:
        if entry.module_id not in REGISTRY_BY_ID:
            raise HTTPException(status_code=400, detail=f"Unknown module '{entry.module_id}' is not in MODULE_PERMISSION_REGISTRY.")
        _assert_permission_authority(
            actor,
            entry.module_id,
            entry.permission_level,
            is_explicit_deny=entry.is_explicit_deny,
            existing_explicit_deny=(entry.module_id in dept_denies),
        )
        lvl = entry.permission_level.upper().strip()
        if not _is_super(actor):
            if entry.module_id not in delegatable_ceilings:
                raise HTTPException(
                    status_code=403,
                    detail=f"Module '{entry.module_id}' is not delegated for assignment by Department Head.",
                )
            if lvl != "NO_ACCESS" and not entry.is_explicit_deny:
                if _LEVEL_RANK.get(lvl, 0) > delegatable_ceilings[entry.module_id]:
                    raise HTTPException(
                        status_code=403,
                        detail=f"Requested level '{lvl}' on '{entry.module_id}' exceeds department ceiling.",
                    )
        scope = entry.data_scope.upper().strip()
        if scope not in DATA_SCOPES:
            raise HTTPException(status_code=400, detail=f"Invalid data scope '{entry.data_scope}'.")
        actions = (
            [a for a in entry.actions if a in ALL_ACTIONS]
            if entry.actions is not None
            else list(LEVEL_DEFAULT_ACTIONS.get(lvl, []))
        )
        overrides[entry.module_id] = {
            "level": lvl,
            "actions": actions,
            "scope": scope,
            "is_explicit_deny": bool(entry.is_explicit_deny) or (lvl == "NO_ACCESS"),
        }

    target.module_permissions_json = json.dumps(overrides)
    target.updated_at = datetime.utcnow()
    _log_org_audit(db, actor, "UPDATE_USER_PERMISSION", "USER", target.user_uid, prev_json, overrides)
    db.commit()
    return {"status": "updated", "user_uid": target.user_uid, "module_permissions": overrides}


@router.get("/templates")
def list_permission_templates(request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    _actor(request)
    rows = db.query(PermissionTemplate).order_by(PermissionTemplate.id.asc()).all()
    return [
        {
            "id": r.id,
            "code": r.code,
            "name": r.name,
            "description": r.description,
            "module_permissions": json.loads(r.module_permissions_json or "{}"),
            "created_by": r.created_by,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.post("/templates", status_code=201)
def create_permission_template(body: TemplateCreateIn, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    if not _is_super(actor):
        raise HTTPException(status_code=403, detail="Only Super Admin may create permission templates.")
    code = body.code.strip().upper()
    if db.query(PermissionTemplate).filter(PermissionTemplate.code == code).first():
        raise HTTPException(status_code=400, detail="Template code already exists.")
    tpl = PermissionTemplate(
        code=code,
        name=body.name.strip(),
        description=body.description,
        module_permissions_json=json.dumps(body.module_permissions),
        created_by=actor["email"],
    )
    db.add(tpl)
    _log_org_audit(db, actor, "CREATE_TEMPLATE", "TEMPLATE", code, None, body.module_permissions)
    db.commit()
    db.refresh(tpl)
    return {"id": tpl.id, "code": tpl.code, "name": tpl.name}


@router.get("/audit-logs")
def get_organization_audit_logs(
    limit: int = Query(100, ge=1, le=300),
    request: Request = None,
    db: Session = Depends(get_db),
):
    _ensure_org_tables(db)
    actor = _actor(request)
    q = db.query(OrganizationAuditLog)
    if not _is_super(actor):
        # Scoped to departments where actor is HEAD or ADMIN
        my_codes = {
            d.code
            for d in db.query(Department)
            .join(DepartmentMember, DepartmentMember.department_id == Department.id)
            .filter(DepartmentMember.user_uid == actor.get("user_uid"), DepartmentMember.department_role.in_(["HEAD", "ADMIN"]))
            .all()
        }
        if not my_codes:
            return []
        q = q.filter(OrganizationAuditLog.target_id.in_(list(my_codes)))
    rows = q.order_by(OrganizationAuditLog.id.desc()).limit(limit).all()
    return [
        {
            "id": r.id,
            "actor_user_uid": r.actor_user_uid,
            "actor_email": r.actor_email,
            "actor_role": r.actor_role,
            "action": r.action,
            "target_type": r.target_type,
            "target_id": r.target_id,
            "previous_value": r.previous_value,
            "new_value": r.new_value,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.post("/departments/{dept_id}/archive")
def archive_department(dept_id: int, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    if not _is_super(actor):
        raise HTTPException(status_code=403, detail="Only Super Admin may archive departments.")
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
    prev = dept.is_active
    dept.is_active = False
    _log_org_audit(db, actor, "ARCHIVE_DEPARTMENT", "DEPARTMENT", dept.code, {"is_active": prev}, {"is_active": False})
    db.commit()
    return {"status": "archived", "department_id": dept.id, "is_active": dept.is_active}


@router.get("/departments/{dept_id}/roles")
def list_department_roles(dept_id: int, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
    if not _is_super(actor):
        mem = db.query(DepartmentMember).filter(DepartmentMember.department_id == dept_id, DepartmentMember.user_uid == actor.get("user_uid")).first()
        if not mem and dept.name != actor.get("department"):
            raise HTTPException(status_code=403, detail="Access denied to department roles.")
    rows = db.query(DepartmentRoleDefinition).filter(DepartmentRoleDefinition.department_id == dept_id).order_by(DepartmentRoleDefinition.id.asc()).all()
    return [
        {
            "id": r.id,
            "role_code": r.role_code,
            "role_name": r.role_name,
            "description": r.description,
            "default_level": r.default_level,
            "created_by": r.created_by,
        }
        for r in rows
    ]


@router.post("/departments/{dept_id}/roles", status_code=201)
def create_department_role(dept_id: int, body: DeptRoleCreateIn, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    dept = _assert_dept_authority(db, actor, dept_id)
    rc = body.role_code.strip().upper()
    lvl = body.default_level.strip().upper()
    if lvl not in PERMISSION_LEVELS or (lvl == "SUPER_ADMIN" and not _is_super(actor)):
        raise HTTPException(status_code=403 if lvl == "SUPER_ADMIN" else 400, detail="Invalid or unauthorized default_level.")
    if db.query(DepartmentRoleDefinition).filter(DepartmentRoleDefinition.department_id == dept_id, DepartmentRoleDefinition.role_code == rc).first():
        raise HTTPException(status_code=400, detail="Role code already exists in this department.")
    row = DepartmentRoleDefinition(
        department_id=dept_id,
        role_code=rc,
        role_name=body.role_name.strip(),
        description=body.description,
        default_level=lvl,
        created_by=actor["email"],
    )
    db.add(row)
    _log_org_audit(db, actor, "CREATE_DEPT_ROLE", "DEPARTMENT", dept.code, None, {"role_code": rc, "default_level": lvl})
    db.commit()
    db.refresh(row)
    return {"id": row.id, "role_code": row.role_code, "role_name": row.role_name, "default_level": row.default_level}


@router.get("/departments/{dept_id}/workflows")
def list_department_workflows(dept_id: int, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
    if not _is_super(actor):
        mem = db.query(DepartmentMember).filter(DepartmentMember.department_id == dept_id, DepartmentMember.user_uid == actor.get("user_uid")).first()
        if not mem and dept.name != actor.get("department"):
            raise HTTPException(status_code=403, detail="Access denied to department workflows.")
    rows = db.query(DepartmentWorkflow).filter(DepartmentWorkflow.department_id == dept_id).order_by(DepartmentWorkflow.id.asc()).all()
    return [
        {
            "id": w.id,
            "workflow_type": w.workflow_type,
            "name": w.name,
            "stages": json.loads(w.stages_json or "[]"),
            "notification_recipients": json.loads(w.notification_recipients_json or "[]"),
            "is_active": w.is_active,
            "created_by": w.created_by,
        }
        for w in rows
    ]


@router.put("/departments/{dept_id}/workflows")
def upsert_department_workflow(dept_id: int, body: DeptWorkflowUpsertIn, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    dept = _assert_dept_authority(db, actor, dept_id)
    wf_type = body.workflow_type.strip().upper()
    stages = [s.model_dump() for s in sorted(body.stages, key=lambda x: x.stage_order)]
    existing = db.query(DepartmentWorkflow).filter(DepartmentWorkflow.department_id == dept_id, DepartmentWorkflow.workflow_type == wf_type).first()
    prev = {"name": existing.name, "stages": json.loads(existing.stages_json or "[]")} if existing else None
    if existing:
        existing.name = body.name.strip()
        existing.stages_json = json.dumps(stages)
        existing.notification_recipients_json = json.dumps(body.notification_recipients)
        existing.is_active = body.is_active
    else:
        existing = DepartmentWorkflow(
            department_id=dept_id,
            workflow_type=wf_type,
            name=body.name.strip(),
            stages_json=json.dumps(stages),
            notification_recipients_json=json.dumps(body.notification_recipients),
            is_active=body.is_active,
            created_by=actor["email"],
        )
        db.add(existing)
    _log_org_audit(db, actor, "UPSERT_DEPT_WORKFLOW", "DEPARTMENT", dept.code, prev, {"workflow_type": wf_type, "stages": stages})
    db.commit()
    return {"status": "saved", "department_id": dept_id, "workflow_type": wf_type, "stage_count": len(stages)}


@router.get("/departments/{dept_id}/dashboard-config")
def get_department_dashboard_config(dept_id: int, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
    if not _is_super(actor):
        mem = db.query(DepartmentMember).filter(DepartmentMember.department_id == dept_id, DepartmentMember.user_uid == actor.get("user_uid")).first()
        if not mem and dept.name != actor.get("department"):
            raise HTTPException(status_code=403, detail="Access denied to department dashboard config.")
    cfg = db.query(DepartmentDashboardConfig).filter(DepartmentDashboardConfig.department_id == dept_id).first()
    if not cfg:
        return {
            "department_id": dept_id,
            "widgets": ["dept_headcount", "dept_members", "dept_workflows", "dept_notifications"],
            "visible_reports": ["headcount_summary", "audit_activity"],
            "data_scope": "DEPARTMENT",
        }
    return {
        "department_id": dept_id,
        "widgets": json.loads(cfg.widgets_json or "[]"),
        "visible_reports": json.loads(cfg.visible_reports_json or "[]"),
        "data_scope": cfg.data_scope,
        "updated_by": cfg.updated_by,
    }


@router.put("/departments/{dept_id}/dashboard-config")
def update_department_dashboard_config(dept_id: int, body: DeptDashboardConfigIn, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    dept = _assert_dept_authority(db, actor, dept_id)
    scope = body.data_scope.upper().strip()
    if scope not in DATA_SCOPES:
        raise HTTPException(status_code=400, detail="Invalid data_scope.")
    cfg = db.query(DepartmentDashboardConfig).filter(DepartmentDashboardConfig.department_id == dept_id).first()
    prev = {"widgets": json.loads(cfg.widgets_json or "[]"), "data_scope": cfg.data_scope} if cfg else None
    if cfg:
        cfg.widgets_json = json.dumps(body.widgets)
        cfg.visible_reports_json = json.dumps(body.visible_reports)
        cfg.data_scope = scope
        cfg.updated_by = actor["email"]
    else:
        db.add(
            DepartmentDashboardConfig(
                department_id=dept_id,
                widgets_json=json.dumps(body.widgets),
                visible_reports_json=json.dumps(body.visible_reports),
                data_scope=scope,
                updated_by=actor["email"],
            )
        )
    _log_org_audit(db, actor, "UPDATE_DEPT_DASHBOARD", "DEPARTMENT", dept.code, prev, {"widgets": body.widgets, "data_scope": scope})
    db.commit()
    return {"status": "updated", "department_id": dept_id, "widgets": body.widgets, "data_scope": scope}


@router.get("/departments/{dept_id}/dashboard-data")
def get_department_dashboard_data(dept_id: int, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    dept = db.query(Department).filter(Department.id == dept_id).first()
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found.")
    if not _is_super(actor):
        mem = db.query(DepartmentMember).filter(DepartmentMember.department_id == dept_id, DepartmentMember.user_uid == actor.get("user_uid")).first()
        if not mem and dept.name != actor.get("department"):
            raise HTTPException(status_code=403, detail="Cross-department dashboard access denied.")

    cfg = db.query(DepartmentDashboardConfig).filter(DepartmentDashboardConfig.department_id == dept_id).first()
    widgets = json.loads(cfg.widgets_json or "[]") if cfg else ["dept_headcount", "dept_members", "dept_workflows", "dept_notifications"]
    member_count = db.query(DepartmentMember).filter(DepartmentMember.department_id == dept_id).count()
    workflow_count = db.query(DepartmentWorkflow).filter(DepartmentWorkflow.department_id == dept_id, DepartmentWorkflow.is_active == True).count()
    perm_count = db.query(DepartmentPermission).filter(DepartmentPermission.department_id == dept_id).count()
    role_count = db.query(DepartmentRoleDefinition).filter(DepartmentRoleDefinition.department_id == dept_id).count()
    return {
        "department": {"id": dept.id, "code": dept.code, "name": dept.name, "head_name": dept.head_name, "is_active": dept.is_active},
        "widgets": widgets,
        "metrics": {
            "member_count": member_count,
            "active_workflows": workflow_count,
            "configured_module_rules": perm_count,
            "department_roles": role_count,
        },
    }


@router.post("/departments/{dept_id}/apply-template/{template_id}")
def apply_template_to_department(dept_id: int, template_id: int, request: Request, db: Session = Depends(get_db)):
    _ensure_org_tables(db)
    actor = _actor(request)
    dept = _assert_dept_authority(db, actor, dept_id)
    tpl = db.query(PermissionTemplate).filter(PermissionTemplate.id == template_id).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="Permission template not found.")
    tpl_perms = json.loads(tpl.module_permissions_json or "{}")
    applied = []
    for mid, cfg in tpl_perms.items():
        if mid not in REGISTRY_BY_ID or not isinstance(cfg, dict):
            continue
        lvl = str(cfg.get("level", "VIEW")).upper()
        scope = str(cfg.get("scope", "DEPARTMENT")).upper()
        is_deny = bool(cfg.get("is_explicit_deny", False)) or (lvl == "NO_ACCESS")
        existing = db.query(DepartmentPermission).filter(DepartmentPermission.department_id == dept_id, DepartmentPermission.module_id == mid).first()
        _assert_permission_authority(actor, mid, lvl, is_explicit_deny=is_deny, existing_explicit_deny=bool(existing.is_explicit_deny) if existing else False)
        if existing:
            existing.permission_level = lvl
            existing.actions_json = json.dumps(LEVEL_DEFAULT_ACTIONS.get(lvl, ["view"]))
            existing.data_scope = scope if scope in DATA_SCOPES else "DEPARTMENT"
            existing.is_explicit_deny = is_deny
            existing.updated_by = actor["email"]
        else:
            db.add(
                DepartmentPermission(
                    department_id=dept_id,
                    module_id=mid,
                    permission_level=lvl,
                    actions_json=json.dumps(LEVEL_DEFAULT_ACTIONS.get(lvl, ["view"])),
                    data_scope=scope if scope in DATA_SCOPES else "DEPARTMENT",
                    is_explicit_deny=is_deny,
                    updated_by=actor["email"],
                )
            )
        applied.append(mid)
    _log_org_audit(db, actor, "APPLY_TEMPLATE", "DEPARTMENT", dept.code, None, {"template": tpl.code, "modules": applied})
    db.commit()
    return {"status": "applied", "department_id": dept_id, "template": tpl.code, "applied_modules": applied}


# ─── Organization Setup Profile ──────────────────────────────────────────────────

@router.get("/profile")
def get_organization_profile(request: Request, db: Session = Depends(get_db)):
    from app.models.organization import OrganizationProfile
    OrganizationProfile.__table__.create(bind=db.get_bind(), checkfirst=True)
    prof = db.query(OrganizationProfile).order_by(OrganizationProfile.id.asc()).first()
    if not prof:
        return {"is_setup_complete": False, "status": "Draft"}
    return {
        "id": prof.id,
        "organization_name": prof.organization_name,
        "legal_name": prof.legal_name,
        "organization_type": prof.organization_type,
        "cin": prof.cin,
        "gstin": prof.gstin,
        "pan": prof.pan,
        "incorporation_date": prof.incorporation_date,
        "website": prof.website,
        "official_email": prof.official_email,
        "official_phone": prof.official_phone,
        "address_line_1": prof.address_line_1,
        "address_line_2": prof.address_line_2,
        "country": prof.country,
        "state": prof.state,
        "city": prof.city,
        "district": prof.district,
        "postal_code": prof.postal_code,
        "registered_office_address": prof.registered_office_address,
        "corporate_office_address": prof.corporate_office_address,
        "contact_name": prof.contact_name,
        "contact_designation": prof.contact_designation,
        "contact_email": prof.contact_email,
        "contact_mobile": prof.contact_mobile,
        "contact_alt_phone": prof.contact_alt_phone,
        "logo_url": prof.logo_url,
        "favicon_url": prof.favicon_url,
        "primary_color": prof.primary_color,
        "secondary_color": prof.secondary_color,
        "industry": prof.industry,
        "employee_count": prof.employee_count,
        "fiscal_year_start": prof.fiscal_year_start,
        "default_currency": prof.default_currency,
        "timezone": prof.timezone,
        "description": prof.description,
        "status": prof.status,
        "is_setup_complete": prof.is_setup_complete,
        "updated_by": prof.updated_by,
        "updated_at": prof.updated_at.isoformat() if prof.updated_at else None,
    }


@router.put("/profile")
def upsert_organization_profile(payload: dict, request: Request, db: Session = Depends(get_db)):
    from app.models.organization import OrganizationProfile
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Organization Administrators (Director / Super Admin) can update organization setup.")
    OrganizationProfile.__table__.create(bind=db.get_bind(), checkfirst=True)

    is_draft = payload.get("status") == "Draft"
    if not is_draft:
        for req_field in ("organization_name", "address_line_1", "country", "state", "city", "postal_code", "contact_name", "contact_email", "contact_mobile"):
            if not str(payload.get(req_field) or "").strip():
                raise HTTPException(status_code=400, detail=f"'{req_field}' is required.")

    prof = db.query(OrganizationProfile).order_by(OrganizationProfile.id.asc()).first()
    if not prof:
        prof = OrganizationProfile(
            organization_name=str(payload.get("organization_name") or "").strip(),
            address_line_1=str(payload.get("address_line_1") or "").strip(),
            country=str(payload.get("country") or "India").strip(),
            state=str(payload.get("state") or "").strip(),
            city=str(payload.get("city") or "").strip(),
            postal_code=str(payload.get("postal_code") or "").strip(),
            contact_name=str(payload.get("contact_name") or "").strip(),
            contact_email=str(payload.get("contact_email") or "").strip(),
            contact_mobile=str(payload.get("contact_mobile") or "").strip(),
        )
        db.add(prof)

    updatable = (
        "organization_name", "legal_name", "organization_type", "cin", "gstin", "pan",
        "incorporation_date", "website", "official_email", "official_phone",
        "address_line_1", "address_line_2", "country", "state", "city", "district",
        "postal_code", "registered_office_address", "corporate_office_address",
        "contact_name", "contact_designation", "contact_email", "contact_mobile", "contact_alt_phone",
        "logo_url", "favicon_url", "primary_color", "secondary_color",
        "industry", "fiscal_year_start", "default_currency", "timezone", "description", "status"
    )
    for k in updatable:
        if k in payload and payload[k] is not None:
            setattr(prof, k, str(payload[k]).strip() if isinstance(payload[k], str) else payload[k])
    if "employee_count" in payload:
        prof.employee_count = int(payload["employee_count"]) if payload["employee_count"] not in (None, "") else None

    prof.is_setup_complete = not is_draft
    prof.updated_by = actor.get("email", "admin")
    db.commit()
    db.refresh(prof)
    return {"status": "saved", "id": prof.id, "is_setup_complete": prof.is_setup_complete}


@router.post("/profile/upload-branding")
async def upload_organization_branding(request: Request):
    import os
    import uuid
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Organization Administrators can upload branding assets.")
    form = await request.form()
    file = form.get("file")
    if not file or not hasattr(file, "filename"):
        raise HTTPException(status_code=400, detail="No file uploaded.")
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in (".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico"):
        raise HTTPException(status_code=400, detail="Invalid file type. Allowed: PNG, JPG, WEBP, SVG, ICO.")
    content = await file.read()
    if len(content) > 2 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File size exceeds 2 MB limit.")
    upload_dir = os.path.join(os.getcwd(), "uploads", "branding")
    os.makedirs(upload_dir, exist_ok=True)
    fname = f"brand_{uuid.uuid4().hex[:12]}{ext}"
    with open(os.path.join(upload_dir, fname), "wb") as f:
        f.write(content)
    return {"url": f"/uploads/branding/{fname}"}


# ─── Dynamic Application & Submenu Management ───────────────────────────────────

def _ensure_app_tables(db: Session):
    from app.models.organization import RegisteredApplication, ApplicationSubmenu
    RegisteredApplication.__table__.create(bind=db.get_bind(), checkfirst=True)
    ApplicationSubmenu.__table__.create(bind=db.get_bind(), checkfirst=True)


@router.get("/applications")
def list_registered_applications(request: Request, db: Session = Depends(get_db)):
    from app.models.organization import RegisteredApplication, ApplicationSubmenu
    _ensure_app_tables(db)
    actor = _actor(request)
    is_admin = actor.get("role") in ("DIRECTOR", "SUPER_ADMIN")
    q = db.query(RegisteredApplication)
    if not is_admin:
        q = q.filter(RegisteredApplication.status == "Active")
    apps = q.order_by(RegisteredApplication.display_order.asc(), RegisteredApplication.id.asc()).all()
    result = []
    for a in apps:
        sq = db.query(ApplicationSubmenu).filter(ApplicationSubmenu.application_id == a.id)
        if not is_admin:
            sq = sq.filter(ApplicationSubmenu.status == "Active")
        subs = sq.order_by(ApplicationSubmenu.display_order.asc(), ApplicationSubmenu.id.asc()).all()
        result.append({
            "id": a.id,
            "app_code": a.app_code,
            "app_name": a.app_name,
            "description": a.description,
            "icon": a.icon,
            "category": a.category,
            "route_path": a.route_path,
            "display_order": a.display_order,
            "status": a.status,
            "logo_url": a.logo_url,
            "department": a.department,
            "owner": a.owner,
            "version": a.version,
            "docs_url": a.docs_url,
            "submenus": [
                {
                    "id": s.id,
                    "application_id": s.application_id,
                    "submenu_code": s.submenu_code,
                    "submenu_name": s.submenu_name,
                    "route_path": s.route_path,
                    "icon": s.icon,
                    "display_order": s.display_order,
                    "description": s.description,
                    "required_permission": s.required_permission,
                    "status": s.status,
                }
                for s in subs
            ],
        })
    return result


@router.post("/applications", status_code=201)
def create_registered_application(payload: dict, request: Request, db: Session = Depends(get_db)):
    from app.models.organization import RegisteredApplication
    _ensure_app_tables(db)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can register applications.")
    code = (payload.get("app_code") or "").strip().lower()
    name = (payload.get("app_name") or "").strip()
    route_path = (payload.get("route_path") or "").strip()
    if not code or not name or not route_path:
        raise HTTPException(status_code=400, detail="app_code, app_name, and route_path are required.")
    if db.query(RegisteredApplication).filter(RegisteredApplication.app_code == code).first():
        raise HTTPException(status_code=409, detail=f"Application code '{code}' already exists.")
    app_rec = RegisteredApplication(
        app_code=code,
        app_name=name,
        description=(payload.get("description") or "").strip() or name,
        icon=(payload.get("icon") or "fa-cubes").strip(),
        category=(payload.get("category") or "Operations").strip(),
        route_path=route_path,
        display_order=int(payload.get("display_order") or 100),
        status=payload.get("status") if payload.get("status") in ("Active", "Inactive") else "Active",
        logo_url=payload.get("logo_url"),
        department=payload.get("department"),
        owner=payload.get("owner"),
        version=payload.get("version"),
        docs_url=payload.get("docs_url"),
    )
    db.add(app_rec)
    db.commit()
    db.refresh(app_rec)
    return app_rec


@router.patch("/applications/{app_id}")
def update_registered_application(app_id: int, payload: dict, request: Request, db: Session = Depends(get_db)):
    from app.models.organization import RegisteredApplication
    _ensure_app_tables(db)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can update applications.")
    app_rec = db.query(RegisteredApplication).filter(RegisteredApplication.id == app_id).first()
    if not app_rec:
        raise HTTPException(status_code=404, detail="Application not found.")
    for k in ("app_name", "description", "icon", "category", "route_path", "status", "logo_url", "department", "owner", "version", "docs_url"):
        if k in payload and payload[k] is not None:
            setattr(app_rec, k, payload[k])
    if "display_order" in payload and payload["display_order"] is not None:
        app_rec.display_order = int(payload["display_order"])
    db.commit()
    db.refresh(app_rec)
    return app_rec


@router.post("/applications/{app_id}/toggle-status")
def toggle_application_status(app_id: int, request: Request, db: Session = Depends(get_db)):
    from app.models.organization import RegisteredApplication
    _ensure_app_tables(db)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can toggle application status.")
    app_rec = db.query(RegisteredApplication).filter(RegisteredApplication.id == app_id).first()
    if not app_rec:
        raise HTTPException(status_code=404, detail="Application not found.")
    app_rec.status = "Inactive" if app_rec.status == "Active" else "Active"
    db.commit()
    db.refresh(app_rec)
    return {"id": app_rec.id, "status": app_rec.status}


@router.post("/applications/{app_id}/submenus", status_code=201)
def create_application_submenu(app_id: int, payload: dict, request: Request, db: Session = Depends(get_db)):
    from app.models.organization import RegisteredApplication, ApplicationSubmenu
    _ensure_app_tables(db)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can manage submenus.")
    if not db.query(RegisteredApplication).filter(RegisteredApplication.id == app_id).first():
        raise HTTPException(status_code=404, detail="Application not found.")
    code = (payload.get("submenu_code") or "").strip().lower()
    name = (payload.get("submenu_name") or "").strip()
    route_path = (payload.get("route_path") or "").strip()
    if not code or not name or not route_path:
        raise HTTPException(status_code=400, detail="submenu_code, submenu_name, and route_path are required.")
    if db.query(ApplicationSubmenu).filter(ApplicationSubmenu.application_id == app_id, ApplicationSubmenu.submenu_code == code).first():
        raise HTTPException(status_code=409, detail=f"Submenu code '{code}' already exists in this application.")
    sub = ApplicationSubmenu(
        application_id=app_id,
        submenu_code=code,
        submenu_name=name,
        route_path=route_path,
        icon=(payload.get("icon") or "fa-circle-dot").strip(),
        display_order=int(payload.get("display_order") or 10),
        description=payload.get("description"),
        required_permission=payload.get("required_permission"),
        status=payload.get("status") if payload.get("status") in ("Active", "Inactive") else "Active",
    )
    db.add(sub)
    db.commit()
    db.refresh(sub)
    return sub


@router.patch("/applications/{app_id}/submenus/{sub_id}")
def update_application_submenu(app_id: int, sub_id: int, payload: dict, request: Request, db: Session = Depends(get_db)):
    from app.models.organization import ApplicationSubmenu
    _ensure_app_tables(db)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can update submenus.")
    sub = db.query(ApplicationSubmenu).filter(ApplicationSubmenu.id == sub_id, ApplicationSubmenu.application_id == app_id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Submenu not found.")
    for k in ("submenu_name", "route_path", "icon", "description", "required_permission", "status"):
        if k in payload and payload[k] is not None:
            setattr(sub, k, payload[k])
    if "display_order" in payload and payload["display_order"] is not None:
        sub.display_order = int(payload["display_order"])
    db.commit()
    db.refresh(sub)
    return sub


# ─── Centralized Organization Document Management ───────────────────────────────

def _ensure_doc_tables(db: Session):
    from sqlalchemy import text
    from app.models.organization import OrganizationDocument
    OrganizationDocument.__table__.create(bind=db.get_bind(), checkfirst=True)
    try:
        db.execute(text("ALTER TABLE organization_documents ADD COLUMN security_classification VARCHAR(30) DEFAULT 'UNCLASSIFIED'"))
        db.commit()
    except Exception:
        db.rollback()


@router.get("/documents")
def list_organization_documents(request: Request, include_archived: bool = False, db: Session = Depends(get_db)):
    from app.models.organization import OrganizationDocument
    _ensure_doc_tables(db)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can access Document & Information Center.")
    q = db.query(OrganizationDocument)
    if not include_archived:
        q = q.filter(OrganizationDocument.is_archived == False)  # noqa: E712
    docs = q.order_by(OrganizationDocument.created_at.desc()).all()
    from app.engines.expiry_engine import classify_expiry
    return [
        {
            "id": d.id,
            "document_name": d.document_name,
            "document_category": d.document_category,
            "document_type": d.document_type,
            "document_number": d.document_number,
            "issue_date": d.issue_date,
            "expiry_date": d.expiry_date,
            "issuing_authority": d.issuing_authority,
            "description": d.description,
            "file_name": d.file_name,
            "mime_type": d.mime_type,
            "file_size_bytes": d.file_size_bytes,
            "visibility": d.visibility,
            "security_classification": getattr(d, "security_classification", "UNCLASSIFIED") or "UNCLASSIFIED",
            "department": d.department,
            "version": d.version,
            "is_archived": d.is_archived,
            "uploaded_by": d.uploaded_by,
            "created_at": d.created_at.isoformat() if d.created_at else None,
            **classify_expiry(d.expiry_date),
        }
        for d in docs
    ]


@router.post("/documents", status_code=201)
async def upload_organization_document(request: Request, db: Session = Depends(get_db)):
    import os
    import uuid
    from app.models.organization import OrganizationDocument
    _ensure_doc_tables(db)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can upload documents.")
    form = await request.form()
    file = form.get("file")
    if not file or not hasattr(file, "filename"):
        raise HTTPException(status_code=400, detail="File upload is required.")
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in (".pdf", ".doc", ".docx", ".xls", ".xlsx", ".png", ".jpg", ".jpeg"):
        raise HTTPException(status_code=400, detail="Unsupported file type. Allowed: PDF, DOC, DOCX, XLS, XLSX, PNG, JPG.")
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File size exceeds 10 MB limit.")

    doc_name = str(form.get("document_name") or "").strip()
    doc_cat = str(form.get("document_category") or "Other Documents").strip()
    if not doc_name:
        raise HTTPException(status_code=400, detail="document_name is required.")

    upload_dir = os.path.join(os.getcwd(), "uploads", "org_documents")
    os.makedirs(upload_dir, exist_ok=True)
    stored_name = f"doc_{uuid.uuid4().hex[:12]}{ext}"
    stored_path = os.path.join(upload_dir, stored_name)
    with open(stored_path, "wb") as f:
        f.write(content)

    doc = OrganizationDocument(
        document_name=doc_name,
        document_category=doc_cat,
        document_type=str(form.get("document_type") or "").strip() or None,
        document_number=str(form.get("document_number") or "").strip() or None,
        issue_date=str(form.get("issue_date") or "").strip() or None,
        expiry_date=str(form.get("expiry_date") or "").strip() or None,
        issuing_authority=str(form.get("issuing_authority") or "").strip() or None,
        description=str(form.get("description") or "").strip() or None,
        file_name=file.filename,
        file_path=stored_path,
        mime_type=getattr(file, "content_type", None),
        file_size_bytes=len(content),
        visibility=str(form.get("visibility") or "Internal").strip(),
        security_classification=str(form.get("security_classification") or "NON_SECURE").strip().upper(),
        department=str(form.get("department") or "").strip() or None,
        uploaded_by=actor.get("email", "user"),
    )
    try:
        db.add(doc)
        db.commit()
        db.refresh(doc)
    except Exception:
        db.rollback()
        if os.path.exists(stored_path):
            os.remove(stored_path)
        raise
    return {"id": doc.id, "document_name": doc.document_name, "file_name": doc.file_name}


@router.patch("/documents/{doc_id}")
def update_organization_document(doc_id: int, payload: dict, request: Request, db: Session = Depends(get_db)):
    from app.models.organization import OrganizationDocument
    _ensure_doc_tables(db)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN", "FINANCE_HEAD", "HR_HEAD", "DELIVERY_HEAD", "SOC_LEAD"):
        raise HTTPException(status_code=403, detail="Insufficient permissions to edit document metadata.")
    doc = db.query(OrganizationDocument).filter(OrganizationDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    for k in ("document_name", "document_category", "document_type", "document_number", "issue_date", "expiry_date", "issuing_authority", "description", "visibility", "security_classification", "department"):
        if k in payload and payload[k] is not None:
            setattr(doc, k, payload[k])
    doc.version = (doc.version or 1) + 1
    db.commit()
    db.refresh(doc)
    return {"id": doc.id, "version": doc.version, "status": "updated"}


@router.post("/documents/{doc_id}/archive")
def archive_organization_document(doc_id: int, request: Request, db: Session = Depends(get_db)):
    from app.models.organization import OrganizationDocument
    _ensure_doc_tables(db)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can archive documents.")
    doc = db.query(OrganizationDocument).filter(OrganizationDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    doc.is_archived = True
    db.commit()
    return {"id": doc.id, "is_archived": doc.is_archived}


@router.post("/documents/{doc_id}/unarchive")
def unarchive_organization_document(doc_id: int, request: Request, db: Session = Depends(get_db)):
    from app.models.organization import OrganizationDocument
    _ensure_doc_tables(db)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can unarchive documents.")
    doc = db.query(OrganizationDocument).filter(OrganizationDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    doc.is_archived = False
    db.commit()
    return {"id": doc.id, "is_archived": doc.is_archived}


@router.get("/documents/{doc_id}/download")
def download_organization_document(doc_id: int, request: Request, inline: bool = False, db: Session = Depends(get_db)):
    import os
    from fastapi.responses import FileResponse
    from app.models.organization import OrganizationDocument
    _ensure_doc_tables(db)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can download documents.")
    doc = db.query(OrganizationDocument).filter(OrganizationDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    if not os.path.exists(doc.file_path):
        raise HTTPException(status_code=404, detail="Stored file not found on disk.")
    disposition = "inline" if inline else "attachment"
    return FileResponse(
        doc.file_path,
        filename=doc.file_name,
        media_type=doc.mime_type or "application/octet-stream",
        content_disposition_type=disposition,
    )


@router.get("/expiry-alerts")
def get_global_expiry_alerts(request: Request, db: Session = Depends(get_db)):
    from app.models.organization import OrganizationDocument
    from app.models.iso_standards import ISOCertificationMaster
    from app.engines.expiry_engine import classify_expiry
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can view global expiry alerts.")
    _ensure_doc_tables(db)
    items = []
    for d in db.query(OrganizationDocument).filter(OrganizationDocument.is_archived == False).all():  # noqa: E712
        info = classify_expiry(d.expiry_date)
        items.append({
            "source": "Document Center",
            "id": d.id,
            "name": d.document_name,
            "category": d.document_category,
            "expiry_date": d.expiry_date,
            "responsible": d.uploaded_by,
            **info,
        })
    for c in db.query(ISOCertificationMaster).all():
        exp_val = getattr(c, "expiry_date", None) or getattr(c, "valid_until", None)
        info = classify_expiry(exp_val)
        items.append({
            "source": "ISO Certification",
            "id": c.id,
            "name": f"{c.standard_code} — {c.standard_name}",
            "category": "ISO Certifications",
            "expiry_date": str(exp_val) if exp_val else None,
            "responsible": c.management_representative,
            **info,
        })
    return {
        "summary": {
            "total_active": len(items),
            "expiring_6m": sum(1 for i in items if i["expiry_status"] == "WARNING_6M"),
            "expiring_3m": sum(1 for i in items if i["expiry_status"] == "WARNING_3M"),
            "expiring_1m": sum(1 for i in items if i["expiry_status"] == "CRITICAL_1M"),
            "expired": sum(1 for i in items if i["expiry_status"] == "EXPIRED"),
        },
        "items": items,
    }


@router.post("/documents/{doc_id}/renew")
async def renew_organization_document(doc_id: int, request: Request, db: Session = Depends(get_db)):
    import os
    import uuid
    from app.models.organization import OrganizationDocument
    from app.engines.expiry_engine import classify_expiry
    _ensure_doc_tables(db)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can renew documents.")
    doc = db.query(OrganizationDocument).filter(OrganizationDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    form = await request.form()
    new_issue = str(form.get("issue_date") or "").strip()
    new_expiry = str(form.get("expiry_date") or "").strip()
    if new_issue:
        doc.issue_date = new_issue
    if new_expiry:
        doc.expiry_date = new_expiry

    file = form.get("file")
    if file and hasattr(file, "filename") and file.filename:
        ext = os.path.splitext(file.filename)[1].lower()
        if ext not in (".pdf", ".doc", ".docx", ".xls", ".xlsx", ".png", ".jpg", ".jpeg"):
            raise HTTPException(status_code=400, detail="Unsupported file type.")
        content = await file.read()
        if len(content) > 10 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="File size exceeds 10 MB limit.")
        upload_dir = os.path.join(os.getcwd(), "uploads", "org_documents")
        os.makedirs(upload_dir, exist_ok=True)
        stored_name = f"doc_{uuid.uuid4().hex[:12]}{ext}"
        stored_path = os.path.join(upload_dir, stored_name)
        with open(stored_path, "wb") as f:
            f.write(content)
        doc.file_name = file.filename
        doc.file_path = stored_path
        doc.mime_type = getattr(file, "content_type", None)
        doc.file_size_bytes = len(content)

    doc.version = (doc.version or 1) + 1
    doc.is_archived = False
    db.commit()
    db.refresh(doc)
    return {"id": doc.id, "version": doc.version, "expiry_date": doc.expiry_date, **classify_expiry(doc.expiry_date)}


@router.delete("/documents/{doc_id}")
def delete_organization_document(doc_id: int, request: Request, db: Session = Depends(get_db)):
    from app.models.organization import OrganizationDocument
    _ensure_doc_tables(db)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can delete documents.")
    doc = db.query(OrganizationDocument).filter(OrganizationDocument.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    doc.is_archived = True
    db.commit()
    return {"id": doc.id, "status": "deleted", "is_archived": doc.is_archived}


@router.get("/documents/history")
def get_document_history(request: Request, db: Session = Depends(get_db)):
    from app.models.organization import OrganizationAuditLog
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can view document audit history.")
    logs = (
        db.query(OrganizationAuditLog)
        .filter(OrganizationAuditLog.target_type == "DOCUMENT")
        .order_by(OrganizationAuditLog.created_at.desc())
        .limit(100)
        .all()
    )
    return [
        {
            "id": l.id,
            "action": l.action,
            "actor_email": l.actor_email,
            "target_id": l.target_id,
            "details": l.details_json,
            "created_at": l.created_at.isoformat() if l.created_at else None,
        }
        for l in logs
    ]


@router.get("/documents/access")
def list_document_access_grants(request: Request, db: Session = Depends(get_db)):
    from app.models.organization import DocumentAccessGrant
    DocumentAccessGrant.__table__.create(bind=db.get_bind(), checkfirst=True)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can manage document access.")
    grants = db.query(DocumentAccessGrant).order_by(DocumentAccessGrant.created_at.desc()).all()
    return [
        {
            "id": g.id,
            "document_id": g.document_id,
            "grantee_email": g.grantee_email,
            "grantee_role": g.grantee_role,
            "permission_level": g.permission_level,
            "granted_by": g.granted_by,
            "created_at": g.created_at.isoformat() if g.created_at else None,
        }
        for g in grants
    ]


@router.post("/documents/access", status_code=201)
def create_document_access_grant(payload: dict, request: Request, db: Session = Depends(get_db)):
    from app.models.organization import DocumentAccessGrant, OrganizationDocument
    DocumentAccessGrant.__table__.create(bind=db.get_bind(), checkfirst=True)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can grant document access.")
    doc_id = int(payload.get("document_id") or 0)
    grantee = str(payload.get("grantee_email") or "").strip().lower()
    perm = str(payload.get("permission_level") or "VIEW").strip().upper()
    if not doc_id or not grantee:
        raise HTTPException(status_code=400, detail="document_id and grantee_email are required.")
    if not db.query(OrganizationDocument).filter(OrganizationDocument.id == doc_id).first():
        raise HTTPException(status_code=404, detail="Document not found.")
    if db.query(DocumentAccessGrant).filter(DocumentAccessGrant.document_id == doc_id, DocumentAccessGrant.grantee_email == grantee).first():
        raise HTTPException(status_code=409, detail="Access grant already exists for this user and document.")
    grant = DocumentAccessGrant(
        document_id=doc_id,
        grantee_email=grantee,
        grantee_role=str(payload.get("grantee_role") or "").strip() or None,
        permission_level=perm,
        granted_by=actor.get("email", "director"),
    )
    db.add(grant)
    db.commit()
    db.refresh(grant)
    return {"id": grant.id, "document_id": grant.document_id, "grantee_email": grant.grantee_email, "permission_level": grant.permission_level}


@router.delete("/documents/access/{grant_id}")
def revoke_document_access_grant(grant_id: int, request: Request, db: Session = Depends(get_db)):
    from app.models.organization import DocumentAccessGrant
    DocumentAccessGrant.__table__.create(bind=db.get_bind(), checkfirst=True)
    actor = _actor(request)
    if actor.get("role") not in ("DIRECTOR", "SUPER_ADMIN"):
        raise HTTPException(status_code=403, detail="Only Director / Super Admin can revoke document access.")
    grant = db.query(DocumentAccessGrant).filter(DocumentAccessGrant.id == grant_id).first()
    if not grant:
        raise HTTPException(status_code=404, detail="Access grant not found.")
    db.delete(grant)
    db.commit()
    return {"status": "revoked", "id": grant_id}
