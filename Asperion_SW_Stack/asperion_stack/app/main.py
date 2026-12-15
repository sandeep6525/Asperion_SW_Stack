"""
Asperion Enterprise OS - FastAPI Application Entrypoint
Unified Backend Server orchestrating all 8 enterprise operational pillars
"""
import os
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from pathlib import Path

from app.config import settings
from app.core.security import API_PREFIX_MODULE_MAP, is_action_allowed, is_module_allowed
from app.database import SessionLocal, engine, Base
from app.seed_data import seed_database

# Import routers
from app.api.auth import resolve_user_from_token, router as auth_router
from app.api.admin_users import router as admin_users_router
from app.api.organization import router as organization_router
from app.api.dashboard import router as dashboard_router
from app.api.governance import router as governance_router
from app.api.crm_legal import router as crm_legal_router
from app.api.finance import router as finance_router
from app.api.finance_workbench import router as finance_workbench_router
from app.api.hrms import router as hrms_router
from app.api.employees import router as employees_router
from app.api.pmo import router as pmo_router
from app.api.procurement import router as procurement_router
from app.api.infrastructure import router as infrastructure_router
from app.api.cybersecurity import router as cybersecurity_router
from app.api.vault import router as vault_router
from app.api.strategy import router as strategy_router
from app.api.analytics import router as analytics_router
from app.api.crm_enterprise import router as crm_enterprise_router
from app.api.ticketing_notifications import router as ticketing_notifications_router
from app.api.developer_platform import router as developer_platform_router
from app.api.attendance import router as attendance_router
from app.api.system_health import router as system_health_router
from app.api.portals import router as portals_router
from app.api.sdlc import router as sdlc_router
from app.api.guardrails import router as guardrails_router
from app.api.ai_cloud import router as ai_cloud_router
from app.api.iso_standards import router as iso_standards_router
from app.api.communications import router as communications_router
from app.api.sharepoint import router as sharepoint_router
from app.api.training import router as training_router
from app.api.itsm import router as itsm_router
from app.api.agentic_ai import router as agentic_ai_router
from app.api.enterprise_operations import router as enterprise_operations_router
from app.api.crypto import router as crypto_router
from app.engines.autoupdate_manager import auto_update_manager
from app.engines.finance_sidecar import finance_sidecar_manager

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Full-Stack Operating System & Enterprise Software Stack for ASPERION DIGITAL TECHNOLOGIES (OPC) PRIVATE LIMITED",
    version=settings.VERSION,
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Middleware (explicit allowlist; never '*' with credentials)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get_cors_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Requested-With"],
)

PUBLIC_API_PATHS = {
    f"{settings.API_V1_STR}/auth/login",
    f"{settings.API_V1_STR}/auth/logout",
}


@app.middleware("http")
async def rbac_auth_middleware(request: Request, call_next):
    path = request.url.path
    if request.method == "OPTIONS" or not path.startswith(settings.API_V1_STR) or path in PUBLIC_API_PATHS:
        return await call_next(request)

    auth_header = request.headers.get("authorization") or ""
    if not auth_header.startswith("Bearer "):
        return JSONResponse(status_code=401, content={"detail": "Authentication required."})

    token = auth_header[len("Bearer "):].strip()
    db = SessionLocal()
    try:
        user = resolve_user_from_token(token, db)
    except HTTPException as exc:
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
    finally:
        db.close()

    request.state.user = user
    modules = user.get("modules", [])
    module_permissions = user.get("module_permissions", {})

    def _infer_required_action(method: str, req_path: str) -> str:
        m = method.upper()
        lp = req_path.lower()
        if m in ("GET", "HEAD"):
            if "/export" in lp or lp.endswith(".csv"):
                return "export"
            if "/download" in lp or "/docx" in lp:
                return "download"
            return "view"
        if m == "DELETE":
            return "delete"
        if m in ("PUT", "PATCH"):
            if "/approve" in lp or "/signoff" in lp:
                return "approve"
            if "/reject" in lp:
                return "reject"
            return "edit"
        # POST
        if "/approve" in lp or "/signoff" in lp or "/promote" in lp:
            return "approve"
        if "/reject" in lp:
            return "reject"
        if "/submit" in lp:
            return "submit"
        return "create"

    req_action = _infer_required_action(request.method, path)
    matched_prefix = False
    for prefix, required in API_PREFIX_MODULE_MAP:
        if path.startswith(prefix):
            matched_prefix = True
            if not is_module_allowed(modules, required):
                return JSONResponse(
                    status_code=403,
                    content={"detail": f"Role '{user.get('role')}' is not authorized to access {prefix}."},
                )
            if module_permissions and not is_action_allowed(module_permissions, required, req_action):
                return JSONResponse(
                    status_code=403,
                    content={"detail": f"Permission '{req_action}' is denied on {prefix} for role '{user.get('role')}'."},
                )
            break

    # Deny-by-default for any unmapped /api/v1/* non-auth endpoint
    if not matched_prefix and not path.startswith(f"{settings.API_V1_STR}/auth"):
        return JSONResponse(
            status_code=403,
            content={"detail": f"Access denied: endpoint '{path}' is not registered in the RBAC permission registry."},
        )

    return await call_next(request)

