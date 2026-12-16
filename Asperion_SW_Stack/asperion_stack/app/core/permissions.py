"""
Asperion Enterprise OS - Centralized Module Permission Registry, Granular Levels & Data Scopes.
Single source of truth for all existing operating modules and dedicated portals.
"""
from typing import Any, Dict, List, Optional

PERMISSION_LEVELS: List[str] = [
    "NO_ACCESS",
    "VIEW",
    "CREATE",
    "EDIT",
    "APPROVE",
    "MANAGE",
    "SUPER_ADMIN",
]

ALL_ACTIONS: List[str] = [
    "view",
    "create",
    "edit",
    "delete",
    "submit",
    "approve",
    "reject",
    "export",
    "download",
    "configure",
    "assign_users",
]

DATA_SCOPES: List[str] = [
    "OWN",
    "ASSIGNED",
    "TEAM",
    "DEPARTMENT",
    "ORGANIZATION",
    "GLOBAL",
]

# Explicit level -> default granular actions (VIEW never grants edit or approve)
LEVEL_DEFAULT_ACTIONS: Dict[str, List[str]] = {
    "NO_ACCESS": [],
    "VIEW": ["view"],
    "CREATE": ["view", "create", "submit"],
    "EDIT": ["view", "create", "edit", "submit", "export", "download"],
    "APPROVE": ["view", "create", "edit", "submit", "approve", "reject", "export", "download"],
    "MANAGE": ["view", "create", "edit", "delete", "submit", "approve", "reject", "export", "download", "configure"],
    "SUPER_ADMIN": list(ALL_ACTIONS),
}

