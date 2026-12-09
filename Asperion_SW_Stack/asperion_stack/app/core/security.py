"""
Asperion Enterprise OS - Cryptographic Password Hashing, Signed Session Tokens & RBAC Matrix
"""
import base64
import hashlib
import hmac
import json
import secrets
import time
from datetime import datetime
from typing import Any, Dict, List, Optional

from sqlalchemy import text
from app.config import settings
from app.core.permissions import (
    ALL_ACTIONS,
    DATA_SCOPES,
    LEVEL_DEFAULT_ACTIONS,
    MODULE_PERMISSION_REGISTRY,
    PERMISSION_LEVELS,
    get_default_role_module_permissions,
)

# Canonical Role -> Authorized Modules Matrix (derived from centralized registry)
ROLE_MODULES: Dict[str, List[str]] = {
    "DIRECTOR": ["all"],
    "FINANCE_HEAD": sorted(get_default_role_module_permissions("FINANCE_HEAD").keys()),
    "HR_HEAD": sorted(get_default_role_module_permissions("HR_HEAD").keys()),
    "DELIVERY_HEAD": sorted(get_default_role_module_permissions("DELIVERY_HEAD").keys()),
    "SOC_LEAD": sorted(get_default_role_module_permissions("SOC_LEAD").keys()),
    "EMPLOYEE": sorted(get_default_role_module_permissions("EMPLOYEE").keys()),
    "CLIENT": sorted(get_default_role_module_permissions("CLIENT").keys()),
    "VENDOR": sorted(get_default_role_module_permissions("VENDOR").keys()),
}

ROLE_DEFAULT_MODULE: Dict[str, str] = {
    "DIRECTOR": "dashboard",
    "FINANCE_HEAD": "finance-workbench",
    "HR_HEAD": "hrms",
    "DELIVERY_HEAD": "pmo",
    "SOC_LEAD": "secops",
    "EMPLOYEE": "portal-employee",
    "CLIENT": "portal-client",
    "VENDOR": "portal-vendor",
}

# Backend API prefix -> required module key (any matching module or "all" grants access)
API_PREFIX_MODULE_MAP: List[tuple[str, List[str]]] = [
    ("/api/v1/admin/", ["admin-users"]),
    ("/api/v1/dashboard/", ["dashboard"]),
    ("/api/v1/governance/audit-logs", ["governance", "secops", "admin-users"]),
    ("/api/v1/governance/", ["governance"]),
    ("/api/v1/crm-enterprise/", ["crm"]),
    ("/api/v1/crm-legal/", ["crm"]),
    ("/api/v1/finance-workbench/", ["finance-workbench", "finance"]),
    ("/api/v1/finance/", ["finance"]),
    ("/api/v1/hrms/", ["hrms"]),
    ("/api/v1/attendance/", ["hrms", "portal-employee"]),
    ("/api/v1/pmo/", ["pmo"]),
    ("/api/v1/sdlc/", ["sdlc"]),
    ("/api/v1/procurement/", ["procurement"]),
    ("/api/v1/guardrails/", ["guardrails"]),
    ("/api/v1/iso/", ["iso-standards"]),
    ("/api/v1/iso-standards/", ["iso-standards"]),
    ("/api/v1/ai-cloud/", ["ai-cloud"]),
    ("/api/v1/agentic-ai/", ["agentic-ai"]),
    ("/api/v1/operations/", ["operations"]),
    ("/api/v1/crypto/", ["crypto-tools"]),
    ("/api/v1/infrastructure/", ["infrastructure"]),
    ("/api/v1/secops/", ["secops"]),
    ("/api/v1/cybersecurity/", ["secops"]),
    ("/api/v1/vault/", ["vault"]),
    ("/api/v1/strategy/", ["strategy"]),
    ("/api/v1/analytics/", ["analytics", "dashboard"]),
    ("/api/v1/internal-support/notifications", ["dashboard", "internal-support", "portal-employee", "hrms", "pmo", "finance", "secops"]),
    ("/api/v1/internal-support/alerts", ["dashboard", "internal-support", "portal-employee", "hrms", "pmo", "finance", "secops"]),
    ("/api/v1/internal-support/", ["internal-support", "portal-employee"]),
    ("/api/v1/tickets/", ["internal-support", "portal-employee"]),
    ("/api/v1/itsm/", ["itsm"]),
    ("/api/v1/communications/", ["teams"]),
    ("/api/v1/sharepoint/", ["sharepoint"]),
    ("/api/v1/training/", ["training", "portal-employee"]),
    ("/api/v1/portals/employee/", ["portal-employee"]),
    ("/api/v1/portals/client/", ["portal-client"]),
    ("/api/v1/portals/vendor/", ["portal-vendor"]),
    ("/api/v1/developer-platform/secrets", ["admin-users"]),
    ("/api/v1/developer-platform/tax-", ["finance", "admin-users"]),
    ("/api/v1/developer-platform/", ["infrastructure", "sdlc", "admin-users"]),
    ("/api/v1/system/health-status", ["secops", "itsm", "admin-users"]),
    ("/api/v1/system/", ["admin-users"]),
    ("/api/v1/organization/", ["organization", "admin-users"]),
    ("/api/v1/organization", ["organization", "admin-users"]),
    ("/api/v1/employees/me", ["portal-employee", "hrms", "organization", "dashboard", "finance", "pmo", "secops"]),
    ("/api/v1/employees/", ["hrms", "organization", "portal-employee", "finance", "pmo", "secops"]),
    ("/api/v1/employees", ["hrms", "organization", "portal-employee", "finance", "pmo", "secops"]),
]

