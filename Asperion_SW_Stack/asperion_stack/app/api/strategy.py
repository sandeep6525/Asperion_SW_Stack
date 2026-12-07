"""
Asperion Enterprise OS - Strategy, Functions, KPIs & Executive Thought Engine API
"""
from datetime import date, datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Query
from sqlalchemy import func, text
from sqlalchemy.orm import Session

from app.database import SessionLocal, engine, get_db, ensure_audit_ddl
from app.models.strategy_kpi import (
    CapabilityCapacity,
    EnterpriseKPI,
    ImplementationRoadmapItem,
    StrategicDecisionThought,
    StrategicFunction,
)
from app.schemas.strategy_kpi import (
    CapabilityCapacityCreate,
    CapabilityCapacityOut,
    EnterpriseKPICreate,
    EnterpriseKPIOut,
    EnterpriseKPIUpdate,
    ImplementationRoadmapItemCreate,
    ImplementationRoadmapItemOut,
    ImplementationRoadmapItemUpdate,
    StrategicDecisionThoughtCreate,
    StrategicDecisionThoughtOut,
    StrategicDecisionThoughtUpdate,
    StrategicFunctionCreate,
    StrategicFunctionOut,
    StrategicFunctionUpdate,
)

router = APIRouter(prefix="/strategy", tags=["Strategy, Functions, KPIs & Executive Thoughts"])

LOWER_IS_BETTER_UNITS = {"ms", "s", "sec", "hours", "hrs", "days", "incidents", "defects"}
VALID_MATURITY_LEVELS = {"L0", "L1", "L2", "L3", "L4"}
VALID_KPI_STATUSES = {"Achieved", "On Track", "At Risk", "Critical", "Archived"}
VALID_ROADMAP_STATUSES = {"Not Started", "In Progress", "Blocked", "Complete"}
MANAGER_ROLES = {"director", "founder", "admin", "pmo", "executive", "manager", "ciso", "hr", "finance"}


def _ensure_strategy_tables() -> None:
    with engine.begin() as conn:
        conn.execute(
            text(ensure_audit_ddl(
                """
                CREATE TABLE IF NOT EXISTS strategy_audit_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    actor_name VARCHAR(120) NOT NULL,
                    actor_role VARCHAR(60) NOT NULL,
                    action VARCHAR(80) NOT NULL,
                    target VARCHAR(120) NOT NULL,
                    details TEXT NOT NULL,
                    created_at DATETIME NOT NULL
                )
                """
            ))
        )


_ensure_strategy_tables()


def _resolve_actor(x_user_email: Optional[str] = Header(default=None, alias="X-User-Email")) -> dict:
    email = (x_user_email or "").strip().lower()
    if not email or email in ("varadi.vijay@asperion.in", "director@asperion.in", "admin@asperion.in"):
        return {"email": email or "varadi.vijay@asperion.in", "name": "Varadi Vijay", "role": "Director", "is_internal": True}
    if email == "ciso@asperion.in":
        return {"email": email, "name": "Priya Nair", "role": "CISO", "is_internal": True}
    if email == "hr@asperion.in":
        return {"email": email, "name": "Ananya Rao", "role": "HR", "is_internal": True}
    if email == "finance@asperion.in":
        return {"email": email, "name": "Rohan Mehta", "role": "Finance", "is_internal": True}
    if email == "pmo@asperion.in":
        return {"email": email, "name": "Vikram Desai", "role": "PMO", "is_internal": True}
    if email == "employee@asperion.in":
        return {"email": email, "name": "Aarav Sharma", "role": "Employee", "is_internal": True}
    if email.endswith("@asperion.in"):
        return {"email": email, "name": email.split("@")[0].title(), "role": "Employee", "is_internal": True}
    return {"email": email, "name": email, "role": "External", "is_internal": False}


def _require_internal_user(actor: dict) -> None:
    if not isinstance(actor, dict):
        return
    if not actor.get("is_internal"):
        raise HTTPException(status_code=403, detail="Internal Asperion credentials required.")


def _require_strategy_manager(actor: dict) -> None:
    if not isinstance(actor, dict):
        return
    _require_internal_user(actor)
    if actor.get("role", "").lower() not in MANAGER_ROLES:
        raise HTTPException(
            status_code=403,
            detail="Strategy & KPI mutations require Director, PMO, Executive, or Admin permissions.",
        )


