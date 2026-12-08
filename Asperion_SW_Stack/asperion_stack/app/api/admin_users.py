"""
Asperion Enterprise OS - SuperAdmin User, Role & Granular Permission Management API
Strictly restricted to DIRECTOR / SuperAdmin role.
"""
import json
import secrets
from datetime import datetime
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.api.auth import require_superadmin
from app.core.security import (
    ALL_ACTIONS,
    DATA_SCOPES,
    LEVEL_DEFAULT_ACTIONS,
    MODULE_PERMISSION_REGISTRY,
    PERMISSION_LEVELS,
    ROLE_MODULES,
    ensure_user_account_columns,
    get_effective_module_permissions,
    get_effective_modules,
    hash_password,
)
from app.database import get_db
from app.models.auth import UserAccount
from app.models.governance import AuditLog

router = APIRouter(prefix="/admin/users", tags=["SuperAdmin User Management"])


class AdminUserCreate(BaseModel):
    email: str
    name: str
    password: str
    role: str
    title: str = "Enterprise User"
    department: Optional[str] = None
    team: Optional[str] = None
    data_scope: str = "ORGANIZATION"
    avatar_url: Optional[str] = "/static/img/logo.png"
    tenant_scope: Optional[str] = None
    custom_modules: Optional[List[str]] = None
    module_permissions: Optional[Dict[str, Any]] = None


class AdminUserUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    title: Optional[str] = None
    department: Optional[str] = None
    team: Optional[str] = None
    data_scope: Optional[str] = None
    avatar_url: Optional[str] = None
    tenant_scope: Optional[str] = None
    is_active: Optional[bool] = None
    custom_modules: Optional[List[str]] = None
    module_permissions: Optional[Dict[str, Any]] = None


class AdminResetPassword(BaseModel):
    new_password: str


def _serialize_user(u: UserAccount) -> Dict[str, Any]:
    return {
        "user_uid": u.user_uid,
        "email": u.email,
        "name": u.name,
        "role": u.role,
        "title": u.title,
        "department": u.department,
        "team": u.team,
        "data_scope": u.data_scope or "ORGANIZATION",
        "avatar_url": u.avatar_url or "/static/img/logo.png",
        "tenant_scope": u.tenant_scope,
        "is_active": u.is_active,
        "modules": get_effective_modules(u.role, u.custom_modules_json, u.module_permissions_json),
        "module_permissions": get_effective_module_permissions(
            u.role, u.custom_modules_json, u.module_permissions_json, u.data_scope
        ),
        "has_custom_modules": bool(u.custom_modules_json or u.module_permissions_json),
        "last_login_at": u.last_login_at.isoformat() if u.last_login_at else None,
        "created_at": u.created_at.isoformat() if u.created_at else None,
    }


def _log_admin_action(db: Session, actor_email: str, event_type: str, description: str, severity: str = "INFO") -> None:
    db.add(
        AuditLog(
            event_type=event_type,
            severity=severity,
            actor=actor_email,
            module="User Management",
            description=description,
            ip_address="127.0.0.1",
            created_at=datetime.utcnow(),
        )
    )


