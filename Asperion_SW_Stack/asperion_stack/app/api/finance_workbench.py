"""
Asperion Enterprise OS - Finance Workbench (CFO Edition) Adapter & Proxy
Bridges the authenticated Asperion Enterprise OS actor to the isolated
Asperion/YuktiPrep Finance Workbench Python service without exposing
service Bearer tokens to the frontend or touching asperion.db.
"""
from typing import Any, Dict, Optional, Tuple
import uuid

import httpx
from fastapi import APIRouter, Body, Depends, Header, HTTPException, Query, Request, Response, status

from app.api.auth import resolve_user_from_token
from app.config import settings
from app.database import SessionLocal
from app.engines.finance_sidecar import finance_sidecar_manager

router = APIRouter(prefix="/finance-workbench", tags=["Finance Workbench (CFO)"])

EXTERNAL_ROLES = {"CLIENT", "VENDOR"}

# Map Asperion Enterprise OS roles -> (Finance Workbench role, server-side token getter)
ROLE_TO_FINANCE: Dict[str, Tuple[str, str]] = {
    "DIRECTOR": ("admin", "FINANCE_ADMIN_TOKEN"),
    "FINANCE_HEAD": ("approver", "FINANCE_APPROVER_TOKEN"),
    "DELIVERY_HEAD": ("analyst", "FINANCE_ANALYST_TOKEN"),
    "HR_HEAD": ("analyst", "FINANCE_ANALYST_TOKEN"),
    "SOC_LEAD": ("viewer", "FINANCE_VIEWER_TOKEN"),
    "EMPLOYEE": ("viewer", "FINANCE_VIEWER_TOKEN"),
}


def _resolve_actor(
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required for Finance Workbench.",
        )
    token = authorization[len("Bearer "):].strip()
    db = SessionLocal()
    try:
        return resolve_user_from_token(token, db)
    finally:
        db.close()


def _resolve_finance_credentials(actor: dict) -> Tuple[str, str]:
    role = str(actor.get("role", "")).upper()
    if role in EXTERNAL_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="External portal users are not permitted to access Finance Workbench.",
        )
    mapping = ROLE_TO_FINANCE.get(role)
    if not mapping:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Role '{role}' is not authorized for Finance Workbench.",
        )
    finance_role, token_attr = mapping
    token = getattr(settings, token_attr, "")
    if not token:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Finance service token is not configured on the server.",
        )
    return finance_role, token