# Centralized Registry for all existing Operating Modules (from ALL_NAV_ITEMS) and 3 Dedicated Portals
MODULE_PERMISSION_REGISTRY: List[Dict[str, Any]] = [
    {
        "module_id": "dashboard",
        "name": "Executive MIS",
        "route": "/",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "FINANCE_HEAD", "HR_HEAD", "DELIVERY_HEAD", "SOC_LEAD"],
        "data_scope": "ORGANIZATION",
        "parent_module": None,
    },
    {
        "module_id": "governance",
        "name": "Governance & OPC",
        "route": "/governance",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "FINANCE_HEAD", "HR_HEAD", "SOC_LEAD"],
        "data_scope": "ORGANIZATION",
        "parent_module": None,
    },
    {
        "module_id": "crm",
        "name": "CRM & Contracting",
        "route": "/crm",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "DELIVERY_HEAD"],
        "data_scope": "DEPARTMENT",
        "parent_module": None,
    },
    {
        "module_id": "finance",
        "name": "Finance, Tax & AP/AR",
        "route": "/finance",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "FINANCE_HEAD"],
        "data_scope": "ORGANIZATION",
        "parent_module": None,
    },
    {
        "module_id": "finance-workbench",
        "name": "Finance Workbench (CFO)",
        "route": "/finance-workbench",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "FINANCE_HEAD"],
        "data_scope": "ORGANIZATION",
        "parent_module": "finance",
    },
    {
        "module_id": "hrms",
        "name": "HRMS & CTC Engine",
        "route": "/hrms",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "HR_HEAD"],
        "data_scope": "DEPARTMENT",
        "parent_module": None,
    },
    {
        "module_id": "pmo",
        "name": "PMO & Delivery",
        "route": "/pmo",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "DELIVERY_HEAD"],
        "data_scope": "DEPARTMENT",
        "parent_module": None,
    },
    {
        "module_id": "sdlc",
        "name": "SDLC & DevSecOps",
        "route": "/sdlc",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "DELIVERY_HEAD", "SOC_LEAD"],
        "data_scope": "DEPARTMENT",
        "parent_module": "pmo",
    },
    {
        "module_id": "procurement",
        "name": "Vendor Procurement",
        "route": "/procurement",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "FINANCE_HEAD"],
        "data_scope": "ORGANIZATION",
        "parent_module": None,
    },
    {
        "module_id": "guardrails",
        "name": "Guardrails & Architectures",
        "route": "/guardrails",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "SOC_LEAD"],
        "data_scope": "GLOBAL",
        "parent_module": None,
    },
    {
        "module_id": "iso-standards",
        "name": "ISO Standards & QMS",
        "route": "/iso-standards",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "SOC_LEAD"],
        "data_scope": "ORGANIZATION",
        "parent_module": None,
    },
    {
        "module_id": "ai-cloud",
        "name": "AI APIs, MCPs & Multi-Cloud",
        "route": "/ai-cloud",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR"],
        "data_scope": "GLOBAL",
        "parent_module": None,
    },
    {
        "module_id": "agentic-ai",
        "name": "Agentic AI & Swarm",
        "route": "/agentic-ai",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR"],
        "data_scope": "GLOBAL",
        "parent_module": "ai-cloud",
    },
    {
        "module_id": "operations",
        "name": "Operations & BCP/DR Ledger",
        "route": "/operations",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "DELIVERY_HEAD", "SOC_LEAD"],
        "data_scope": "ORGANIZATION",
        "parent_module": None,
    },
    {
        "module_id": "crypto-tools",
        "name": "Cryptography & PKI Tools",
        "route": "/crypto-tools",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "SOC_LEAD"],
        "data_scope": "GLOBAL",
        "parent_module": "secops",
    },
    {
        "module_id": "infrastructure",
        "name": "IT, Cloud & Passkeys",
        "route": "/infrastructure",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "SOC_LEAD"],
        "data_scope": "ORGANIZATION",
        "parent_module": None,
    },
    {
        "module_id": "secops",
        "name": "SecOps & CERT-In War Room",
        "route": "/secops",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "SOC_LEAD"],
        "data_scope": "GLOBAL",
        "parent_module": None,
    },
    {
        "module_id": "vault",
        "name": "Master Document Vault",
        "route": "/vault",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "FINANCE_HEAD", "HR_HEAD", "SOC_LEAD"],
        "data_scope": "DEPARTMENT",
        "parent_module": None,
    },
    {
        "module_id": "documents",
        "name": "Document & Information Center",
        "route": "/documents",
        "category": "Administration",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR"],
        "data_scope": "GLOBAL",
        "parent_module": None,
    },
    {
        "module_id": "strategy",
        "name": "Strategy, KPIs & Decisions",
        "route": "/strategy",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "DELIVERY_HEAD"],
        "data_scope": "ORGANIZATION",
        "parent_module": None,
    },
    {
        "module_id": "analytics",
        "name": "Visual Intelligence Hub",
        "route": "/analytics",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "FINANCE_HEAD", "DELIVERY_HEAD"],
        "data_scope": "ORGANIZATION",
        "parent_module": "dashboard",
    },
    {
        "module_id": "internal-support",
        "name": "Internal Service Desk & Alerts",
        "route": "/internal-support",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "HR_HEAD", "SOC_LEAD", "EMPLOYEE"],
        "data_scope": "OWN",
        "parent_module": None,
    },
    {
        "module_id": "itsm",
        "name": "ITSM & CMDB Operations",
        "route": "/itsm",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "SOC_LEAD"],
        "data_scope": "ORGANIZATION",
        "parent_module": None,
    },
    {
        "module_id": "teams",
        "name": "Asperion Teams & Chat",
        "route": "/teams",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "HR_HEAD", "DELIVERY_HEAD", "EMPLOYEE"],
        "data_scope": "TEAM",
        "parent_module": None,
    },
    {
        "module_id": "sharepoint",
        "name": "Asperion SharePoint & SOPs",
        "route": "/sharepoint",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "HR_HEAD", "DELIVERY_HEAD", "EMPLOYEE"],
        "data_scope": "ORGANIZATION",
        "parent_module": None,
    },
    {
        "module_id": "training",
        "name": "Training & Joinee Academy",
        "route": "/training",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "HR_HEAD", "EMPLOYEE"],
        "data_scope": "OWN",
        "parent_module": "hrms",
    },
    {
        "module_id": "admin-users",
        "name": "User & Role Governance",
        "route": "/admin-users",
        "category": "Operating Modules",
        "required_permissions": ["view", "configure", "assign_users"],
        "allowed_roles": ["DIRECTOR"],
        "data_scope": "GLOBAL",
        "parent_module": "governance",
    },
    {
        "module_id": "organization",
        "name": "Org, Departments & RBAC",
        "route": "/organization",
        "category": "Operating Modules",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "HR_HEAD", "FINANCE_HEAD", "DELIVERY_HEAD", "SOC_LEAD"],
        "data_scope": "DEPARTMENT",
        "parent_module": "governance",
    },
    {
        "module_id": "portal-employee",
        "name": "Employee Portal (ESS)",
        "route": "/portal-employee",
        "category": "Dedicated Portals",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "FINANCE_HEAD", "HR_HEAD", "DELIVERY_HEAD", "SOC_LEAD", "EMPLOYEE"],
        "data_scope": "OWN",
        "parent_module": None,
    },
    {
        "module_id": "portal-client",
        "name": "Client SLA Portal",
        "route": "/portal-client",
        "category": "Dedicated Portals",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "CLIENT"],
        "data_scope": "ORGANIZATION",
        "parent_module": None,
    },
    {
        "module_id": "portal-vendor",
        "name": "Vendor Sourcing Portal",
        "route": "/portal-vendor",
        "category": "Dedicated Portals",
        "required_permissions": ["view"],
        "allowed_roles": ["DIRECTOR", "VENDOR"],
        "data_scope": "ORGANIZATION",
        "parent_module": None,
    },
]