@router.get("")
def list_users(
    _admin: Dict[str, Any] = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    ensure_user_account_columns(db)
    users = db.query(UserAccount).order_by(UserAccount.id.asc()).all()
    return {
        "users": [_serialize_user(u) for u in users],
        "available_roles": sorted(ROLE_MODULES.keys()),
        "role_defaults": ROLE_MODULES,
        "registry": MODULE_PERMISSION_REGISTRY,
        "permission_levels": PERMISSION_LEVELS,
        "level_default_actions": LEVEL_DEFAULT_ACTIONS,
        "all_actions": ALL_ACTIONS,
        "data_scopes": DATA_SCOPES,
    }


@router.post("")
def create_user(
    body: AdminUserCreate,
    admin: Dict[str, Any] = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    ensure_user_account_columns(db)
    email = body.email.lower().strip()
    role = body.role.upper().strip()
    if role not in ROLE_MODULES:
        raise HTTPException(status_code=400, detail=f"Invalid role '{role}'.")
    if len(body.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters.")
    if db.query(UserAccount).filter(UserAccount.email == email).first():
        raise HTTPException(status_code=400, detail=f"User '{email}' already exists.")

    data_scope = (body.data_scope or "ORGANIZATION").upper()
    if data_scope not in DATA_SCOPES:
        raise HTTPException(status_code=400, detail=f"Invalid data_scope '{data_scope}'.")

    uid = f"USR-{role[:3]}-{secrets.token_hex(3).upper()}"
    user = UserAccount(
        user_uid=uid,
        email=email,
        name=body.name.strip(),
        password_hash=hash_password(body.password),
        role=role,
        title=body.title.strip() or role,
        department=body.department,
        team=body.team,
        data_scope=data_scope,
        avatar_url=body.avatar_url or "/static/img/logo.png",
        tenant_scope=body.tenant_scope,
        custom_modules_json=json.dumps(body.custom_modules) if body.custom_modules else None,
        module_permissions_json=json.dumps(body.module_permissions) if body.module_permissions else None,
        is_active=True,
        token_version=1,
        created_at=datetime.utcnow(),
        updated_at=datetime.utcnow(),
    )
    db.add(user)
    _log_admin_action(
        db,
        admin["email"],
        "ADMIN_CREATE_USER",
        f"Created user '{email}' ({uid}) with role '{role}' and data_scope '{data_scope}'.",
    )
    db.commit()
    db.refresh(user)
    return _serialize_user(user)


@router.patch("/{user_uid}")
def update_user(
    user_uid: str,
    body: AdminUserUpdate,
    admin: Dict[str, Any] = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    ensure_user_account_columns(db)
    user = db.query(UserAccount).filter(UserAccount.user_uid == user_uid).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    changes: List[str] = []
    bump_token = False

    if body.name is not None and body.name.strip():
        user.name = body.name.strip()
        changes.append("name")
    if body.title is not None and body.title.strip():
        user.title = body.title.strip()
        changes.append("title")
    if body.department is not None:
        user.department = body.department
        changes.append(f"department={body.department}")
    if body.team is not None:
        user.team = body.team
        changes.append(f"team={body.team}")
    if body.avatar_url is not None:
        user.avatar_url = body.avatar_url
        changes.append("avatar_url")
    if body.data_scope is not None:
        ds = body.data_scope.upper().strip()
        if ds not in DATA_SCOPES:
            raise HTTPException(status_code=400, detail=f"Invalid data_scope '{ds}'.")
        if ds != user.data_scope:
            changes.append(f"data_scope:{user.data_scope}->{ds}")
            user.data_scope = ds
            bump_token = True
    if body.tenant_scope is not None:
        user.tenant_scope = body.tenant_scope
        changes.append(f"tenant_scope={body.tenant_scope}")
        bump_token = True
    if body.role is not None:
        new_role = body.role.upper().strip()
        if new_role not in ROLE_MODULES:
            raise HTTPException(status_code=400, detail=f"Invalid role '{new_role}'.")
        if user.user_uid == "USR-DIR-001" and new_role != "DIRECTOR":
            raise HTTPException(status_code=400, detail="Protected Super Admin account (USR-DIR-001) cannot be downgraded.")
        if new_role != user.role:
            changes.append(f"role:{user.role}->{new_role}")
            user.role = new_role
            bump_token = True
    if body.custom_modules is not None:
        user.custom_modules_json = json.dumps(body.custom_modules) if len(body.custom_modules) > 0 else None
        changes.append("custom_modules")
        bump_token = True
    if body.module_permissions is not None:
        user.module_permissions_json = json.dumps(body.module_permissions) if len(body.module_permissions) > 0 else None
        changes.append("module_permissions_matrix")
        bump_token = True
    if body.is_active is not None and body.is_active != user.is_active:
        if user.email == admin["email"] and not body.is_active:
            raise HTTPException(status_code=400, detail="Cannot deactivate your own active SuperAdmin account.")
        user.is_active = body.is_active
        changes.append(f"is_active={body.is_active}")
        bump_token = True

    if bump_token:
        user.token_version += 1
    user.updated_at = datetime.utcnow()

    _log_admin_action(
        db,
        admin["email"],
        "ADMIN_UPDATE_USER",
        f"Updated user '{user.email}' ({user.user_uid}): {', '.join(changes) or 'no-op'}.",
        severity="WARNING" if bump_token else "INFO",
    )
    db.commit()
    db.refresh(user)
    return _serialize_user(user)


@router.post("/{user_uid}/reset-permissions")
def reset_user_permissions(
    user_uid: str,
    admin: Dict[str, Any] = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    user = db.query(UserAccount).filter(UserAccount.user_uid == user_uid).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    user.custom_modules_json = None
    user.module_permissions_json = None
    user.token_version += 1
    user.updated_at = datetime.utcnow()
    _log_admin_action(
        db,
        admin["email"],
        "ADMIN_RESET_PERMISSIONS",
        f"Reset custom module permissions for '{user.email}' ({user.user_uid}) to '{user.role}' defaults.",
        severity="WARNING",
    )
    db.commit()
    db.refresh(user)
    return _serialize_user(user)


@router.post("/{user_uid}/reset-password")
def reset_user_password(
    user_uid: str,
    body: AdminResetPassword,
    admin: Dict[str, Any] = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    if len(body.new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters.")
    user = db.query(UserAccount).filter(UserAccount.user_uid == user_uid).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    user.password_hash = hash_password(body.new_password)
    user.token_version += 1  # Invalidate existing sessions
    user.updated_at = datetime.utcnow()
    _log_admin_action(
        db,
        admin["email"],
        "ADMIN_RESET_PASSWORD",
        f"Password reset for '{user.email}' ({user.user_uid}); active sessions invalidated.",
        severity="WARNING",
    )
    db.commit()
    return {"status": "password_reset", "user_uid": user.user_uid, "email": user.email}


@router.get("/audit-logs")
def list_user_activity_audit(
    limit: int = Query(50, ge=1, le=200),
    _admin: Dict[str, Any] = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    logs = (
        db.query(AuditLog)
        .filter(AuditLog.module.in_(["Auth & RBAC", "User Management"]))
        .order_by(AuditLog.id.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": l.id,
            "created_at": l.created_at.isoformat() if l.created_at else None,
            "module": l.module,
            "severity": l.severity,
            "event_type": l.event_type,
            "description": l.description,
            "actor": l.actor,
        }
        for l in logs
    ]