DEFAULT_SEED_USERS: List[Dict[str, Any]] = [
    {
        "user_uid": "USR-DIR-001",
        "email": "director@asperion.in",
        "name": settings.FOUNDER_DIRECTOR,
        "role": "DIRECTOR",
        "title": "Sole Director & Founder",
        "department": "Executive Board",
        "tenant_scope": "ALL",
    },
    {
        "user_uid": "USR-FIN-002",
        "email": "finance@asperion.in",
        "name": "Finance Head",
        "role": "FINANCE_HEAD",
        "title": "Head of Finance & Treasury",
        "department": "Finance & Accounts",
        "tenant_scope": "INTERNAL",
    },
    {
        "user_uid": "USR-HR-003",
        "email": "hr@asperion.in",
        "name": "People Operations Lead",
        "role": "HR_HEAD",
        "title": "Head of People & HR Operations",
        "department": "People & HR",
        "tenant_scope": "INTERNAL",
    },
    {
        "user_uid": "USR-DEL-004",
        "email": "delivery@asperion.in",
        "name": "PMO Delivery Lead",
        "role": "DELIVERY_HEAD",
        "title": "Delivery & PMO Lead",
        "department": "PMO & Engineering Delivery",
        "tenant_scope": "INTERNAL",
    },
    {
        "user_uid": "USR-SOC-005",
        "email": "soc@asperion.in",
        "name": "CISO / SOC Lead",
        "role": "SOC_LEAD",
        "title": "Lead Cyber Security & Incident Commander",
        "department": "Cybersecurity & SOC",
        "tenant_scope": "INTERNAL",
    },
    {
        "user_uid": "USR-EMP-001",
        "email": "employee@asperion.in",
        "name": "Arjun Sharma",
        "role": "EMPLOYEE",
        "title": "Lead Full-Stack Engineer (ADT-EMP-001)",
        "department": "Engineering",
        "tenant_scope": "ADT-EMP-001",
    },
    {
        "user_uid": "USR-CLT-001",
        "email": "client@zenith.com",
        "name": "Vikram Seth (Zenith Global)",
        "role": "CLIENT",
        "title": "VP Engineering (Enterprise Client)",
        "department": "External Client",
        "tenant_scope": "Zenith Global",
    },
    {
        "user_uid": "USR-VND-001",
        "email": "vendor@nexuscables.in",
        "name": "Nexus Micro Systems",
        "role": "VENDOR",
        "title": "Authorized Hardware Supplier",
        "department": "External Vendor",
        "tenant_scope": "VEN-002",
    },
]


def hash_password(password: str, salt: Optional[str] = None) -> str:
    salt_val = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_val.encode("utf-8"), 120_000)
    return f"pbkdf2_sha256$120000${salt_val}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash or "$" not in stored_hash:
        return False
    try:
        scheme, iter_str, salt_val, hex_digest = stored_hash.split("$", 3)
        if scheme != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt_val.encode("utf-8"),
            int(iter_str),
        )
        return hmac.compare_digest(dk.hex(), hex_digest)
    except Exception:
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    pad = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + pad)


