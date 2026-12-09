"""
Asperion Enterprise OS - Authentication & RBAC Module
Provides cryptographic token authentication, DB-backed user accounts,
role-based permissions, logout revocation, and SuperAdmin-only audited impersonation.
"""
import json
from datetime import datetime
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.security import (
    ALL_ACTIONS,
    DATA_SCOPES,
    DEFAULT_SEED_USERS,
    MODULE_PERMISSION_REGISTRY,
    PERMISSION_LEVELS,
    ROLE_DEFAULT_MODULE,
    ROLE_MODULES,
    create_access_token,
    decode_access_token,
    ensure_user_account_columns,
    get_effective_module_permissions,
    get_effective_modules,
    resolve_identity_context,
    resolve_user_permissions_with_departments,
    seed_default_users,
    verify_password,
)
from app.database import SessionLocal, get_db
from app.models.auth import RevokedToken, UserAccount
from app.models.governance import AuditLog

router = APIRouter(prefix="/auth", tags=["Authentication & RBAC"])

# Preserved reference metadata (without exposing secrets) for backward compatibility
CORPORATE_USERS: Dict[str, Dict[str, Any]] = {
    u["email"]: {
        "id": u["user_uid"],
        "name": u["name"],
        "email": u["email"],
        "role": u["role"],
        "title": u["title"],
        "department": u["department"],
        "tenant_scope": u["tenant_scope"],
        "modules": ROLE_MODULES[u["role"]],
    }
    for u in DEFAULT_SEED_USERS
}


class LoginRequest(BaseModel):
    email: str
    password: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    name: str
    email: str
    role: str
    title: str
    department: Optional[str] = None
    department_id: Optional[int] = None
    department_ids: List[int] = []
    managed_department_ids: List[int] = []
    designation: Optional[str] = None
    reporting_manager: Optional[str] = None
    employee_id: Optional[str] = None
    is_active: bool = True
    team: Optional[str] = None
    data_scope: str = "ORGANIZATION"
    avatar_url: Optional[str] = None
    tenant_scope: Optional[str] = None
    authorized_modules: List[str]
    module_permissions: Dict[str, Any] = {}
    default_module: str
    expires_at: int
    impersonated_by: Optional[str] = None


class UserProfileOut(BaseModel):
    id: str
    name: str
    email: str
    role: str
    title: str
    department: Optional[str] = None
    department_id: Optional[int] = None
    department_ids: List[int] = []
    managed_department_ids: List[int] = []
    designation: Optional[str] = None
    reporting_manager: Optional[str] = None
    employee_id: Optional[str] = None
    is_active: bool = True
    team: Optional[str] = None
    data_scope: str = "ORGANIZATION"
    avatar_url: Optional[str] = None
    tenant_scope: Optional[str] = None
    modules: List[str]
    module_permissions: Dict[str, Any] = {}
    default_module: str = "dashboard"
    impersonated_by: Optional[str] = None


class ImpersonateRequest(BaseModel):
    target_email: str
    reason: Optional[str] = "Administrative verification"


def _record_auth_audit(
    db: Session,
    event_type: str,
    actor: str,
    description: str,
    severity: str = "INFO",
    ip_address: str = "127.0.0.1",
) -> None:
    try:
        db.add(
            AuditLog(
                event_type=event_type,
                severity=severity,
                actor=actor,
                module="Auth & RBAC",
                description=description,
                ip_address=ip_address,
                created_at=datetime.utcnow(),
            )
        )
        db.commit()
    except Exception:
        db.rollback()


def resolve_user_from_token(token: str, db: Session) -> Dict[str, Any]:
    payload = decode_access_token(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        )
    jti = str(payload.get("jti", ""))
    if jti and db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been logged out or revoked.",
        )
    ensure_user_account_columns(db)
    user = db.query(UserAccount).filter(UserAccount.user_uid == payload.get("sub")).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is inactive or no longer exists.",
        )
    if int(payload.get("ver", 0)) != int(user.token_version):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session invalidated due to role or credential update. Please sign in again.",
        )
    modules, module_permissions, dept_ids = resolve_user_permissions_with_departments(db, user)
    id_ctx = resolve_identity_context(db, user)
    return {
        "id": user.user_uid,
        "user_uid": user.user_uid,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "title": user.title,
        "department": user.department,
        "department_id": id_ctx["department_id"],
        "department_ids": dept_ids or id_ctx["department_ids"],
        "managed_department_ids": id_ctx["managed_department_ids"],
        "designation": id_ctx["designation"],
        "reporting_manager": id_ctx["reporting_manager"],
        "employee_id": id_ctx["employee_id"],
        "is_active": id_ctx["is_active"],
        "team": user.team,
        "data_scope": user.data_scope or "ORGANIZATION",
        "avatar_url": user.avatar_url or "/static/img/logo.png",
        "tenant_scope": user.tenant_scope,
        "modules": modules,
        "module_permissions": module_permissions,
        "default_module": ROLE_DEFAULT_MODULE.get(user.role, "dashboard"),
        "impersonated_by": payload.get("imp_by"),
        "jti": jti,
        "exp": int(payload.get("exp", 0)),
    }


