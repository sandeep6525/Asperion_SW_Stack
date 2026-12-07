"""
Asperion Enterprise OS - Comprehensive PMO & Delivery Operations API
"""
from datetime import date, datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import engine, get_db, ensure_audit_ddl
from app.models.pmo import (
    ActionDecisionItem,
    CapacityPlanItem,
    ChangeRequest,
    Project,
    ProjectCharter,
    ProjectClosureItem,
    ProjectIntake,
    ProjectMilestone,
    QualityUATItem,
    RACIAssignment,
    RAIDItem,
    Sprint,
    Stakeholder,
    WBSTask,
)
from app.schemas.pmo import (
    ActionDecisionCreate,
    ActionDecisionOut,
    CapacityPlanCreate,
    CapacityPlanOut,
    ProjectCharterCreate,
    ProjectCharterOut,
    ProjectClosureCreate,
    ProjectClosureOut,
    ProjectCreate,
    ProjectIntakeCreate,
    ProjectIntakeOut,
    ProjectOut,
    QualityUATCreate,
    QualityUATOut,
    RAIDItemCreate,
    RAIDItemOut,
)

router = APIRouter(prefix="/pmo", tags=["PMO & Delivery Operations"])

PMO_MANAGER_ROLES = {"director", "founder", "pmo", "delivery_head", "ciso", "soc_lead", "admin", "executive", "engineering"}
VALID_TASK_STATUSES = {"To Do", "In Progress", "Review", "Done"}