def create_access_token(
    user_uid: str,
    email: str,
    role: str,
    token_version: int = 1,
    expires_minutes: Optional[int] = None,
    impersonated_by: Optional[str] = None,
) -> tuple[str, str, int]:
    now = int(time.time())
    exp = now + int((expires_minutes or settings.ACCESS_TOKEN_EXPIRE_MINUTES) * 60)
    jti = secrets.token_hex(12)
    payload: Dict[str, Any] = {
        "sub": user_uid,
        "email": email,
        "role": role,
        "ver": token_version,
        "jti": jti,
        "iat": now,
        "exp": exp,
    }
    if impersonated_by:
        payload["imp_by"] = impersonated_by
    payload_b64 = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = hmac.new(settings.SECRET_KEY.encode("utf-8"), payload_b64.encode("ascii"), hashlib.sha256).digest()
    token = f"asp_sec_{payload_b64}.{_b64url_encode(sig)}"
    return token, jti, exp


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    if not token or not token.startswith("asp_sec_") or "." not in token:
        return None
    try:
        raw = token[len("asp_sec_"):]
        payload_b64, sig_b64 = raw.split(".", 1)
        expected_sig = hmac.new(
            settings.SECRET_KEY.encode("utf-8"),
            payload_b64.encode("ascii"),
            hashlib.sha256,
        ).digest()
        provided_sig = _b64url_decode(sig_b64)
        if not hmac.compare_digest(expected_sig, provided_sig):
            return None
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def get_effective_module_permissions(
    role: str,
    custom_modules_json: Optional[str] = None,
    module_permissions_json: Optional[str] = None,
    default_data_scope: Optional[str] = None,
    dept_permissions: Optional[Dict[str, Dict[str, Any]]] = None,
) -> Dict[str, Dict[str, Any]]:
    is_super_admin = role.upper().strip() == "DIRECTOR"
    perms = get_default_role_module_permissions(role)
    explicitly_denied: set = set()

    if dept_permissions and not is_super_admin:
        for mid, cfg in dept_permissions.items():
            if not isinstance(cfg, dict):
                continue
            lvl = str(cfg.get("level", "NO_ACCESS")).upper()
            is_deny = bool(cfg.get("is_explicit_deny", False)) or lvl == "NO_ACCESS"
            if is_deny:
                explicitly_denied.add(mid)
                perms.pop(mid, None)
                continue
            if lvl not in PERMISSION_LEVELS or lvl == "SUPER_ADMIN":
                lvl = "MANAGE" if lvl == "SUPER_ADMIN" else "VIEW"
            raw_actions = cfg.get("actions")
            actions = (
                [str(a) for a in raw_actions if str(a) in ALL_ACTIONS]
                if isinstance(raw_actions, list)
                else list(LEVEL_DEFAULT_ACTIONS[lvl])
            )
            scope = str(cfg.get("scope") or default_data_scope or "DEPARTMENT").upper()
            if scope not in DATA_SCOPES:
                scope = "DEPARTMENT"
            perms[mid] = {"level": lvl, "actions": actions, "scope": scope}

    if custom_modules_json and not module_permissions_json:
        try:
            parsed = json.loads(custom_modules_json)
            if isinstance(parsed, list) and parsed:
                perms = {}
                for mid in parsed:
                    mid_s = str(mid)
                    if mid_s == "all" and is_super_admin:
                        return get_default_role_module_permissions("DIRECTOR")
                    if mid_s in explicitly_denied and not is_super_admin:
                        continue
                    perms[mid_s] = {
                        "level": "EDIT",
                        "actions": list(LEVEL_DEFAULT_ACTIONS["EDIT"]),
                        "scope": default_data_scope or "ORGANIZATION",
                    }
        except Exception:
            pass

    if module_permissions_json:
        try:
            overrides = json.loads(module_permissions_json)
            if isinstance(overrides, dict):
                for mid, cfg in overrides.items():
                    if not isinstance(cfg, dict):
                        continue
                    if mid in explicitly_denied and not is_super_admin:
                        continue
                    if not is_super_admin and dept_permissions and mid not in dept_permissions:
                        # Individual overrides cannot grant modules outside configured department permissions
                        continue
                    lvl = str(cfg.get("level", "NO_ACCESS")).upper()
                    if lvl not in PERMISSION_LEVELS:
                        lvl = "NO_ACCESS"
                    if not is_super_admin and lvl == "SUPER_ADMIN":
                        lvl = "MANAGE"
                    if lvl == "NO_ACCESS" or cfg.get("is_explicit_deny"):
                        perms.pop(mid, None)
                    else:
                        capped = False
                        if not is_super_admin and dept_permissions and mid in dept_permissions:
                            dept_lvl = str(dept_permissions[mid].get("level", "NO_ACCESS")).upper()
                            if dept_lvl in PERMISSION_LEVELS and PERMISSION_LEVELS.index(lvl) > PERMISSION_LEVELS.index(dept_lvl):
                                lvl = dept_lvl
                                capped = True
                        raw_actions = cfg.get("actions")
                        actions = (
                            [str(a) for a in raw_actions if str(a) in ALL_ACTIONS]
                            if isinstance(raw_actions, list) and not capped
                            else list(LEVEL_DEFAULT_ACTIONS[lvl])
                        )
                        scope = str(cfg.get("scope") or default_data_scope or "ORGANIZATION").upper()
                        if scope not in DATA_SCOPES:
                            scope = "ORGANIZATION"
                        perms[mid] = {"level": lvl, "actions": actions, "scope": scope}
        except Exception:
            pass
    return perms