def _record_strategy_audit(db: Session, actor: dict, action: str, target: str, details: str) -> None:
    safe_actor = actor if isinstance(actor, dict) else {"name": "Varadi Vijay", "role": "Director"}
    db.execute(
        text(
            "INSERT INTO strategy_audit_logs (actor_name, actor_role, action, target, details, created_at) "
            "VALUES (:name, :role, :action, :target, :details, :now)"
        ),
        {
            "name": safe_actor.get("name", "System"),
            "role": safe_actor.get("role", "Director"),
            "action": action,
            "target": target,
            "details": details,
            "now": datetime.utcnow(),
        },
    )


def _compute_kpi_metrics(unit: str, target_value: float, actual_value: float, current_status: Optional[str] = None) -> tuple[float, float, str]:
    variance = round(actual_value - target_value, 2)
    variance_pct = round((variance / target_value * 100.0) if target_value != 0 else 0.0, 2)
    if current_status == "Archived":
        return variance, variance_pct, "Archived"

    lower_better = (unit or "").strip().lower() in LOWER_IS_BETTER_UNITS
    if target_value == 0:
        status = "Achieved" if actual_value == 0 else ("On Track" if not lower_better and actual_value > 0 else "At Risk")
        return variance, variance_pct, status

    if lower_better:
        if actual_value <= target_value:
            status = "Achieved"
        elif actual_value <= target_value * 1.1:
            status = "On Track"
        elif actual_value <= target_value * 1.25:
            status = "At Risk"
        else:
            status = "Critical"
    else:
        if actual_value >= target_value:
            status = "Achieved"
        elif actual_value >= target_value * 0.9:
            status = "On Track"
        elif actual_value >= target_value * 0.75:
            status = "At Risk"
        else:
            status = "Critical"

    return variance, variance_pct, status