REGISTRY_BY_ID: Dict[str, Dict[str, Any]] = {m["module_id"]: m for m in MODULE_PERMISSION_REGISTRY}


def get_default_role_module_permissions(role: str) -> Dict[str, Dict[str, Any]]:
    """Build granular default module permissions for a role."""
    r = role.upper().strip()
    perms: Dict[str, Dict[str, Any]] = {}
    for mod in MODULE_PERMISSION_REGISTRY:
        mid = mod["module_id"]
        if r == "DIRECTOR":
            perms[mid] = {
                "level": "SUPER_ADMIN",
                "actions": list(ALL_ACTIONS),
                "scope": "GLOBAL",
            }
            continue
        if r not in mod["allowed_roles"]:
            continue

        # Role-calibrated levels
        level = "VIEW"
        scope = mod["data_scope"]
        if r == "FINANCE_HEAD" and mid in ("finance", "finance-workbench", "procurement"):
            level = "APPROVE"
        elif r == "FINANCE_HEAD" and mid in ("dashboard", "analytics", "vault"):
            level = "VIEW"
            scope = "DEPARTMENT" if mid == "vault" else "ORGANIZATION"
        elif r == "HR_HEAD" and mid in ("hrms", "training", "organization"):
            level = "MANAGE"
        elif r in ("FINANCE_HEAD", "DELIVERY_HEAD", "SOC_LEAD") and mid == "organization":
            level = "EDIT"
            scope = "DEPARTMENT"
        elif r == "HR_HEAD" and mid in ("vault", "sharepoint", "teams", "internal-support"):
            level = "EDIT"
        elif r == "DELIVERY_HEAD" and mid in ("pmo", "sdlc", "crm", "strategy"):
            level = "MANAGE"
        elif r == "DELIVERY_HEAD" and mid in ("operations", "teams", "sharepoint"):
            level = "EDIT"
        elif r == "SOC_LEAD" and mid in ("secops", "infrastructure", "guardrails", "iso-standards", "crypto-tools", "itsm", "operations"):
            level = "MANAGE"
        elif r == "SOC_LEAD" and mid in ("sdlc", "vault", "governance"):
            level = "VIEW"
        elif r == "EMPLOYEE" and mid in ("portal-employee", "internal-support", "teams"):
            level = "CREATE"
            scope = "OWN"
        elif r in ("CLIENT", "VENDOR") and mid in ("portal-client", "portal-vendor"):
            level = "CREATE"
            scope = "ORGANIZATION"

        perms[mid] = {
            "level": level,
            "actions": list(LEVEL_DEFAULT_ACTIONS[level]),
            "scope": scope,
        }
    return perms