def resolve_user_permissions_with_departments(db_session, user) -> tuple:
    """Resolve (modules, module_permissions, department_ids) with department inheritance."""
    dept_perms: Dict[str, Dict[str, Any]] = {}
    dept_ids: List[int] = []
    role_upper = str(getattr(user, "role", "")).upper().strip()
    if role_upper not in ("CLIENT", "VENDOR"):
        try:
            from app.models.hrms import Department
            from app.models.organization import DepartmentMember, DepartmentPermission

            memberships = (
                db_session.query(DepartmentMember)
                .filter(DepartmentMember.user_uid == user.user_uid)
                .all()
            )
            dept_ids = [m.department_id for m in memberships]
            if not dept_ids and getattr(user, "department", None):
                d = (
                    db_session.query(Department)
                    .filter(Department.name == user.department, Department.is_active == True)
                    .first()
                )
                if d:
                    dept_ids = [d.id]
            if dept_ids:
                active_depts = {
                    d.id
                    for d in db_session.query(Department)
                    .filter(Department.id.in_(dept_ids), Department.is_active == True)
                    .all()
                }
                dept_ids = [did for did in dept_ids if did in active_depts]
                if dept_ids:
                    rows = (
                        db_session.query(DepartmentPermission)
                        .filter(DepartmentPermission.department_id.in_(dept_ids))
                        .all()
                    )
                    for row in rows:
                        if (
                            row.module_id == "organization"
                            and role_upper == "EMPLOYEE"
                            and all(getattr(m, "department_role", "MEMBER") == "MEMBER" for m in memberships)
                        ):
                            continue
                        try:
                            actions = json.loads(row.actions_json or "[]")
                        except Exception:
                            actions = None
                        is_deny = bool(row.is_explicit_deny) or str(row.permission_level).upper() == "NO_ACCESS"
                        prev = dept_perms.get(row.module_id)
                        if prev and prev.get("is_explicit_deny"):
                            continue
                        if not is_deny and prev:
                            prev_rank = PERMISSION_LEVELS.index(prev["level"]) if prev.get("level") in PERMISSION_LEVELS else 0
                            cur_lvl = str(row.permission_level).upper()
                            cur_rank = PERMISSION_LEVELS.index(cur_lvl) if cur_lvl in PERMISSION_LEVELS else 0
                            if cur_rank < prev_rank:
                                continue
                        dept_perms[row.module_id] = {
                            "level": row.permission_level,
                            "actions": actions,
                            "scope": row.data_scope,
                            "is_explicit_deny": is_deny,
                        }
        except Exception:
            pass

    perms = get_effective_module_permissions(
        user.role,
        user.custom_modules_json,
        user.module_permissions_json,
        getattr(user, "data_scope", None),
        dept_permissions=dept_perms or None,
    )
    modules = [mid for mid, cfg in perms.items() if cfg.get("level") != "NO_ACCESS"]
    if user.role.upper().strip() == "DIRECTOR" and "all" not in modules:
        modules = ["all"] + modules
    return modules, perms, dept_ids


def get_effective_modules(
    role: str,
    custom_modules_json: Optional[str] = None,
    module_permissions_json: Optional[str] = None,
) -> List[str]:
    if module_permissions_json:
        perms = get_effective_module_permissions(role, custom_modules_json, module_permissions_json)
        return [mid for mid, cfg in perms.items() if cfg.get("level") != "NO_ACCESS"]
    if custom_modules_json:
        try:
            parsed = json.loads(custom_modules_json)
            if isinstance(parsed, list) and parsed:
                return [str(m) for m in parsed]
        except Exception:
            pass
    return list(ROLE_MODULES.get(role.upper(), []))


