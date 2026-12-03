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

from app.config import settings

# Canonical Role -> Authorized Modules Matrix
ROLE_MODULES: Dict[str, List[str]] = {
    "DIRECTOR": ["all"],
    "FINANCE_HEAD": ["dashboard", "finance", "finance-workbench", "procurement", "governance", "analytics", "vault"],
    "HR_HEAD": ["dashboard", "hrms", "training", "governance", "internal-support", "teams", "sharepoint"],
    "DELIVERY_HEAD": ["dashboard", "pmo", "sdlc", "crm", "strategy", "analytics", "teams", "sharepoint"],
    "SOC_LEAD": [
        "dashboard", "secops", "infrastructure", "guardrails",
        "iso-standards", "crypto-tools", "operations", "itsm", "vault", "internal-support",
    ],
    "EMPLOYEE": ["portal-employee", "training", "sharepoint", "teams", "internal-support"],
    "CLIENT": ["portal-client"],
    "VENDOR": ["portal-vendor"],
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
]

DEFAULT_SEED_USERS: List[Dict[str, Any]] = [
    {
        "user_uid": "USR-DIR-001",
        "email": "director@asperion.in",
        "name": settings.FOUNDER_DIRECTOR,
        "password": "Password123!",
        "role": "DIRECTOR",
        "title": "Sole Director & Founder",
        "department": "Executive Board",
        "tenant_scope": "ALL",
    },
    {
        "user_uid": "USR-FIN-002",
        "email": "finance@asperion.in",
        "name": "Finance Head",
        "password": "Password123!",
        "role": "FINANCE_HEAD",
        "title": "Head of Finance & Treasury",
        "department": "Finance & Accounts",
        "tenant_scope": "INTERNAL",
    },
    {
        "user_uid": "USR-HR-003",
        "email": "hr@asperion.in",
        "name": "People Operations Lead",
        "password": "Password123!",
        "role": "HR_HEAD",
        "title": "Head of People & HR Operations",
        "department": "People & HR",
        "tenant_scope": "INTERNAL",
    },
    {
        "user_uid": "USR-DEL-004",
        "email": "delivery@asperion.in",
        "name": "PMO Delivery Lead",
        "password": "Password123!",
        "role": "DELIVERY_HEAD",
        "title": "Delivery & PMO Lead",
        "department": "PMO & Engineering Delivery",
        "tenant_scope": "INTERNAL",
    },
    {
        "user_uid": "USR-SOC-005",
        "email": "soc@asperion.in",
        "name": "CISO / SOC Lead",
        "password": "Password123!",
        "role": "SOC_LEAD",
        "title": "Lead Cyber Security & Incident Commander",
        "department": "Cybersecurity & SOC",
        "tenant_scope": "INTERNAL",
    },
    {
        "user_uid": "USR-EMP-001",
        "email": "employee@asperion.in",
        "name": "Arjun Sharma",
        "password": "Password123!",
        "role": "EMPLOYEE",
        "title": "Lead Full-Stack Engineer (ADT-EMP-001)",
        "department": "Engineering",
        "tenant_scope": "ADT-EMP-001",
    },
    {
        "user_uid": "USR-CLT-001",
        "email": "client@zenith.com",
        "name": "Vikram Seth (Zenith Global)",
        "password": "Password123!",
        "role": "CLIENT",
        "title": "VP Engineering (Enterprise Client)",
        "department": "External Client",
        "tenant_scope": "Zenith Global",
    },
    {
        "user_uid": "USR-VND-001",
        "email": "vendor@nexuscables.in",
        "name": "Nexus Micro Systems",
        "password": "Password123!",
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


def get_effective_modules(role: str, custom_modules_json: Optional[str] = None) -> List[str]:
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


def seed_default_users(db_session) -> None:
    from app.models.auth import UserAccount

    for u in DEFAULT_SEED_USERS:
        existing = db_session.query(UserAccount).filter(UserAccount.email == u["email"]).first()
        if not existing:
            acc = UserAccount(
                user_uid=u["user_uid"],
                email=u["email"],
                name=u["name"],
                password_hash=hash_password(u["password"]),
                role=u["role"],
                title=u["title"],
                department=u["department"],
                tenant_scope=u["tenant_scope"],
                is_active=True,
                token_version=1,
                created_at=datetime.utcnow(),
                updated_at=datetime.utcnow(),
            )
            db_session.add(acc)
    db_session.commit()