# Include API Routers
v1_prefix = settings.API_V1_STR
app.include_router(auth_router, prefix=v1_prefix)
app.include_router(admin_users_router, prefix=v1_prefix)
app.include_router(organization_router, prefix=v1_prefix)
app.include_router(dashboard_router, prefix=v1_prefix)
app.include_router(governance_router, prefix=v1_prefix)
app.include_router(crm_legal_router, prefix=v1_prefix)
app.include_router(finance_router, prefix=v1_prefix)
app.include_router(finance_workbench_router, prefix=v1_prefix)
app.include_router(hrms_router, prefix=v1_prefix)
app.include_router(employees_router, prefix=v1_prefix)
app.include_router(pmo_router, prefix=v1_prefix)
app.include_router(procurement_router, prefix=v1_prefix)
app.include_router(infrastructure_router, prefix=v1_prefix)
app.include_router(cybersecurity_router, prefix=v1_prefix)
app.include_router(vault_router, prefix=v1_prefix)
app.include_router(strategy_router, prefix=v1_prefix)
app.include_router(analytics_router, prefix=v1_prefix)
app.include_router(crm_enterprise_router, prefix=v1_prefix)
app.include_router(ticketing_notifications_router, prefix=v1_prefix)
app.include_router(developer_platform_router, prefix=v1_prefix)
app.include_router(attendance_router, prefix=v1_prefix)
app.include_router(system_health_router, prefix=v1_prefix)
app.include_router(portals_router, prefix=v1_prefix)
app.include_router(sdlc_router, prefix=v1_prefix)
app.include_router(guardrails_router, prefix=v1_prefix)
app.include_router(ai_cloud_router, prefix=v1_prefix)
app.include_router(iso_standards_router, prefix=v1_prefix)
app.include_router(communications_router, prefix=v1_prefix)
app.include_router(sharepoint_router, prefix=v1_prefix)
app.include_router(training_router, prefix=v1_prefix)
app.include_router(itsm_router, prefix=v1_prefix)
app.include_router(agentic_ai_router, prefix=v1_prefix)
app.include_router(enterprise_operations_router, prefix=v1_prefix)
app.include_router(crypto_router, prefix=v1_prefix)

# Mount Static Files
static_dir = Path(__file__).resolve().parent / "static"
app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")

@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    if os.getenv("ASPERION_AUTO_SEED", "false").lower() == "true":
        seed_database()
    auto_update_manager.start(interval_seconds=30)
    finance_sidecar_manager.start()

@app.on_event("shutdown")
def on_shutdown():
    auto_update_manager.stop()
    finance_sidecar_manager.stop()

@app.get("/", include_in_schema=False)
def serve_index():
    index_path = static_dir / "index.html"
    return FileResponse(str(index_path))

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "system": settings.PROJECT_NAME,
        "company": settings.COMPANY_NAME,
        "cin": settings.CIN,
        "version": settings.VERSION
    }