# 1. Functions
@router.get("/functions", response_model=List[StrategicFunctionOut])
def list_functions(
    search: Optional[str] = None,
    maturity_level: Optional[str] = None,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    q = db.query(StrategicFunction)
    if maturity_level and maturity_level != "ALL":
        q = q.filter(StrategicFunction.maturity_level == maturity_level)
    rows = q.order_by(StrategicFunction.id.asc()).all()
    if search and search.strip():
        s = search.strip().lower()
        rows = [
            r
            for r in rows
            if s in r.function_name.lower()
            or s in r.function_owner.lower()
            or s in r.core_capabilities.lower()
            or s in (r.key_documents or "").lower()
        ]
    return rows


@router.post("/functions", response_model=StrategicFunctionOut)
def create_function(
    item_in: StrategicFunctionCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_strategy_manager(actor)
    if not item_in.function_name.strip() or not item_in.function_owner.strip() or not item_in.core_capabilities.strip():
        raise HTTPException(status_code=400, detail="Function name, owner, and core capabilities are required.")
    if item_in.maturity_level not in VALID_MATURITY_LEVELS:
        raise HTTPException(status_code=400, detail="Maturity level must be one of L0, L1, L2, L3, L4.")
    existing = db.query(StrategicFunction).filter(StrategicFunction.function_name == item_in.function_name.strip()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Function with this name already exists")
    func = StrategicFunction(**item_in.model_dump())
    func.function_name = func.function_name.strip()
    db.add(func)
    _record_strategy_audit(db, actor, "CREATE_FUNCTION", func.function_name, f"Added operating function '{func.function_name}' at maturity {func.maturity_level}.")
    db.commit()
    db.refresh(func)
    return func


@router.patch("/functions/{function_id}", response_model=StrategicFunctionOut)
def update_function(
    function_id: int,
    update_in: StrategicFunctionUpdate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_strategy_manager(actor)
    func = db.query(StrategicFunction).filter(StrategicFunction.id == function_id).first()
    if not func:
        raise HTTPException(status_code=404, detail="Operating function not found")

    if update_in.maturity_level is not None:
        if update_in.maturity_level not in VALID_MATURITY_LEVELS:
            raise HTTPException(status_code=400, detail="Maturity level must be one of L0, L1, L2, L3, L4.")
        func.maturity_level = update_in.maturity_level
    if update_in.function_owner is not None:
        if not update_in.function_owner.strip():
            raise HTTPException(status_code=400, detail="Function owner cannot be empty.")
        func.function_owner = update_in.function_owner.strip()
    if update_in.core_capabilities is not None:
        if not update_in.core_capabilities.strip():
            raise HTTPException(status_code=400, detail="Core capabilities cannot be empty.")
        func.core_capabilities = update_in.core_capabilities.strip()
    if update_in.key_documents is not None:
        func.key_documents = update_in.key_documents.strip() or None
    if update_in.core_registers is not None:
        func.core_registers = update_in.core_registers.strip() or None
    if update_in.review_cadence is not None:
        func.review_cadence = update_in.review_cadence.strip()
    if update_in.status is not None:
        func.status = update_in.status.strip()

    _record_strategy_audit(
        db,
        actor,
        "UPDATE_FUNCTION",
        func.function_name,
        f"Updated function '{func.function_name}' (Owner: {func.function_owner}, Maturity: {func.maturity_level}, Cadence: {func.review_cadence}).",
    )
    db.commit()
    db.refresh(func)
    return func


# 2. Capabilities
@router.get("/capabilities", response_model=List[CapabilityCapacityOut])
def list_capabilities(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(CapabilityCapacity).order_by(CapabilityCapacity.id.asc()).all()


@router.post("/capabilities", response_model=CapabilityCapacityOut)
def create_capability(
    item_in: CapabilityCapacityCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_strategy_manager(actor)
    cap = CapabilityCapacity(**item_in.model_dump())
    db.add(cap)
    _record_strategy_audit(db, actor, "CREATE_CAPABILITY", cap.capability_name, f"Added capacity constraint '{cap.capability_name}'.")
    db.commit()
    db.refresh(cap)
    return cap


# 3. Dynamic KPIs
@router.get("/kpis", response_model=List[EnterpriseKPIOut])
def list_kpis(
    category: Optional[str] = None,
    period: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    include_archived: bool = False,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    q = db.query(EnterpriseKPI)
    if category and category != "ALL":
        q = q.filter(EnterpriseKPI.category == category)
    if period and period != "ALL":
        q = q.filter(EnterpriseKPI.period == period)
    if status and status != "ALL":
        q = q.filter(EnterpriseKPI.status == status)
    elif not include_archived:
        q = q.filter(EnterpriseKPI.status != "Archived")
    rows = q.order_by(EnterpriseKPI.id.asc()).all()
    if search and search.strip():
        s = search.strip().lower()
        rows = [
            k
            for k in rows
            if s in (k.kpi_code or "").lower()
            or s in k.name.lower()
            or s in k.category.lower()
            or s in (k.owner or "").lower()
        ]
    return rows


@router.post("/kpis", response_model=EnterpriseKPIOut)
def create_kpi(
    kpi_in: EnterpriseKPICreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_strategy_manager(actor)
    code = kpi_in.kpi_code.strip().upper()
    if not code or not kpi_in.name.strip():
        raise HTTPException(status_code=400, detail="KPI code and metric name are required.")
    if kpi_in.target_value < 0 or kpi_in.actual_value < 0:
        raise HTTPException(status_code=400, detail="Target and actual values must be non-negative.")

    existing = db.query(EnterpriseKPI).filter(EnterpriseKPI.kpi_code == code).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"KPI Code '{code}' already exists.")

    variance, variance_pct, computed_status = _compute_kpi_metrics(
        kpi_in.unit, kpi_in.target_value, kpi_in.actual_value
    )
    payload = kpi_in.model_dump()
    payload["kpi_code"] = code
    payload["name"] = kpi_in.name.strip()
    payload["status"] = computed_status

    kpi = EnterpriseKPI(
        **payload,
        variance=variance,
        variance_pct=variance_pct,
    )
    db.add(kpi)
    _record_strategy_audit(
        db,
        actor,
        "CREATE_KPI",
        code,
        f"Created KPI '{kpi.name}' (Target: {kpi.target_value} {kpi.unit}, Actual: {kpi.actual_value} {kpi.unit}, Status: {computed_status}).",
    )
    db.commit()
    db.refresh(kpi)
    return kpi


@router.patch("/kpis/{kpi_id}", response_model=EnterpriseKPIOut)
def update_kpi_actual(
    kpi_id: int,
    update_data: EnterpriseKPIUpdate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_strategy_manager(actor)
    kpi = db.query(EnterpriseKPI).filter(EnterpriseKPI.id == kpi_id).first()
    if not kpi:
        raise HTTPException(status_code=404, detail="KPI not found")

    if update_data.category is not None:
        kpi.category = update_data.category.strip()
    if update_data.name is not None:
        if not update_data.name.strip():
            raise HTTPException(status_code=400, detail="KPI name cannot be empty.")
        kpi.name = update_data.name.strip()
    if update_data.target_value is not None:
        if update_data.target_value < 0:
            raise HTTPException(status_code=400, detail="Target value must be non-negative.")
        kpi.target_value = update_data.target_value
    if update_data.actual_value is not None:
        if update_data.actual_value < 0:
            raise HTTPException(status_code=400, detail="Actual value must be non-negative.")
        kpi.actual_value = update_data.actual_value
    if update_data.unit is not None:
        kpi.unit = update_data.unit.strip()
    if update_data.period is not None:
        kpi.period = update_data.period.strip()
    if update_data.owner is not None:
        kpi.owner = update_data.owner.strip()
    if update_data.notes is not None:
        kpi.notes = update_data.notes.strip() or None

    if update_data.status == "Archived":
        kpi.status = "Archived"
    else:
        variance, variance_pct, computed_status = _compute_kpi_metrics(
            kpi.unit, kpi.target_value, kpi.actual_value
        )
        kpi.variance = variance
        kpi.variance_pct = variance_pct
        kpi.status = update_data.status if update_data.status in VALID_KPI_STATUSES else computed_status

    _record_strategy_audit(
        db,
        actor,
        "UPDATE_KPI",
        kpi.kpi_code,
        f"Updated KPI '{kpi.name}' -> Actual: {kpi.actual_value} {kpi.unit}, Target: {kpi.target_value} {kpi.unit}, Status: {kpi.status}.",
    )
    db.commit()
    db.refresh(kpi)
    return kpi


@router.post("/kpis/{kpi_id}/archive", response_model=EnterpriseKPIOut)
def toggle_archive_kpi(
    kpi_id: int,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_strategy_manager(actor)
    kpi = db.query(EnterpriseKPI).filter(EnterpriseKPI.id == kpi_id).first()
    if not kpi:
        raise HTTPException(status_code=404, detail="KPI not found")

    if kpi.status == "Archived":
        variance, variance_pct, computed_status = _compute_kpi_metrics(kpi.unit, kpi.target_value, kpi.actual_value)
        kpi.variance = variance
        kpi.variance_pct = variance_pct
        kpi.status = computed_status
        action = "RESTORE_KPI"
    else:
        kpi.status = "Archived"
        action = "ARCHIVE_KPI"

    _record_strategy_audit(db, actor, action, kpi.kpi_code, f"{action.replace('_', ' ').title()} '{kpi.name}' (Status: {kpi.status}).")
    db.commit()
    db.refresh(kpi)
    return kpi


# 4. Strategic Decisions & Executive Thoughts
@router.get("/thoughts-decisions", response_model=List[StrategicDecisionThoughtOut])
@router.get("/thoughts", response_model=List[StrategicDecisionThoughtOut])
def list_thoughts_decisions(
    entry_type: Optional[str] = None,
    search: Optional[str] = None,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    q = db.query(StrategicDecisionThought)
    if entry_type and entry_type != "ALL":
        q = q.filter(StrategicDecisionThought.entry_type == entry_type)
    rows = q.order_by(StrategicDecisionThought.date_recorded.desc(), StrategicDecisionThought.id.desc()).all()
    if search and search.strip():
        s = search.strip().lower()
        rows = [
            t
            for t in rows
            if s in t.title.lower()
            or s in t.decision_rationale.lower()
            or s in (t.tags or "").lower()
            or s in (t.author or "").lower()
        ]
    return rows


@router.post("/thoughts-decisions", response_model=StrategicDecisionThoughtOut)
@router.post("/thoughts", response_model=StrategicDecisionThoughtOut)
def record_thought_or_decision(
    item_in: StrategicDecisionThoughtCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_strategy_manager(actor)
    if not item_in.title.strip() or not item_in.context_background.strip() or not item_in.decision_rationale.strip():
        raise HTTPException(status_code=400, detail="Title, context/background, and decision rationale are required.")
    entry = StrategicDecisionThought(**item_in.model_dump())
    entry.title = entry.title.strip()
    if not entry.date_recorded:
        entry.date_recorded = date.today()
    db.add(entry)
    _record_strategy_audit(
        db,
        actor,
        "LOG_DECISION",
        entry.entry_type,
        f"Recorded '{entry.title}' ({entry.entry_type}, Status: {entry.status}).",
    )
    db.commit()
    db.refresh(entry)
    return entry


@router.patch("/thoughts-decisions/{thought_id}", response_model=StrategicDecisionThoughtOut)
def update_thought_or_decision(
    thought_id: int,
    update_in: StrategicDecisionThoughtUpdate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_strategy_manager(actor)
    entry = db.query(StrategicDecisionThought).filter(StrategicDecisionThought.id == thought_id).first()
    if not entry:
        raise HTTPException(status_code=404, detail="Strategic decision not found")
    if update_in.status is not None:
        entry.status = update_in.status.strip()
    if update_in.evidence_or_artifact_link is not None:
        entry.evidence_or_artifact_link = update_in.evidence_or_artifact_link.strip() or None
    if update_in.options_considered is not None:
        entry.options_considered = update_in.options_considered.strip() or None
    _record_strategy_audit(db, actor, "UPDATE_DECISION", f"DEC-{entry.id}", f"Updated decision '{entry.title}' status to {entry.status}.")
    db.commit()
    db.refresh(entry)
    return entry


# 5. Implementation Roadmap
@router.get("/roadmap", response_model=List[ImplementationRoadmapItemOut])
def list_roadmap_items(
    workstream: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    q = db.query(ImplementationRoadmapItem)
    if workstream and workstream != "ALL":
        q = q.filter(ImplementationRoadmapItem.workstream == workstream)
    if status and status != "ALL":
        q = q.filter(ImplementationRoadmapItem.status == status)
    rows = q.order_by(ImplementationRoadmapItem.due_date.asc()).all()
    if search and search.strip():
        s = search.strip().lower()
        rows = [
            r
            for r in rows
            if s in r.action_item.lower() or s in r.workstream.lower() or s in (r.owner or "").lower()
        ]
    return rows


@router.post("/roadmap", response_model=ImplementationRoadmapItemOut)
def create_roadmap_item(
    item_in: ImplementationRoadmapItemCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_strategy_manager(actor)
    if not item_in.action_item.strip() or not item_in.workstream.strip():
        raise HTTPException(status_code=400, detail="Workstream and action item are required.")
    if item_in.progress_pct < 0 or item_in.progress_pct > 100:
        raise HTTPException(status_code=400, detail="Progress percentage must be between 0 and 100.")
    item = ImplementationRoadmapItem(**item_in.model_dump())
    if item.progress_pct == 100:
        item.status = "Complete"
    db.add(item)
    _record_strategy_audit(db, actor, "CREATE_MILESTONE", item.workstream, f"Added roadmap milestone '{item.action_item}'.")
    db.commit()
    db.refresh(item)
    return item


@router.patch("/roadmap/{item_id}", response_model=ImplementationRoadmapItemOut)
def update_roadmap_item(
    item_id: int,
    update_in: ImplementationRoadmapItemUpdate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_strategy_manager(actor)
    item = db.query(ImplementationRoadmapItem).filter(ImplementationRoadmapItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Roadmap milestone not found")

    if update_in.progress_pct is not None:
        if update_in.progress_pct < 0 or update_in.progress_pct > 100:
            raise HTTPException(status_code=400, detail="Progress percentage must be between 0 and 100.")
        item.progress_pct = update_in.progress_pct
    if update_in.status is not None:
        if update_in.status not in VALID_ROADMAP_STATUSES:
            raise HTTPException(status_code=400, detail="Invalid roadmap milestone status.")
        item.status = update_in.status
    elif item.progress_pct == 100:
        item.status = "Complete"
    if update_in.owner is not None:
        item.owner = update_in.owner.strip()
    if update_in.priority is not None:
        item.priority = update_in.priority.strip()
    if update_in.due_date is not None:
        item.due_date = update_in.due_date
    if update_in.notes is not None:
        item.notes = update_in.notes.strip() or None

    _record_strategy_audit(
        db,
        actor,
        "UPDATE_MILESTONE",
        f"RM-{item.id}",
        f"Updated milestone '{item.action_item}' -> {item.progress_pct}% ({item.status}).",
    )
    db.commit()
    db.refresh(item)
    return item


# 6. Live Sync & Recalculation
@router.post("/sync")
def sync_strategy_kpis(
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    """Synchronizes live telemetry KPIs from authoritative DB tables and recalculates variances & statuses."""
    _require_strategy_manager(actor)
    updated_codes: List[str] = []

    try:
        from app.models.finance import Invoice

        total_rev = float(db.query(func.coalesce(func.sum(Invoice.total_invoice_value), 0.0)).scalar() or 0.0)
        fin_kpi = db.query(EnterpriseKPI).filter(EnterpriseKPI.kpi_code == "KPI-FIN-01", EnterpriseKPI.status != "Archived").first()
        if fin_kpi and total_rev > 0:
            fin_kpi.actual_value = round(total_rev, 2)
    except Exception:
        pass

    try:
        from app.models.engineering import Sprint

        sprints = db.query(Sprint).all()
        committed = sum((s.committed_story_points or 0) for s in sprints)
        completed = sum((s.completed_story_points or 0) for s in sprints)
        del_kpi = db.query(EnterpriseKPI).filter(EnterpriseKPI.kpi_code == "KPI-DEL-01", EnterpriseKPI.status != "Archived").first()
        if del_kpi and committed > 0:
            del_kpi.actual_value = round((completed / committed) * 100.0, 1)
    except Exception:
        pass

    try:
        from app.models.secops import IAMCredential

        creds = db.query(IAMCredential).all()
        sec_kpi = db.query(EnterpriseKPI).filter(EnterpriseKPI.kpi_code == "KPI-SEC-01", EnterpriseKPI.status != "Archived").first()
        if sec_kpi and creds:
            mfa_enabled = sum(1 for c in creds if getattr(c, "mfa_enabled", True))
            sec_kpi.actual_value = round((mfa_enabled / len(creds)) * 100.0, 1)
    except Exception:
        pass

    active_kpis = db.query(EnterpriseKPI).filter(EnterpriseKPI.status != "Archived").all()
    for k in active_kpis:
        variance, variance_pct, status = _compute_kpi_metrics(k.unit, k.target_value, k.actual_value)
        k.variance = variance
        k.variance_pct = variance_pct
        k.status = status
        updated_codes.append(k.kpi_code)

    synced_at = datetime.utcnow().isoformat() + "Z"
    _record_strategy_audit(
        db,
        actor,
        "SYNC_KPIS",
        "STRATEGY_HUB",
        f"Synchronized and recalculated {len(updated_codes)} active KPIs from authoritative tables.",
    )
    db.commit()
    return {
        "status": "success",
        "synced_count": len(updated_codes),
        "updated_codes": updated_codes,
        "synced_at": synced_at,
    }


# 7. Executive Strategy Summary
@router.get("/summary")
def get_strategy_summary(
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    total_funcs = db.query(StrategicFunction).count()
    active_kpis = db.query(EnterpriseKPI).filter(EnterpriseKPI.status != "Archived").all()
    total_kpis = len(active_kpis)
    on_track_kpis = sum(1 for k in active_kpis if k.status in ("On Track", "Achieved"))
    health_score = round((on_track_kpis / total_kpis * 100.0), 1) if total_kpis > 0 else None

    total_decisions = db.query(StrategicDecisionThought).count()
    total_roadmap = db.query(ImplementationRoadmapItem).count()
    active_roadmap = db.query(ImplementationRoadmapItem).filter(ImplementationRoadmapItem.status != "Complete").count()

    return {
        "status": "success",
        "strategic_functions_count": total_funcs,
        "kpis": {
            "total": total_kpis,
            "on_track_or_achieved": on_track_kpis,
            "health_score_pct": health_score,
        },
        "executive_decisions_logged": total_decisions,
        "active_roadmap_milestones": active_roadmap,
        "total_roadmap_milestones": total_roadmap,
        "calculation_rules": {
            "operating_functions": "Count of strategic_functions records.",
            "kpi_health_score": "(Count of non-archived KPIs with status Achieved or On Track / Total non-archived KPIs) * 100.",
            "executive_decisions": "Count of strategic_decisions_thoughts records.",
            "active_roadmap_milestones": "Count of implementation_roadmap items with status != Complete.",
        },
    }


@router.get("/audit-logs")
def list_strategy_audit_logs(
    target: Optional[str] = None,
    limit: int = Query(30, ge=1, le=200),
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    if target:
        rows = db.execute(
            text(
                "SELECT id, actor_name, actor_role, action, target, details, created_at "
                "FROM strategy_audit_logs WHERE target = :target ORDER BY id DESC LIMIT :limit"
            ),
            {"target": target, "limit": limit},
        ).fetchall()
    else:
        rows = db.execute(
            text(
                "SELECT id, actor_name, actor_role, action, target, details, created_at "
                "FROM strategy_audit_logs ORDER BY id DESC LIMIT :limit"
            ),
            {"limit": limit},
        ).fetchall()
    return [
        {
            "id": r[0],
            "actor_name": r[1],
            "actor_role": r[2],
            "action": r[3],
            "target": r[4],
            "details": r[5],
            "created_at": r[6],
        }
        for r in rows
    ]