def is_module_allowed(modules: List[str], required_any: List[str]) -> bool:
    if "all" in modules:
        return True
    return any(req in modules for req in required_any)


def resolve_identity_context(db_session, user) -> Dict[str, Any]:
    """Resolve enriched central identity metadata for an authenticated UserAccount."""
    from app.models.hrms import Department, Employee
    from app.models.organization import DepartmentMember

    dept_id: Optional[int] = None
    dept_ids: List[int] = []
    managed_dept_ids: List[int] = []
    designation: Optional[str] = getattr(user, "title", None)
    reporting_manager: Optional[str] = None
    employee_id: str = user.user_uid

    role_upper = str(getattr(user, "role", "")).upper().strip()
    if role_upper not in ("CLIENT", "VENDOR"):
        try:
            memberships = (
                db_session.query(DepartmentMember)
                .filter(DepartmentMember.user_uid == user.user_uid)
                .all()
            )
            dept_ids = [m.department_id for m in memberships]
            managed_dept_ids = [
                m.department_id for m in memberships if m.department_role in ("HEAD", "ADMIN", "MANAGER")
            ]
            if getattr(user, "department", None):
                primary_dept = (
                    db_session.query(Department)
                    .filter(Department.name == user.department, Department.is_active == True)
                    .first()
                )
                if primary_dept:
                    dept_id = primary_dept.id
                    if primary_dept.id not in dept_ids:
                        dept_ids.append(primary_dept.id)
                    if primary_dept.head_name and primary_dept.head_name != user.name:
                        reporting_manager = primary_dept.head_name
            if dept_id is None and dept_ids:
                dept_id = dept_ids[0]

            emp = db_session.query(Employee).filter(Employee.official_email == user.email).first()
            if not emp:
                scope = (getattr(user, "tenant_scope", None) or "").strip()
                if scope and scope.upper() not in ("ALL", "INTERNAL"):
                    emp = db_session.query(Employee).filter(Employee.emp_code == scope).first()
            if emp:
                employee_id = emp.emp_code or employee_id
                if emp.designation:
                    designation = emp.designation
                if emp.reporting_manager:
                    reporting_manager = emp.reporting_manager
        except Exception:
            pass

    return {
        "department_id": dept_id,
        "department_ids": dept_ids,
        "managed_department_ids": managed_dept_ids,
        "designation": designation,
        "reporting_manager": reporting_manager,
        "employee_id": employee_id,
        "is_active": bool(getattr(user, "is_active", True)),
    }


def get_data_scope_context(db_session, actor: Dict[str, Any], module_id: str) -> Dict[str, Any]:
    """Compute effective data-scope context for record-level filtering inside any module."""
    role = str(actor.get("role", "")).upper().strip()
    mperms = actor.get("module_permissions") or {}
    mod_cfg = mperms.get(module_id, {})
    scope = str(mod_cfg.get("scope") or actor.get("data_scope") or "OWN").upper()
    if role == "DIRECTOR" or scope == "GLOBAL":
        scope = "GLOBAL"
    dept_ids = list(actor.get("department_ids") or [])
    dept_names: set[str] = set()
    if actor.get("department"):
        dept_names.add(str(actor["department"]))
    if dept_ids:
        try:
            from app.models.hrms import Department

            for d in db_session.query(Department).filter(Department.id.in_(dept_ids), Department.is_active == True).all():
                dept_names.add(d.name)
        except Exception:
            pass
    return {
        "scope": scope,
        "is_global": scope in ("GLOBAL", "ORGANIZATION"),
        "role": role,
        "user_uid": actor.get("user_uid") or actor.get("id"),
        "email": (actor.get("email") or "").lower(),
        "name": (actor.get("name") or "").lower(),
        "employee_id": (actor.get("employee_id") or "").upper(),
        "team": (actor.get("team") or "").lower(),
        "department_ids": dept_ids,
        "department_names": {n.lower() for n in dept_names if n},
    }