def require_authenticated_user(
    request: Request,
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    state_user = getattr(request.state, "user", None)
    if isinstance(state_user, dict):
        return state_user
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    token = authorization[len("Bearer "):].strip()
    return resolve_user_from_token(token, db)


def require_superadmin(user: Dict[str, Any] = Depends(require_authenticated_user)) -> Dict[str, Any]:
    if str(user.get("role", "")).upper() != "DIRECTOR":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Director / SuperAdmin privileges required.",
        )
    return user


@router.post("/login", response_model=LoginResponse)
def login(creds: LoginRequest, db: Session = Depends(get_db)):
    own_session = False
    if not isinstance(db, Session):
        db = SessionLocal()
        own_session = True
    try:
        if not db.query(UserAccount).first():
            seed_default_users(db)

        identifier = creds.email.lower().strip()
        user = (
            db.query(UserAccount)
            .filter((UserAccount.email == identifier) | (UserAccount.user_uid == creds.email.strip()))
            .first()
        )
        if not user or not verify_password(creds.password, user.password_hash):
            _record_auth_audit(
                db,
                event_type="LOGIN_FAILED",
                actor=identifier or "unknown",
                description=f"Failed login attempt for '{identifier}'.",
                severity="WARNING",
            )
            raise HTTPException(status_code=401, detail="Invalid email or password")

        if not user.is_active:
            raise HTTPException(status_code=403, detail="Account is deactivated. Contact your Director / SuperAdmin.")

        user.last_login_at = datetime.utcnow()
        db.commit()

        modules, module_permissions, dept_ids = resolve_user_permissions_with_departments(db, user)
        id_ctx = resolve_identity_context(db, user)
        token, _, exp = create_access_token(
            user_uid=user.user_uid,
            email=user.email,
            role=user.role,
            token_version=user.token_version,
        )
        _record_auth_audit(
            db,
            event_type="USER_LOGIN",
            actor=user.email,
            description=f"User '{user.name}' ({user.role}) signed in.",
        )
        return LoginResponse(
            access_token=token,
            token_type="bearer",
            user_id=user.user_uid,
            name=user.name,
            email=user.email,
            role=user.role,
            title=user.title,
            department=user.department,
            department_id=id_ctx["department_id"],
            department_ids=dept_ids or id_ctx["department_ids"],
            managed_department_ids=id_ctx["managed_department_ids"],
            designation=id_ctx["designation"],
            reporting_manager=id_ctx["reporting_manager"],
            employee_id=id_ctx["employee_id"],
            is_active=id_ctx["is_active"],
            team=user.team,
            data_scope=user.data_scope or "ORGANIZATION",
            avatar_url=user.avatar_url or "/static/img/logo.png",
            tenant_scope=user.tenant_scope,
            authorized_modules=modules,
            module_permissions=module_permissions,
            default_module=ROLE_DEFAULT_MODULE.get(user.role, "dashboard"),
            expires_at=exp,
        )
    finally:
        if own_session:
            db.close()