def _ensure_pmo_tables() -> None:
    with engine.begin() as conn:
        conn.execute(
            text(ensure_audit_ddl(
                """
                CREATE TABLE IF NOT EXISTS pmo_audit_logs (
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


_ensure_pmo_tables()


def _resolve_actor(request: Request, x_user_email: Optional[str] = Header(default=None, alias="X-User-Email")) -> dict:
    req_user = getattr(request.state, "user", None) if request is not None else None
    if isinstance(req_user, dict) and req_user.get("email"):
        role = str(req_user.get("role", "")).upper()
        return {**req_user, "is_internal": role not in {"CLIENT", "VENDOR"}}
    email = (x_user_email or "").strip().lower()
    if not email or email in ("varadi.vijay@asperion.in", "director@asperion.in", "admin@asperion.in"):
        return {"email": email or "varadi.vijay@asperion.in", "name": "Varadi Vijay", "role": "Director", "is_internal": True}
    if email == "pmo@asperion.in":
        return {"email": email, "name": "Vikram Desai", "role": "PMO", "is_internal": True}
    if email == "ciso@asperion.in":
        return {"email": email, "name": "Priya Nair", "role": "CISO", "is_internal": True}
    if email == "hr@asperion.in":
        return {"email": email, "name": "Ananya Rao", "role": "HR", "is_internal": True}
    if email == "finance@asperion.in":
        return {"email": email, "name": "Rohan Mehta", "role": "Finance", "is_internal": True}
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


def _require_pmo_manager(actor: dict) -> None:
    if not isinstance(actor, dict):
        return
    _require_internal_user(actor)
    if actor.get("role", "").lower() not in PMO_MANAGER_ROLES:
        raise HTTPException(
            status_code=403,
            detail="PMO & Delivery mutations require PMO, Director, CISO, or Admin permissions.",
        )


def _record_pmo_audit(db: Session, actor: dict, action: str, target: str, details: str) -> None:
    safe_actor = actor if isinstance(actor, dict) else {"name": "Vikram Desai", "role": "PMO"}
    db.execute(
        text(
            "INSERT INTO pmo_audit_logs (actor_name, actor_role, action, target, details, created_at) "
            "VALUES (:name, :role, :action, :target, :details, :now)"
        ),
        {
            "name": safe_actor.get("name", "System"),
            "role": safe_actor.get("role", "PMO"),
            "action": action,
            "target": target,
            "details": details,
            "now": datetime.utcnow(),
        },
    )


class TaskStatusUpdate(BaseModel):
    status: str  # To Do, In Progress, Review, Done


class WBSTaskUpdate(BaseModel):
    status: Optional[str] = None
    assigned_to: Optional[str] = None
    sprint_phase: Optional[str] = None
    estimated_hours: Optional[float] = None


class StatusPatch(BaseModel):
    status: str


class WBSTaskCreate(BaseModel):
    project_id: int
    wbs_code: str
    task_name: str
    owner: Optional[str] = "Developer"
    assigned_to: Optional[str] = None
    status: str = "To Do"
    planned_hours: Optional[float] = 16.0
    estimated_hours: Optional[float] = None
    actual_hours: float = 0.0
    sprint_phase: Optional[str] = "Sprint 1"
    sprint_id: Optional[int] = None


class SprintCreate(BaseModel):
    project_id: int
    sprint_name: str
    start_date: date
    end_date: date
    goal: Optional[str] = None
    committed_story_points: int = 40


class StakeholderCreate(BaseModel):
    project_id: int
    name: str
    organization: str = "Client"
    role_in_project: str
    influence_level: str = "High"
    interest_level: str = "High"
    communication_frequency: str = "Weekly Meeting"


@router.get("/projects", response_model=List[ProjectOut])
def list_projects(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(Project).order_by(Project.created_at.desc()).all()


@router.post("/projects", response_model=ProjectOut)
def create_project(
    proj_in: ProjectCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    code = proj_in.project_code.strip().upper()
    if not code or not proj_in.name.strip():
        raise HTTPException(status_code=400, detail="Project code and name are required.")
    if db.query(Project).filter(Project.project_code == code).first():
        raise HTTPException(status_code=400, detail=f"Project code '{code}' already exists.")
    payload = proj_in.model_dump()
    payload["project_code"] = code
    proj = Project(**payload)
    db.add(proj)
    _record_pmo_audit(db, actor, "CREATE_PROJECT", code, f"Created project '{proj.name}'.")
    db.commit()
    db.refresh(proj)
    return proj


@router.get("/tasks")
def list_wbs_tasks(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(WBSTask).all()


@router.post("/tasks")
def create_wbs_task(
    task_in: WBSTaskCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    data = task_in.model_dump()
    if not data["wbs_code"].strip() or not data["task_name"].strip():
        raise HTTPException(status_code=400, detail="WBS code and task name are required.")
    assigned = data.get("assigned_to") or data.get("owner") or "Developer"
    est_hours = data.get("estimated_hours") or data.get("planned_hours") or 8.0
    task = WBSTask(
        project_id=data["project_id"],
        wbs_code=data["wbs_code"].strip(),
        task_name=data["task_name"].strip(),
        assigned_to=assigned,
        sprint_phase=data.get("sprint_phase", "Sprint 1"),
        estimated_hours=float(est_hours),
        actual_hours=float(data.get("actual_hours", 0.0)),
        status=data.get("status", "To Do"),
        priority=data.get("priority", "Medium"),
    )
    db.add(task)
    _record_pmo_audit(db, actor, "CREATE_TASK", task.wbs_code, f"Added WBS task '{task.task_name}'.")
    db.commit()
    db.refresh(task)
    return task


@router.patch("/tasks/{task_id}/status")
def update_task_status(
    task_id: int,
    status_update: TaskStatusUpdate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    if status_update.status not in VALID_TASK_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid task status.")
    task = db.query(WBSTask).filter(WBSTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    task.status = status_update.status
    _record_pmo_audit(db, actor, "MOVE_TASK", task.wbs_code, f"Moved '{task.task_name}' to {task.status}.")
    db.commit()
    db.refresh(task)
    return task


@router.patch("/tasks/{task_id}")
def update_task_details(
    task_id: int,
    upd: WBSTaskUpdate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    task = db.query(WBSTask).filter(WBSTask.id == task_id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    if upd.status is not None:
        if upd.status not in VALID_TASK_STATUSES:
            raise HTTPException(status_code=400, detail="Invalid task status.")
        task.status = upd.status
    if upd.assigned_to is not None and upd.assigned_to.strip():
        task.assigned_to = upd.assigned_to.strip()
    if upd.sprint_phase is not None and upd.sprint_phase.strip():
        task.sprint_phase = upd.sprint_phase.strip()
    if upd.estimated_hours is not None and upd.estimated_hours > 0:
        task.estimated_hours = upd.estimated_hours
    _record_pmo_audit(db, actor, "UPDATE_TASK", task.wbs_code, f"Updated task '{task.task_name}' ({task.status}, {task.assigned_to}).")
    db.commit()
    db.refresh(task)
    return task


@router.get("/sprints")
def list_sprints(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(Sprint).all()


@router.post("/sprints")
def create_sprint(
    sprint_in: SprintCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    sprint = Sprint(**sprint_in.model_dump())
    db.add(sprint)
    _record_pmo_audit(db, actor, "CREATE_SPRINT", sprint.sprint_name, f"Created sprint '{sprint.sprint_name}'.")
    db.commit()
    db.refresh(sprint)
    return sprint


@router.get("/milestones")
def list_milestones(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(ProjectMilestone).all()


@router.get("/raid-items", response_model=List[RAIDItemOut])
def list_raid_items(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(RAIDItem).order_by(RAIDItem.created_at.desc()).all()


@router.post("/raid-items", response_model=RAIDItemOut)
def create_raid_item(
    raid_in: RAIDItemCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    raid = RAIDItem(**raid_in.model_dump())
    db.add(raid)
    _record_pmo_audit(db, actor, "CREATE_RAID", raid.item_type, f"Logged {raid.item_type}: '{raid.title}'.")
    db.commit()
    db.refresh(raid)
    return raid


@router.patch("/raid-items/{item_id}", response_model=RAIDItemOut)
def update_raid_status(
    item_id: int,
    upd: StatusPatch,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    item = db.query(RAIDItem).filter(RAIDItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="RAID item not found")
    item.status = upd.status
    _record_pmo_audit(db, actor, "UPDATE_RAID", f"RAID-{item.id}", f"Updated RAID '{item.title}' -> {upd.status}.")
    db.commit()
    db.refresh(item)
    return item


@router.get("/change-requests")
def list_change_requests(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(ChangeRequest).all()


@router.get("/raci")
def list_raci_assignments(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(RACIAssignment).all()


@router.get("/stakeholders")
def list_stakeholders(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(Stakeholder).all()


# 1. Stage-Gate 1: Project Intake & Strategic Business Case
@router.get("/intakes", response_model=List[ProjectIntakeOut])
def list_project_intakes(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(ProjectIntake).order_by(ProjectIntake.created_at.desc()).all()


@router.post("/intakes", response_model=ProjectIntakeOut)
def create_project_intake(
    intake_in: ProjectIntakeCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    code = intake_in.intake_code.strip().upper()
    if not code or not intake_in.project_name.strip():
        raise HTTPException(status_code=400, detail="Intake code and project name are required.")
    if intake_in.estimated_budget_inr < 0:
        raise HTTPException(status_code=400, detail="Estimated budget must be non-negative.")
    if db.query(ProjectIntake).filter(ProjectIntake.intake_code == code).first():
        raise HTTPException(status_code=400, detail=f"Intake code '{code}' already exists.")
    payload = intake_in.model_dump()
    payload["intake_code"] = code
    intake = ProjectIntake(**payload)
    db.add(intake)
    _record_pmo_audit(db, actor, "CREATE_INTAKE", code, f"Registered Stage-Gate 1 intake '{intake.project_name}'.")
    db.commit()
    db.refresh(intake)
    return intake


@router.patch("/intakes/{intake_id}/status", response_model=ProjectIntakeOut)
def update_intake_status(
    intake_id: int,
    upd: StatusPatch,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    intake = db.query(ProjectIntake).filter(ProjectIntake.id == intake_id).first()
    if not intake:
        raise HTTPException(status_code=404, detail="Project intake not found")
    intake.intake_status = upd.status
    if "approved" in upd.status.lower():
        intake.approval_date = date.today()
        intake.approved_by = actor.get("name", "Varadi Vijay")
    _record_pmo_audit(db, actor, "UPDATE_INTAKE", intake.intake_code, f"Updated intake '{intake.project_name}' -> {upd.status}.")
    db.commit()
    db.refresh(intake)
    return intake


@router.post("/intakes/{intake_id}/promote")
def promote_intake_to_charter(
    intake_id: int,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    """Promote Stage-Gate 1 Intake -> Active Project + Stage-Gate 2 Draft Charter."""
    _require_pmo_manager(actor)
    from datetime import timedelta

    intake = db.query(ProjectIntake).filter(ProjectIntake.id == intake_id).first()
    if not intake:
        raise HTTPException(status_code=404, detail="Project intake not found")

    intake.intake_status = "Approved to Charter"
    intake.approval_date = date.today()
    intake.approved_by = actor.get("name", "Varadi Vijay")

    base_code = intake.intake_code.replace("INTK", "PRJ")
    if base_code == intake.intake_code:
        base_code = f"PRJ-{intake.intake_code}"
    proj = db.query(Project).filter(Project.project_code == base_code).first()
    if not proj:
        start_dt = intake.target_start_date or date.today()
        proj = Project(
            project_code=base_code,
            name=intake.project_name,
            client_name=intake.client_or_internal or "Enterprise Client",
            project_type="Internal R&D" if "internal" in (intake.client_or_internal or "").lower() else "Client Delivery",
            sponsor=intake.sponsor or "Varadi Vijay",
            project_manager=actor.get("name", "PMO Lead"),
            start_date=start_dt,
            target_end_date=start_dt + timedelta(days=90),
            status="Planning",
            priority="High" if intake.strategic_fit in ("Critical", "High") else "Medium",
            budget_inr=float(intake.estimated_budget_inr or 0.0),
            estimated_effort_days=60.0,
        )
        db.add(proj)
        db.flush()

    charter = db.query(ProjectCharter).filter(ProjectCharter.project_id == proj.id).first()
    if not charter:
        charter_code = base_code.replace("PRJ", "CHTR")
        if charter_code == base_code:
            charter_code = f"CHTR-{proj.id}"
        if db.query(ProjectCharter).filter(ProjectCharter.charter_code == charter_code).first():
            charter_code = f"{charter_code}-{proj.id}"
        charter = ProjectCharter(
            project_id=proj.id,
            charter_code=charter_code,
            problem_statement=f"Business case from {intake.intake_code}: {intake.expected_value}",
            business_case=intake.expected_value,
            measurable_success_criteria="On-time Stage-Gate 3 sprint delivery, 100% UAT pass rate, budget variance <= 5%.",
            scope_included=f"Full delivery scope for {intake.project_name}.",
            scope_excluded="Unapproved Phase-2 enhancements outside baselined SOW.",
            signoff_status="In Review",
            signed_off_by=actor.get("name", "Varadi Vijay"),
        )
        db.add(charter)

    _record_pmo_audit(
        db,
        actor,
        "PROMOTE_INTAKE",
        intake.intake_code,
        f"Promoted '{intake.project_name}' to Project {proj.project_code} & Charter {charter.charter_code}.",
    )
    db.commit()
    db.refresh(intake)
    db.refresh(proj)
    db.refresh(charter)
    return {"status": "promoted", "intake": intake, "project_id": proj.id, "project_code": proj.project_code, "charter_code": charter.charter_code}


# 2. Stage-Gate 2: Charter Baseline & Scope Lock
@router.get("/charters", response_model=List[ProjectCharterOut])
def list_project_charters(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(ProjectCharter).all()


@router.post("/charters", response_model=ProjectCharterOut)
def create_project_charter(
    charter_in: ProjectCharterCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    code = charter_in.charter_code.strip().upper()
    if db.query(ProjectCharter).filter(ProjectCharter.project_id == charter_in.project_id).first():
        raise HTTPException(status_code=400, detail="Selected project already has a Charter. Baseline or view it in Stage-Gate 2.")
    if db.query(ProjectCharter).filter(ProjectCharter.charter_code == code).first():
        raise HTTPException(status_code=400, detail=f"Charter code '{code}' already exists.")
    payload = charter_in.model_dump()
    payload["charter_code"] = code
    charter = ProjectCharter(**payload)
    db.add(charter)
    _record_pmo_audit(db, actor, "CREATE_CHARTER", code, f"Created Stage-Gate 2 charter '{code}'.")
    db.commit()
    db.refresh(charter)
    return charter


class CharterSignoffPatch(BaseModel):
    signoff_status: str = "Approved & Baselined"


@router.patch("/charters/{charter_id}/signoff", response_model=ProjectCharterOut)
def signoff_project_charter(
    charter_id: int,
    upd: CharterSignoffPatch,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    charter = db.query(ProjectCharter).filter(ProjectCharter.id == charter_id).first()
    if not charter:
        raise HTTPException(status_code=404, detail="Project charter not found")
    charter.signoff_status = upd.signoff_status
    charter.signed_off_by = actor.get("name", "Varadi Vijay")
    charter.signoff_date = date.today()

    if "approved" in upd.signoff_status.lower() or "baselined" in upd.signoff_status.lower():
        proj = db.query(Project).filter(Project.id == charter.project_id).first()
        if proj and proj.status in ("Pipeline", "Planning"):
            proj.status = "In Progress"

    _record_pmo_audit(
        db,
        actor,
        "SIGNOFF_CHARTER",
        charter.charter_code,
        f"Charter '{charter.charter_code}' marked '{charter.signoff_status}'.",
    )
    db.commit()
    db.refresh(charter)
    return charter


# 3. Action Items & Decision Log (SteerCo Cadence)
@router.get("/actions-decisions", response_model=List[ActionDecisionOut])
def list_actions_and_decisions(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(ActionDecisionItem).order_by(ActionDecisionItem.created_at.desc()).all()


@router.post("/actions-decisions", response_model=ActionDecisionOut)
def create_action_decision_item(
    ad_in: ActionDecisionCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    if not ad_in.title_or_decision.strip():
        raise HTTPException(status_code=400, detail="Action/decision summary is required.")
    item = ActionDecisionItem(**ad_in.model_dump())
    db.add(item)
    _record_pmo_audit(db, actor, "LOG_STEERCO", item.item_type, f"Recorded SteerCo {item.item_type}: '{item.title_or_decision}'.")
    db.commit()
    db.refresh(item)
    return item


@router.patch("/actions-decisions/{item_id}", response_model=ActionDecisionOut)
def update_action_decision_status(
    item_id: int,
    upd: StatusPatch,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    item = db.query(ActionDecisionItem).filter(ActionDecisionItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="SteerCo item not found")
    item.status = upd.status
    _record_pmo_audit(db, actor, "UPDATE_STEERCO", f"SC-{item.id}", f"Updated '{item.title_or_decision}' -> {upd.status}.")
    db.commit()
    db.refresh(item)
    return item


# 4. Resource Capacity & Skills Allocation Plan
@router.get("/capacity-plan", response_model=List[CapacityPlanOut])
def list_capacity_plan_items(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(CapacityPlanItem).all()


@router.post("/capacity-plan", response_model=CapacityPlanOut)
def create_capacity_plan_item(
    cap_in: CapacityPlanCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    data = cap_in.model_dump()
    req = float(data.get("required_hours", 80.0))
    avail = float(data.get("available_hours", 80.0))
    util = round((req / avail * 100.0), 1) if avail > 0 else 100.0
    var = round(avail - req, 1)
    status = "Balanced"
    if util > 105.0:
        status = "Constrained / Overallocated"
    elif util < 90.0:
        status = "Surplus Capacity"

    item = CapacityPlanItem(
        project_id=data["project_id"],
        role_title=data["role_title"],
        person_or_vendor=data["person_or_vendor"],
        skill_area=data["skill_area"],
        required_hours=req,
        available_hours=avail,
        utilization_pct=util,
        variance_hours=var,
        status=status,
    )
    db.add(item)
    _record_pmo_audit(db, actor, "CREATE_CAPACITY", item.role_title, f"Added capacity plan for {item.person_or_vendor} ({util}%).")
    db.commit()
    db.refresh(item)
    return item


# 5. Quality Assurance & User Acceptance Testing (UAT)
@router.get("/quality-uat", response_model=List[QualityUATOut])
def list_quality_uat_items(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(QualityUATItem).all()


@router.post("/quality-uat", response_model=QualityUATOut)
def create_quality_uat_item(
    uat_in: QualityUATCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    item = QualityUATItem(**uat_in.model_dump())
    db.add(item)
    _record_pmo_audit(db, actor, "CREATE_UAT", item.deliverable_name, f"Logged UAT '{item.deliverable_name}'.")
    db.commit()
    db.refresh(item)
    return item


@router.patch("/quality-uat/{item_id}", response_model=QualityUATOut)
def update_quality_uat_status(
    item_id: int,
    upd: StatusPatch,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    item = db.query(QualityUATItem).filter(QualityUATItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="UAT record not found")
    item.status = upd.status
    _record_pmo_audit(db, actor, "UPDATE_UAT", item.deliverable_name, f"Updated UAT '{item.deliverable_name}' -> {upd.status}.")
    db.commit()
    db.refresh(item)
    return item


# 6. Stage-Gate 5: Project Closure, Lessons Learned & Handover
@router.get("/closures", response_model=List[ProjectClosureOut])
def list_project_closures(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(ProjectClosureItem).all()


@router.post("/closures", response_model=ProjectClosureOut)
def create_project_closure(
    close_in: ProjectClosureCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_pmo_manager(actor)
    item = ProjectClosureItem(**close_in.model_dump())
    db.add(item)
    proj = db.query(Project).filter(Project.id == item.project_id).first()
    if proj:
        proj.status = "Closed"
    _record_pmo_audit(db, actor, "CREATE_CLOSURE", item.closure_area, f"Recorded Stage-Gate 5 closure '{item.closure_area}'.")
    db.commit()
    db.refresh(item)
    return item


# 7. Comprehensive PMO Stage-Gate Health, Sprint Velocity & Audit Logs
@router.get("/governance-overview")
def get_pmo_governance_overview(
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    projects = db.query(Project).all()
    intakes = db.query(ProjectIntake).all()
    charters = db.query(ProjectCharter).all()
    actions = db.query(ActionDecisionItem).all()
    capacity = db.query(CapacityPlanItem).all()
    uats = db.query(QualityUATItem).all()
    closures = db.query(ProjectClosureItem).all()
    raids = db.query(RAIDItem).all()
    crs = db.query(ChangeRequest).all()
    sprints = db.query(Sprint).all()
    wbs_tasks = db.query(WBSTask).all()

    active_risks = sum(1 for r in raids if r.item_type == "Risk" and r.status == "Open")
    active_issues = sum(1 for r in raids if r.item_type == "Issue" and r.status == "Open")
    overallocated_resources = sum(1 for c in capacity if "Constrained" in c.status)
    passed_uats = sum(1 for u in uats if "Passed" in u.status)
    approved_intakes = sum(1 for i in intakes if "approved" in (i.intake_status or "").lower())
    baselined_charters = sum(1 for c in charters if "baselined" in (c.signoff_status or "").lower() or "approved" in (c.signoff_status or "").lower())
    tasks_done = sum(1 for t in wbs_tasks if t.status == "Done")

    committed_sp = sum((s.committed_story_points or 0) for s in sprints)
    completed_sp = sum((s.completed_story_points or 0) for s in sprints)
    burn_up_pct = round((completed_sp / committed_sp) * 100.0, 1) if committed_sp > 0 else None

    return {
        "status": "success",
        "stage_gates": {
            "gate_1_intakes": len(intakes),
            "gate_1_approved": approved_intakes,
            "gate_2_charters_baselined": len(charters),
            "gate_2_signed_off": baselined_charters,
            "gate_3_active_projects": len(projects),
            "gate_4_uat_deliverables": len(uats),
            "gate_4_uat_passed": passed_uats,
            "gate_5_closures_completed": len(closures),
        },
        "velocity": {
            "committed_story_points": committed_sp,
            "completed_story_points": completed_sp,
            "burn_up_pct": burn_up_pct,
            "sprint_count": len(sprints),
            "tasks_total": len(wbs_tasks),
            "tasks_done": tasks_done,
        },
        "governance_metrics": {
            "total_open_actions": sum(1 for a in actions if a.item_type == "Action" and a.status == "Open"),
            "steerco_decisions_logged": sum(1 for a in actions if a.item_type == "Decision"),
            "open_risks": active_risks,
            "open_issues": active_issues,
            "resource_bottlenecks": overallocated_resources,
            "uat_pass_rate_pct": round((passed_uats / len(uats) * 100.0), 1) if uats else None,
            "change_requests_logged": len(crs),
        },
    }


@router.get("/audit-logs")
def list_pmo_audit_logs(
    limit: int = Query(25, ge=1, le=200),
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    rows = db.execute(
        text("SELECT id, actor_name, actor_role, action, target, details, created_at FROM pmo_audit_logs ORDER BY id DESC LIMIT :limit"),
        {"limit": limit},
    ).fetchall()
    return [
        {"id": r[0], "actor_name": r[1], "actor_role": r[2], "action": r[3], "target": r[4], "details": r[5], "created_at": r[6]}
        for r in rows
    ]