def filter_records_by_scope(
    records: List[Any],
    scope_ctx: Dict[str, Any],
    owner_email_attrs: tuple[str, ...] = ("official_email", "email", "requester_email", "owner_email", "created_by"),
    owner_name_attrs: tuple[str, ...] = ("full_name", "assigned_to", "owner", "project_manager", "lead"),
    dept_attrs: tuple[str, ...] = ("department", "department_name"),
    team_attrs: tuple[str, ...] = ("team",),
) -> List[Any]:
    """Filter ORM/dict records according to OWN / ASSIGNED / TEAM / DEPARTMENT / ORGANIZATION / GLOBAL."""
    if scope_ctx["is_global"]:
        return records

    scope = scope_ctx["scope"]
    email = scope_ctx["email"]
    name = scope_ctx["name"]
    dept_names = scope_ctx["department_names"]
    team = scope_ctx["team"]

    def _get(obj: Any, attr: str) -> str:
        val = obj.get(attr) if isinstance(obj, dict) else getattr(obj, attr, None)
        return str(val).strip().lower() if val is not None else ""

    out = []
    for rec in records:
        if scope == "DEPARTMENT" and dept_names:
            rec_depts = {_get(rec, a) for a in dept_attrs} - {""}
            if rec_depts & dept_names:
                out.append(rec)
                continue
        if scope == "TEAM" and team:
            if any(_get(rec, a) == team for a in team_attrs):
                out.append(rec)
                continue
        if any(_get(rec, a) == email for a in owner_email_attrs if email):
            out.append(rec)
            continue
        if any(_get(rec, a) == name for a in owner_name_attrs if name):
            out.append(rec)
            continue
    return out


def is_action_allowed(
    module_permissions: Dict[str, Dict[str, Any]],
    required_any_modules: List[str],
    required_action: str,
) -> bool:
    for mid in required_any_modules:
        cfg = module_permissions.get(mid)
        if not cfg or cfg.get("level") == "NO_ACCESS":
            continue
        if cfg.get("level") == "SUPER_ADMIN":
            return True
        if required_action in cfg.get("actions", []):
            return True
    return False


def ensure_user_account_columns(db_session) -> None:
    """Safely add new RBAC columns to existing user_accounts table without touching data."""
    try:
        from sqlalchemy import inspect as sa_inspect
        cols = {c["name"] for c in sa_inspect(db_session.get_bind()).get_columns("user_accounts")}
        alters = []
        if "team" not in cols:
            alters.append("ALTER TABLE user_accounts ADD COLUMN team VARCHAR(100)")
        if "data_scope" not in cols:
            alters.append("ALTER TABLE user_accounts ADD COLUMN data_scope VARCHAR(30) NOT NULL DEFAULT 'ORGANIZATION'")
        if "avatar_url" not in cols:
            alters.append("ALTER TABLE user_accounts ADD COLUMN avatar_url VARCHAR(255)")
        if "module_permissions_json" not in cols:
            alters.append("ALTER TABLE user_accounts ADD COLUMN module_permissions_json TEXT")
        for stmt in alters:
            db_session.execute(text(stmt))
        if alters:
            db_session.commit()
    except Exception:
        db_session.rollback()


def seed_default_users(db_session, seed_password: Optional[str] = None) -> None:
    import os
    from app.models.auth import UserAccount

    ensure_user_account_columns(db_session)
    is_prod = settings.ENVIRONMENT.lower() in {"production", "prod"}
    resolved_pw = (seed_password or os.environ.get("ASPERION_SEED_PASSWORD") or "").strip()
    if is_prod:
        if not resolved_pw or len(resolved_pw) < 12 or resolved_pw == "Password123!":
            return
    elif not resolved_pw:
        resolved_pw = secrets.token_urlsafe(16)

    for u in DEFAULT_SEED_USERS:
        existing = db_session.query(UserAccount).filter(UserAccount.email == u["email"]).first()
        if not existing:
            default_scope = "GLOBAL" if u["role"] == "DIRECTOR" else ("OWN" if u["role"] == "EMPLOYEE" else "ORGANIZATION")
            acc = UserAccount(
                user_uid=u["user_uid"],
                email=u["email"],
                name=u["name"],
                password_hash=hash_password(resolved_pw),
                role=u["role"],
                title=u["title"],
                department=u["department"],
                team=f"{u['department']} Core",
                data_scope=default_scope,
                avatar_url="/static/img/logo.png",
                tenant_scope=u["tenant_scope"],
                is_active=True,
                token_version=1,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow(),
            )
            db_session.add(acc)
    db_session.commit()