async def _proxy_request(
    method: str,
    upstream_path: str,
    actor: dict,
    json_body: Optional[Any] = None,
    params: Optional[Dict[str, Any]] = None,
    raw_response: bool = False,
) -> Any:
    _, token = _resolve_finance_credentials(actor)
    base_url = finance_sidecar_manager.ensure_started().rstrip("/")
    url = f"{base_url}{upstream_path}"
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/json, text/csv, application/xml, */*",
    }
    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.request(
                method=method,
                url=url,
                headers=headers,
                json=json_body,
                params=params,
            )
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Finance Workbench service is unreachable at {base_url}: {exc}",
        ) from exc

    if raw_response:
        if resp.status_code >= 400:
            try:
                err = resp.json()
                detail = err.get("error") or err.get("detail") or resp.text
            except Exception:
                detail = resp.text
            raise HTTPException(status_code=resp.status_code, detail=detail)
        media_type = resp.headers.get("content-type", "application/octet-stream")
        passthrough_headers = {}
        if "content-disposition" in resp.headers:
            passthrough_headers["Content-Disposition"] = resp.headers["content-disposition"]
        return Response(
            content=resp.content,
            status_code=resp.status_code,
            media_type=media_type,
            headers=passthrough_headers,
        )

    try:
        payload = resp.json()
    except Exception:
        payload = {"detail": resp.text}

    if resp.status_code >= 400:
        detail = (
            payload.get("error") or payload.get("detail") or f"Upstream error {resp.status_code}"
            if isinstance(payload, dict)
            else str(payload)
        )
        raise HTTPException(status_code=resp.status_code, detail=detail)

    return payload


@router.get("/actor")
async def get_finance_actor(
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    """Return the current Asperion user's mapped Finance Workbench role (no secrets exposed)."""
    actor = _resolve_actor(authorization, x_user_email)
    finance_role, _ = _resolve_finance_credentials(actor)
    return {
        "user_id": actor["id"],
        "name": actor["name"],
        "email": actor["email"],
        "asperion_role": actor["role"],
        "finance_role": finance_role,
        "title": actor["title"],
        "permissions": {
            "can_write_records": finance_role in {"admin", "approver", "analyst", "founder"},
            "can_post_journals": finance_role in {"admin", "approver", "founder"},
            "can_approve_transitions": finance_role in {"admin", "approver", "founder"},
            "can_close_periods": finance_role in {"admin", "founder"},
            "can_seed_demo": finance_role in {"admin", "founder"},
        },
    }


@router.get("/health")
async def finance_health(
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("GET", "/api/health", actor)


@router.get("/state")
async def finance_state(
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    data = await _proxy_request("GET", "/api/state", actor)
    if isinstance(data, dict):
        if isinstance(data.get("user_profile"), dict):
            data["user_profile"] = {
                k: v for k, v in data["user_profile"].items() if k not in {"token", "demo_password"}
            }
        if isinstance(data.get("available_users"), dict):
            data["available_users"] = {
                uname: {k: v for k, v in uinfo.items() if k not in {"token", "demo_password"}}
                for uname, uinfo in data["available_users"].items()
                if isinstance(uinfo, dict)
            }
    return data


@router.post("/seed")
async def finance_seed(
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("POST", "/api/seed", actor, json_body={})


@router.post("/journals")
async def post_journal(
    payload: Dict[str, Any] = Body(...),
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    body = dict(payload)
    if not body.get("reference"):
        body["reference"] = f"FWB-JRN-{uuid.uuid4().hex[:10].upper()}"
    return await _proxy_request("POST", "/api/journals", actor, json_body=body)


@router.post("/journals/batch")
async def post_batch_journals(
    payload: Dict[str, Any] = Body(...),
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    body = dict(payload)
    journals = body.get("journals") or []
    for item in journals:
        if isinstance(item, dict) and not item.get("reference"):
            item["reference"] = f"FWB-BAT-{uuid.uuid4().hex[:10].upper()}"
    return await _proxy_request("POST", "/api/journals/batch", actor, json_body=body)


@router.post("/records/{module}")
async def create_record(
    module: str,
    payload: Dict[str, Any] = Body(...),
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("POST", f"/api/records/{module}", actor, json_body=payload)


@router.post("/records/update/{record_id}")
async def update_record(
    record_id: int,
    payload: Dict[str, Any] = Body(...),
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("POST", f"/api/records/update/{record_id}", actor, json_body=payload)


@router.post("/records/delete/{record_id}")
async def delete_record(
    record_id: int,
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("POST", f"/api/records/delete/{record_id}", actor, json_body={})


@router.post("/transition/{record_id}")
async def transition_record(
    record_id: int,
    payload: Dict[str, Any] = Body(...),
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("POST", f"/api/transition/{record_id}", actor, json_body=payload)


@router.post("/integrate/{itype}")
async def integrate_subledger(
    itype: str,
    payload: Dict[str, Any] = Body(...),
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    body = dict(payload)
    if not body.get("reference"):
        body["reference"] = f"FWB-{itype.upper()}-{uuid.uuid4().hex[:10].upper()}"
    return await _proxy_request("POST", f"/api/integrate/{itype}", actor, json_body=body)


@router.post("/calculate/{engine}")
async def calculate_engine(
    engine: str,
    payload: Dict[str, Any] = Body(...),
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("POST", f"/api/calculate/{engine}", actor, json_body=payload)


@router.post("/assumptions")
async def save_assumptions(
    payload: Dict[str, Any] = Body(...),
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("POST", "/api/assumptions", actor, json_body=payload)


@router.post("/close")
async def close_period(
    payload: Dict[str, Any] = Body(...),
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("POST", "/api/close", actor, json_body=payload)


@router.post("/unlock-period")
async def unlock_period(
    payload: Dict[str, Any] = Body(...),
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("POST", "/api/unlock-period", actor, json_body=payload)


@router.get("/audit")
async def get_audit(
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("GET", "/api/audit", actor)


@router.get("/audit/verify")
async def verify_audit(
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("GET", "/api/audit/verify", actor)


@router.get("/export")
async def export_trial_balance(
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("GET", "/api/export", actor, raw_response=True)


@router.get("/connectors")
async def get_connectors(
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("GET", "/api/connectors", actor)


@router.get("/connectors/export")
async def export_connector_data(
    format: str = Query("tally"),
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request(
        "GET",
        "/api/connectors/export",
        actor,
        params={"format": format},
        raw_response=True,
    )


@router.post("/guardrails/validate")
async def validate_guardrails(
    payload: Dict[str, Any] = Body(...),
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("POST", "/api/guardrails/validate", actor, json_body=payload)


@router.post("/reports/assemble")
async def assemble_report(
    payload: Dict[str, Any] = Body(...),
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    actor = _resolve_actor(authorization, x_user_email)
    return await _proxy_request("POST", "/api/reports/assemble", actor, json_body=payload)


def _sanitize_secrets(obj: Any) -> Any:
    if isinstance(obj, dict):
        return {
            k: _sanitize_secrets(v)
            for k, v in obj.items()
            if k not in {"token", "demo_password"}
        }
    if isinstance(obj, list):
        return [_sanitize_secrets(item) for item in obj]
    return obj


@router.api_route("/{upstream_path:path}", methods=["GET", "POST"])
async def proxy_finance_catchall(
    upstream_path: str,
    request: Request,
    authorization: Optional[str] = Header(None),
    x_user_email: Optional[str] = Header(None, alias="X-User-Email"),
):
    """Forward any remaining Finance Workbench REST routes through RBAC proxy."""
    clean = upstream_path.strip("/")
    if clean.startswith("auth/"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Direct Finance auth routes are disabled; use Asperion Enterprise OS session.",
        )
    actor = _resolve_actor(authorization, x_user_email)
    params = dict(request.query_params) if request.query_params else None
    json_body = None
    if request.method == "POST":
        raw_body = await request.body()
        if raw_body:
            json_body = await request.json()
        else:
            json_body = {}
    data = await _proxy_request(
        request.method,
        f"/api/{clean}",
        actor,
        json_body=json_body,
        params=params,
    )
    return _sanitize_secrets(data)