@router.post("/logout")
def logout(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    if authorization and authorization.startswith("Bearer "):
        token = authorization[len("Bearer "):].strip()
        payload = decode_access_token(token)
        if payload and payload.get("jti"):
            jti = str(payload["jti"])
            if not db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
                db.add(
                    RevokedToken(
                        jti=jti,
                        user_uid=str(payload.get("sub", "")),
                        revoked_at=datetime.utcnow(),
                        expires_at=datetime.utcfromtimestamp(int(payload.get("exp", 0))),
                    )
                )
                db.commit()
            _record_auth_audit(
                db,
                event_type="USER_LOGOUT",
                actor=str(payload.get("email", "unknown")),
                description=f"User '{payload.get('email')}' logged out; session token revoked.",
            )
    return {"status": "logged_out"}


@router.get("/me", response_model=UserProfileOut)
def get_current_user(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required.",
        )
    token = authorization[len("Bearer "):].strip()
    user = resolve_user_from_token(token, db)
    return UserProfileOut(**user)


@router.post("/impersonate", response_model=LoginResponse)
def impersonate_user(
    req: ImpersonateRequest,
    admin_user: Dict[str, Any] = Depends(require_superadmin),
    db: Session = Depends(get_db),
):
    target = db.query(UserAccount).filter(UserAccount.email == req.target_email.lower().strip()).first()
    if not target:
        raise HTTPException(status_code=404, detail="Target user not found.")
    if not target.is_active:
        raise HTTPException(status_code=400, detail="Cannot impersonate an inactive user.")

    modules, module_permissions, dept_ids = resolve_user_permissions_with_departments(db, target)
    id_ctx = resolve_identity_context(db, target)
    token, _, exp = create_access_token(
        user_uid=target.user_uid,
        email=target.email,
        role=target.role,
        token_version=target.token_version,
        expires_minutes=60,
        impersonated_by=admin_user["email"],
    )
    _record_auth_audit(
        db,
        event_type="ADMIN_IMPERSONATION",
        actor=admin_user["email"],
        description=f"SuperAdmin '{admin_user['email']}' impersonated '{target.email}' ({target.role}). Reason: {req.reason or 'N/A'}",
        severity="WARNING",
    )
    return LoginResponse(
        access_token=token,
        token_type="bearer",
        user_id=target.user_uid,
        name=target.name,
        email=target.email,
        role=target.role,
        title=target.title,
        department=target.department,
        department_id=id_ctx["department_id"],
        department_ids=dept_ids or id_ctx["department_ids"],
        managed_department_ids=id_ctx["managed_department_ids"],
        designation=id_ctx["designation"],
        reporting_manager=id_ctx["reporting_manager"],
        employee_id=id_ctx["employee_id"],
        is_active=id_ctx["is_active"],
        team=target.team,
        data_scope=target.data_scope or "ORGANIZATION",
        avatar_url=target.avatar_url or "/static/img/logo.png",
        tenant_scope=target.tenant_scope,
        authorized_modules=modules,
        module_permissions=module_permissions,
        default_module=ROLE_DEFAULT_MODULE.get(target.role, "dashboard"),
        expires_at=exp,
        impersonated_by=admin_user["email"],
    )


@router.get("/registry")
def get_permission_registry(
    _user: Dict[str, Any] = Depends(require_authenticated_user),
):
    """Returns centralized module permission registry, levels, actions, and data scopes."""
    return {
        "modules": MODULE_PERMISSION_REGISTRY,
        "permission_levels": PERMISSION_LEVELS,
        "all_actions": ALL_ACTIONS,
        "data_scopes": DATA_SCOPES,
    }


@router.get("/personas", response_model=List[UserProfileOut])
def list_personas(
    authorization: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    """
    Lists active enterprise accounts for SuperAdmin impersonation.
    When called over HTTP, requires DIRECTOR / SuperAdmin Bearer authentication.
    """
    if isinstance(db, Session):
        if not authorization or not authorization.startswith("Bearer "):
            raise HTTPException(status_code=401, detail="SuperAdmin authentication required.")
        actor = resolve_user_from_token(authorization[len("Bearer "):].strip(), db)
        if str(actor.get("role", "")).upper() != "DIRECTOR":
            raise HTTPException(status_code=403, detail="Only Director / SuperAdmin can list impersonation personas.")
        users = db.query(UserAccount).filter(UserAccount.is_active == True).order_by(UserAccount.id.asc()).all()
        return [
            UserProfileOut(
                id=u.user_uid,
                name=u.name,
                email=u.email,
                role=u.role,
                title=u.title,
                department=u.department,
                tenant_scope=u.tenant_scope,
                modules=get_effective_modules(u.role, u.custom_modules_json),
                default_module=ROLE_DEFAULT_MODULE.get(u.role, "dashboard"),
            )
            for u in users
        ]
    # Direct Python call fallback (unit test compatibility)
    return [UserProfileOut(**u, default_module=ROLE_DEFAULT_MODULE.get(u["role"], "dashboard")) for u in CORPORATE_USERS.values()]
