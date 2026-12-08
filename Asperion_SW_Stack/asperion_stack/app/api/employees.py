"""
Asperion Enterprise OS — Unified Dynamic Employee Profile & Directory API.
Reuses existing UserAccount, Employee, Department, DepartmentMember, AttendanceRecord,
LeaveRecord, SalaryStructure, PayrollRecord, ITAsset, EmployeeTrainingEnrollment,
Project, WBSTask, InternalTicket, SystemNotification, and OrganizationAuditLog models.
"""
from datetime import date, datetime
import json
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.attendance import AttendanceRecord
from app.models.auth import UserAccount
from app.models.hrms import Department, Employee, LeaveRecord, PayrollRecord, SalaryStructure
from app.models.infrastructure import ITAsset
from app.models.organization import DepartmentMember, OrganizationAuditLog
from app.models.pmo import Project, WBSTask
from app.models.ticketing_notifications import InternalTicket, SystemNotification
from app.models.training import EmployeeTrainingEnrollment

router = APIRouter(prefix="/employees", tags=["Employee Profiles"])


class EmployeeCreateIn(BaseModel):
    emp_code: Optional[str] = None
    full_name: str
    official_email: str
    personal_email: Optional[str] = None
    phone: Optional[str] = None
    designation: str
    department: str
    employment_type: str = "Full-Time"
    date_of_joining: Optional[date] = None
    reporting_manager: Optional[str] = None
    work_location: Optional[str] = "Bangalore"
    employment_status: str = "Active"
    residential_address: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None


class EmployeeUpdateIn(BaseModel):
    full_name: Optional[str] = None
    personal_email: Optional[str] = None
    phone: Optional[str] = None
    designation: Optional[str] = None
    department: Optional[str] = None
    employment_type: Optional[str] = None
    reporting_manager: Optional[str] = None
    work_location: Optional[str] = None
    employment_status: Optional[str] = None
    residential_address: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    blood_group: Optional[str] = None
    avatar_url: Optional[str] = None


def _actor(request: Request) -> Dict[str, Any]:
    user = getattr(request.state, "user", None)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required.")
    return user


def _reject_external(actor: Dict[str, Any]) -> None:
    if str(actor.get("role", "")).upper() in ("CLIENT", "VENDOR"):
        raise HTTPException(
            status_code=403,
            detail="External Client and Vendor accounts cannot access internal employee records.",
        )


def _actor_capabilities(db: Session, actor: Dict[str, Any]) -> Dict[str, Any]:
    role = str(actor.get("role", "")).upper().strip()
    mperms = actor.get("module_permissions") or {}
    hrms_cfg = mperms.get("hrms", {})
    hrms_actions = set(hrms_cfg.get("actions", []))
    fin_cfg = mperms.get("finance", {})
    fin_actions = set(fin_cfg.get("actions", []))

    is_super = role == "DIRECTOR"
    is_hr_admin = is_super or role == "HR_HEAD" or bool(hrms_actions & {"create", "edit", "manage", "approve"})
    can_view_all_hr = is_super or role == "HR_HEAD" or ("view" in hrms_actions and hrms_cfg.get("scope") in ("ORGANIZATION", "GLOBAL"))
    can_view_comp = is_super or role in ("HR_HEAD", "FINANCE_HEAD") or bool(fin_actions & {"approve", "manage"})

    head_memberships = (
        db.query(DepartmentMember)
        .filter(
            DepartmentMember.user_uid == actor.get("user_uid"),
            DepartmentMember.department_role.in_(["HEAD", "ADMIN", "MANAGER"]),
        )
        .all()
    )
    managed_dept_ids = [m.department_id for m in head_memberships]
    managed_depts = (
        db.query(Department).filter(Department.id.in_(managed_dept_ids), Department.is_active == True).all()
        if managed_dept_ids
        else []
    )
    managed_dept_names = {d.name for d in managed_depts}
    if role in ("FINANCE_HEAD", "DELIVERY_HEAD", "SOC_LEAD", "HR_HEAD") and actor.get("department"):
        managed_dept_names.add(str(actor.get("department")))

    is_dept_head = bool(managed_dept_ids) or role in ("FINANCE_HEAD", "DELIVERY_HEAD", "SOC_LEAD", "HR_HEAD")
    return {
        "role": role,
        "is_super_admin": is_super,
        "is_hr_admin": is_hr_admin,
        "can_view_all_hr": can_view_all_hr,
        "can_view_comp": can_view_comp,
        "is_dept_head": is_dept_head,
        "managed_dept_ids": managed_dept_ids,
        "managed_dept_names": managed_dept_names,
    }


def _find_employee_for_user(db: Session, user: UserAccount) -> Optional[Employee]:
    emp = db.query(Employee).filter(Employee.official_email == user.email).first()
    if emp:
        return emp
    scope = (user.tenant_scope or "").strip()
    if scope and scope.upper() not in ("ALL", "INTERNAL"):
        emp = db.query(Employee).filter(Employee.emp_code == scope).first()
        if emp:
            return emp
    return db.query(Employee).filter(Employee.emp_code == user.user_uid).first()


def _resolve_target(
    db: Session,
    identifier: str,
) -> tuple[Optional[Employee], Optional[UserAccount]]:
    ident = identifier.strip()
    emp = None
    if ident.isdigit():
        emp = db.query(Employee).filter(Employee.id == int(ident)).first()
    if not emp:
        emp = db.query(Employee).filter(
            or_(Employee.emp_code == ident, Employee.official_email == ident)
        ).first()

    user = db.query(UserAccount).filter(
        or_(
            UserAccount.user_uid == ident,
            UserAccount.email == ident,
            UserAccount.tenant_scope == ident,
        )
    ).first()

    if emp and not user:
        user = db.query(UserAccount).filter(
            or_(
                UserAccount.email == emp.official_email,
                UserAccount.tenant_scope == emp.emp_code,
            )
        ).first()
    if user and not emp:
        emp = _find_employee_for_user(db, user)

    return emp, user


def _target_department_names_and_ids(
    db: Session,
    emp: Optional[Employee],
    user: Optional[UserAccount],
) -> tuple[set[str], set[int]]:
    names: set[str] = set()
    ids: set[int] = set()
    if emp and emp.department:
        names.add(emp.department)
    if user:
        if user.department:
            names.add(user.department)
        mems = db.query(DepartmentMember).filter(DepartmentMember.user_uid == user.user_uid).all()
        for m in mems:
            ids.add(m.department_id)
        if ids:
            for d in db.query(Department).filter(Department.id.in_(ids)).all():
                names.add(d.name)
    return names, ids


def _build_profile_payload(
    db: Session,
    emp: Optional[Employee],
    user: Optional[UserAccount],
    include_sensitive: bool,
    include_dashboard: bool = True,
) -> Dict[str, Any]:
    email = (user.email if user else None) or (emp.official_email if emp else None)
    alt_email = emp.official_email if emp else None
    emails = [e for e in {email, alt_email} if e]

    full_name = (user.name if user else None) or (emp.full_name if emp else "Unknown")
    emp_code = (emp.emp_code if emp else None) or (user.user_uid if user else None)
    department = (user.department if user and user.department else None) or (emp.department if emp else None)
    designation = (emp.designation if emp else None) or (user.title if user else None)

    reporting_manager = emp.reporting_manager if emp and emp.reporting_manager else None
    if not reporting_manager and department:
        dept_obj = db.query(Department).filter(Department.name == department).first()
        if dept_obj and dept_obj.head_name and dept_obj.head_name != full_name:
            reporting_manager = dept_obj.head_name

    profile: Dict[str, Any] = {
        "employee_id": emp_code,
        "emp_db_id": emp.id if emp else None,
        "user_uid": user.user_uid if user else None,
        "full_name": full_name,
        "official_email": email,
        "personal_email": emp.personal_email if emp and include_sensitive else None,
        "phone": emp.phone if emp else None,
        "designation": designation,
        "department": department,
        "reporting_manager": reporting_manager,
        "employment_type": emp.employment_type if emp else ("Full-Time" if user else None),
        "employment_status": (
            emp.employment_status
            if emp
            else ("Active" if (user and user.is_active) else "Inactive" if user else None)
        ),
        "work_location": emp.work_location if emp else None,
        "work_location_type": emp.work_location_type if emp else None,
        "date_of_joining": str(emp.date_of_joining) if emp and emp.date_of_joining else (
            user.created_at.date().isoformat() if user and user.created_at else None
        ),
        "probation_status": emp.probation_status if emp else None,
        "avatar_url": user.avatar_url if user else None,
        "role": user.role if user else "EMPLOYEE",
        "blood_group": emp.blood_group if emp and include_sensitive else None,
        "emergency_contact_name": emp.emergency_contact_name if emp and include_sensitive else None,
        "emergency_contact_phone": emp.emergency_contact_phone if emp and include_sensitive else None,
        "residential_address": emp.residential_address if emp and include_sensitive else None,
        "has_employee_record": emp is not None,
    }

    if include_sensitive and emp:
        sal = emp.salary_structure
        payroll_rows = (
            db.query(PayrollRecord)
            .filter(PayrollRecord.employee_id == emp.id)
            .order_by(PayrollRecord.created_at.desc())
            .limit(12)
            .all()
        )
        profile["statutory"] = {
            "pan_number": emp.pan_number,
            "aadhaar_number": emp.aadhaar_number,
            "uan_number": emp.uan_number,
            "esic_number": emp.esic_number,
            "bank_name": emp.bank_name,
            "bank_account_number": emp.bank_account_number,
            "bank_ifsc": emp.bank_ifsc,
        }
        profile["compensation"] = (
            {
                "annual_ctc": sal.annual_ctc,
                "monthly_ctc": sal.monthly_ctc,
                "basic_salary": sal.basic_salary,
                "hra": sal.hra,
                "special_allowance": sal.special_allowance,
                "gross_salary": sal.gross_salary,
                "employer_pf": sal.employer_pf,
                "employee_pf": sal.employee_pf,
                "professional_tax": sal.professional_tax,
                "estimated_tds": sal.estimated_tds,
                "total_deductions": sal.total_deductions,
                "net_in_hand": sal.net_in_hand,
                "effective_from": str(sal.effective_from),
            }
            if sal
            else None
        )
        profile["payroll_records"] = [
            {
                "id": p.id,
                "payroll_cycle": p.payroll_cycle,
                "payable_days": p.payable_days,
                "earned_gross": p.earned_gross,
                "net_paid": p.net_salary,
                "status": p.payment_status,
            }
            for p in payroll_rows
        ]
    else:
        profile["statutory"] = None
        profile["compensation"] = None
        profile["payroll_records"] = []

    if not include_dashboard:
        return {"profile": profile}

    # Attendance (only real records for this employee)
    att_rows = (
        db.query(AttendanceRecord)
        .filter(AttendanceRecord.employee_id == emp.id)
        .order_by(AttendanceRecord.attendance_date.desc())
        .limit(30)
        .all()
        if emp
        else []
    )
    today_str = str(date.today())
    today_rec = next((a for a in att_rows if str(a.attendance_date) == today_str), None)
    month_prefix = today_str[:7]
    month_rows = [a for a in att_rows if str(a.attendance_date).startswith(month_prefix)]
    present_month = sum(1 for a in month_rows if a.status in ("Present", "Late Mark", "Regularized"))
    avg_hrs = (
        round(sum(a.effective_work_hours or 0.0 for a in att_rows) / len(att_rows), 1)
        if att_rows
        else None
    )

    # Leaves
    leave_rows = (
        db.query(LeaveRecord)
        .filter(LeaveRecord.employee_id == emp.id)
        .order_by(LeaveRecord.created_at.desc())
        .limit(20)
        .all()
        if emp
        else []
    )
    leave_balance = None
    if emp:
        el_used = sum(l.total_days or 0 for l in leave_rows if "earn" in (l.leave_type or "").lower() and l.status == "Approved")
        cl_used = sum(l.total_days or 0 for l in leave_rows if "casual" in (l.leave_type or "").lower() and l.status == "Approved")
        sl_used = sum(l.total_days or 0 for l in leave_rows if "sick" in (l.leave_type or "").lower() and l.status == "Approved")
        leave_balance = {
            "earned_leave_remaining": max(0, 18 - el_used),
            "casual_leave_remaining": max(0, 12 - cl_used),
            "sick_leave_remaining": max(0, 12 - sl_used),
        }

    # Tasks & Projects
    task_filters = [WBSTask.assigned_to == full_name]
    if emp_code:
        task_filters.append(WBSTask.assigned_to == emp_code)
    for em in emails:
        task_filters.append(WBSTask.assigned_to == em)
    tasks = db.query(WBSTask).filter(or_(*task_filters)).limit(15).all()
    proj_ids = {t.project_id for t in tasks if t.project_id}
    projects_q = db.query(Project).filter(
        or_(
            Project.project_manager == full_name,
            Project.technical_lead == full_name,
            Project.sponsor == full_name,
            Project.id.in_(proj_ids) if proj_ids else False,
        )
    )
    projects = projects_q.limit(12).all()

    # Training
    enrollments = (
        db.query(EmployeeTrainingEnrollment)
        .filter(EmployeeTrainingEnrollment.employee_email.in_(emails))
        .all()
        if emails
        else []
    )

    # IT Assets
    assets = (
        db.query(ITAsset)
        .filter(ITAsset.assigned_to_email.in_(emails))
        .all()
        if emails
        else []
    )

    # Tickets
    tickets = (
        db.query(InternalTicket)
        .filter(InternalTicket.requester_email.in_(emails))
        .order_by(InternalTicket.created_at.desc())
        .limit(10)
        .all()
        if emails
        else []
    )

    # Notifications
    role_val = user.role if user else "EMPLOYEE"
    notifications = (
        db.query(SystemNotification)
        .filter(or_(SystemNotification.target_role == "ALL", SystemNotification.target_role == role_val))
        .order_by(SystemNotification.created_at.desc())
        .limit(10)
        .all()
    )

    return {
        "profile": profile,
        "attendance": {
            "today": (
                {
                    "date": str(today_rec.attendance_date),
                    "status": today_rec.status,
                    "clock_in": str(today_rec.clock_in_time) if getattr(today_rec, "clock_in_time", None) else None,
                    "clock_out": str(today_rec.clock_out_time) if getattr(today_rec, "clock_out_time", None) else None,
                    "hours": today_rec.effective_work_hours,
                }
                if today_rec
                else None
            ),
            "present_this_month": present_month,
            "monthly_records_count": len(month_rows),
            "avg_hours": avg_hrs,
            "recent": [
                {
                    "id": a.id,
                    "date": str(a.attendance_date),
                    "status": a.status,
                    "hours": a.effective_work_hours,
                    "geofence_verified": bool(getattr(a, "geofence_verified", False)),
                }
                for a in att_rows[:12]
            ],
        },
        "leaves": {
            "balance": leave_balance,
            "requests": [
                {
                    "id": l.id,
                    "leave_type": l.leave_type,
                    "start_date": str(l.start_date),
                    "end_date": str(l.end_date),
                    "total_days": l.total_days,
                    "status": l.status,
                    "reason": l.reason,
                }
                for l in leave_rows
            ],
        },
        "tasks": [
            {
                "id": t.id,
                "wbs_code": t.wbs_code,
                "task_name": t.task_name,
                "status": t.status,
                "priority": t.priority,
                "due_date": str(t.due_date) if t.due_date else None,
            }
            for t in tasks
        ],
        "projects": [
            {
                "id": p.id,
                "project_code": p.project_code,
                "name": p.name,
                "status": p.status,
                "priority": p.priority,
                "client_name": p.client_name,
            }
            for p in projects
        ],
        "training": {
            "total_enrollments": len(enrollments),
            "completed": sum(1 for e in enrollments if (e.status or "").lower() == "completed"),
            "hours_spent": round(sum(e.hours_spent or 0.0 for e in enrollments), 1),
            "items": [
                {
                    "id": e.id,
                    "module_title": e.module.title if e.module else "Training Module",
                    "status": e.status,
                    "score_pct": e.score_pct,
                    "hours_spent": e.hours_spent,
                    "certificate_id": e.certificate_id,
                }
                for e in enrollments
            ],
        },
        "assets": [
            {
                "id": a.id,
                "asset_tag": getattr(a, "asset_tag", None) or getattr(a, "asset_code", None),
                "name": getattr(a, "asset_name", None) or getattr(a, "hostname", None) or getattr(a, "device_type", "IT Asset"),
                "category": getattr(a, "asset_type", None) or getattr(a, "category", None),
                "status": getattr(a, "status", None),
            }
            for a in assets
        ],
        "tickets": [
            {
                "id": t.id,
                "ticket_number": t.ticket_number,
                "subject": t.subject,
                "status": t.status,
                "priority": t.priority,
                "created_at": t.created_at.isoformat() if t.created_at else None,
            }
            for t in tickets
        ],
        "notifications": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "severity": n.severity,
                "module_source": n.module_source,
                "created_at": n.created_at.isoformat() if n.created_at else None,
            }
            for n in notifications
        ],
    }


@router.get("/me")
def get_my_employee_profile(request: Request, db: Session = Depends(get_db)):
    actor = _actor(request)
    _reject_external(actor)
    user = db.query(UserAccount).filter(UserAccount.user_uid == actor.get("user_uid")).first()
    if not user:
        raise HTTPException(status_code=404, detail="Authenticated user account not found.")
    emp = _find_employee_for_user(db, user)
    caps = _actor_capabilities(db, actor)
    payload = _build_profile_payload(db, emp, user, include_sensitive=True, include_dashboard=True)
    payload["capabilities"] = {
        "role": caps["role"],
        "is_super_admin": caps["is_super_admin"],
        "is_hr_admin": caps["is_hr_admin"],
        "is_dept_head": caps["is_dept_head"],
        "can_view_directory": caps["can_view_all_hr"] or caps["is_dept_head"],
        "can_manage_employees": caps["is_hr_admin"],
        "can_view_compensation": caps["can_view_comp"],
        "managed_departments": sorted(caps["managed_dept_names"]),
    }
    return payload


@router.get("")
def list_employees(
    request: Request,
    search: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    designation: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    actor = _actor(request)
    _reject_external(actor)
    caps = _actor_capabilities(db, actor)
    if not (caps["can_view_all_hr"] or caps["is_dept_head"]):
        raise HTTPException(status_code=403, detail="Insufficient permissions to view employee directory.")

    all_emps = db.query(Employee).order_by(Employee.id.asc()).all()
    internal_users = (
        db.query(UserAccount)
        .filter(UserAccount.role.notin_(["CLIENT", "VENDOR"]))
        .order_by(UserAccount.id.asc())
        .all()
    )

    user_by_email = {u.email.lower(): u for u in internal_users if u.email}
    user_by_scope = {
        u.tenant_scope.upper(): u
        for u in internal_users
        if u.tenant_scope and u.tenant_scope.upper() not in ("ALL", "INTERNAL")
    }
    matched_user_uids: set[str] = set()
    records: List[Dict[str, Any]] = []

    def _matches_dept_scope(dept_name: Optional[str], user_obj: Optional[UserAccount]) -> bool:
        if caps["can_view_all_hr"]:
            return True
        names, ids = _target_department_names_and_ids(db, None, user_obj)
        if dept_name:
            names.add(dept_name)
        return bool(names & caps["managed_dept_names"]) or bool(ids & set(caps["managed_dept_ids"]))

    for emp in all_emps:
        u = user_by_email.get((emp.official_email or "").lower()) or user_by_scope.get((emp.emp_code or "").upper())
        if u:
            matched_user_uids.add(u.user_uid)
        if not _matches_dept_scope(emp.department, u):
            continue
        dept_val = (u.department if u and u.department else None) or emp.department
        records.append({
            "employee_id": emp.emp_code,
            "emp_db_id": emp.id,
            "user_uid": u.user_uid if u else None,
            "full_name": (u.name if u else None) or emp.full_name,
            "official_email": (u.email if u else None) or emp.official_email,
            "designation": emp.designation,
            "department": dept_val,
            "reporting_manager": emp.reporting_manager,
            "employment_type": emp.employment_type,
            "employment_status": emp.employment_status,
            "work_location": emp.work_location,
            "date_of_joining": str(emp.date_of_joining) if emp.date_of_joining else None,
            "role": u.role if u else "EMPLOYEE",
            "has_employee_record": True,
        })

    for u in internal_users:
        if u.user_uid in matched_user_uids:
            continue
        if not _matches_dept_scope(u.department, u):
            continue
        records.append({
            "employee_id": u.user_uid,
            "emp_db_id": None,
            "user_uid": u.user_uid,
            "full_name": u.name,
            "official_email": u.email,
            "designation": u.title,
            "department": u.department,
            "reporting_manager": None,
            "employment_type": "Full-Time",
            "employment_status": "Active" if u.is_active else "Inactive",
            "work_location": None,
            "date_of_joining": u.created_at.date().isoformat() if u.created_at else None,
            "role": u.role,
            "has_employee_record": False,
        })

    if search and search.strip():
        q = search.strip().lower()
        records = [
            r for r in records
            if q in (r["full_name"] or "").lower()
            or q in (r["official_email"] or "").lower()
            or q in (r["employee_id"] or "").lower()
            or q in (r["designation"] or "").lower()
            or q in (r["department"] or "").lower()
        ]
    if department and department.strip():
        d_q = department.strip().lower()
        records = [r for r in records if (r["department"] or "").lower() == d_q]
    if designation and designation.strip():
        des_q = designation.strip().lower()
        records = [r for r in records if des_q in (r["designation"] or "").lower()]
    if status and status.strip():
        st_q = status.strip().lower()
        records = [r for r in records if (r["employment_status"] or "").lower() == st_q]

    return records


@router.get("/{employee_id}")
def get_employee_profile(employee_id: str, request: Request, db: Session = Depends(get_db)):
    actor = _actor(request)
    _reject_external(actor)
    caps = _actor_capabilities(db, actor)
    emp, user = _resolve_target(db, employee_id)
    if not emp and not user:
        raise HTTPException(status_code=404, detail="Employee profile not found.")
    if user and str(user.role).upper() in ("CLIENT", "VENDOR"):
        raise HTTPException(status_code=403, detail="External accounts are not internal employees.")

    is_self = bool(
        (user and user.user_uid == actor.get("user_uid"))
        or (emp and emp.official_email == actor.get("email"))
        or (emp and actor.get("tenant_scope") and emp.emp_code == actor.get("tenant_scope"))
    )
    if not is_self and not caps["can_view_all_hr"]:
        if caps["is_dept_head"]:
            names, ids = _target_department_names_and_ids(db, emp, user)
            if not (names & caps["managed_dept_names"]) and not (ids & set(caps["managed_dept_ids"])):
                raise HTTPException(status_code=403, detail="Employee is outside your authorized department.")
        else:
            raise HTTPException(status_code=403, detail="Access denied to another employee's profile.")

    include_sensitive = is_self or caps["is_hr_admin"] or caps["can_view_comp"]
    return _build_profile_payload(db, emp, user, include_sensitive=include_sensitive, include_dashboard=True)


@router.post("", status_code=201)
def create_employee_record(body: EmployeeCreateIn, request: Request, db: Session = Depends(get_db)):
    actor = _actor(request)
    _reject_external(actor)
    caps = _actor_capabilities(db, actor)
    if not caps["is_hr_admin"]:
        raise HTTPException(status_code=403, detail="Only HR / Super Admin can create employee records.")

    email = body.official_email.strip().lower()
    if db.query(Employee).filter(Employee.official_email == email).first():
        raise HTTPException(status_code=400, detail="Employee with this official email already exists.")

    code = (body.emp_code or "").strip().upper()
    if not code:
        count = db.query(Employee).count() + 1
        code = f"ADT-EMP-{count:03d}"
        while db.query(Employee).filter(Employee.emp_code == code).first():
            count += 1
            code = f"ADT-EMP-{count:03d}"

    emp = Employee(
        emp_code=code,
        full_name=body.full_name.strip(),
        official_email=email,
        personal_email=body.personal_email,
        phone=body.phone,
        designation=body.designation.strip(),
        department=body.department.strip(),
        employment_type=body.employment_type,
        date_of_joining=body.date_of_joining or date.today(),
        reporting_manager=body.reporting_manager,
        work_location=body.work_location or "Bangalore",
        employment_status=body.employment_status,
        residential_address=body.residential_address,
        emergency_contact_name=body.emergency_contact_name,
        emergency_contact_phone=body.emergency_contact_phone,
    )
    db.add(emp)

    # Sync matching UserAccount if exists
    user = db.query(UserAccount).filter(UserAccount.email == email).first()
    if user:
        user.name = emp.full_name
        user.department = emp.department
        user.title = emp.designation
        user.tenant_scope = emp.emp_code

    db.add(
        OrganizationAuditLog(
            actor_user_uid=actor.get("user_uid", "UNKNOWN"),
            actor_email=actor.get("email", "unknown@asperion.in"),
            actor_role=actor.get("role", "UNKNOWN"),
            action="CREATE_EMPLOYEE",
            target_type="EMPLOYEE",
            target_id=code,
            previous_value=None,
            new_value=json.dumps({"full_name": emp.full_name, "department": emp.department, "designation": emp.designation}),
        )
    )
    db.commit()
    db.refresh(emp)
    return _build_profile_payload(db, emp, user, include_sensitive=True, include_dashboard=False)


@router.put("/{employee_id}")
def update_employee_profile(employee_id: str, body: EmployeeUpdateIn, request: Request, db: Session = Depends(get_db)):
    actor = _actor(request)
    _reject_external(actor)
    caps = _actor_capabilities(db, actor)
    emp, user = _resolve_target(db, employee_id)
    if not emp and not user:
        raise HTTPException(status_code=404, detail="Employee profile not found.")

    is_self = bool(
        (user and user.user_uid == actor.get("user_uid"))
        or (emp and emp.official_email == actor.get("email"))
        or (emp and actor.get("tenant_scope") and emp.emp_code == actor.get("tenant_scope"))
    )
    privileged_fields = any(
        getattr(body, f) is not None
        for f in ("full_name", "designation", "department", "employment_type", "reporting_manager", "work_location", "employment_status")
    )
    if not caps["is_hr_admin"]:
        if not is_self or privileged_fields:
            raise HTTPException(status_code=403, detail="Only HR / Super Admin can modify employment or another user's profile.")

    prev_state = {
        "full_name": (user.name if user else None) or (emp.full_name if emp else None),
        "department": (user.department if user else None) or (emp.department if emp else None),
        "designation": (emp.designation if emp else None) or (user.title if user else None),
        "employment_status": emp.employment_status if emp else None,
        "reporting_manager": emp.reporting_manager if emp else None,
    }

    if emp:
        for field in (
            "full_name",
            "personal_email",
            "phone",
            "designation",
            "department",
            "employment_type",
            "reporting_manager",
            "work_location",
            "employment_status",
            "residential_address",
            "emergency_contact_name",
            "emergency_contact_phone",
            "blood_group",
        ):
            val = getattr(body, field)
            if val is not None:
                setattr(emp, field, val)

    if user:
        if body.full_name is not None:
            user.name = body.full_name.strip()
        if body.designation is not None:
            user.title = body.designation.strip()
        if body.department is not None:
            user.department = body.department.strip()
            dept_obj = db.query(Department).filter(Department.name == user.department).first()
            if dept_obj:
                existing_mem = (
                    db.query(DepartmentMember)
                    .filter(DepartmentMember.department_id == dept_obj.id, DepartmentMember.user_uid == user.user_uid)
                    .first()
                )
                if not existing_mem:
                    db.add(
                        DepartmentMember(
                            department_id=dept_obj.id,
                            user_uid=user.user_uid,
                            user_email=user.email,
                            department_role="MEMBER",
                            assigned_by=actor.get("email"),
                        )
                    )
        if body.avatar_url is not None:
            user.avatar_url = body.avatar_url
        if body.employment_status is not None:
            user.is_active = body.employment_status.strip().lower() in ("active", "on notice")
        user.updated_at = datetime.utcnow()

    target_id = (emp.emp_code if emp else None) or (user.user_uid if user else employee_id)
    new_state = {
        "full_name": (user.name if user else None) or (emp.full_name if emp else None),
        "department": (user.department if user else None) or (emp.department if emp else None),
        "designation": (emp.designation if emp else None) or (user.title if user else None),
        "employment_status": emp.employment_status if emp else None,
        "reporting_manager": emp.reporting_manager if emp else None,
    }
    db.add(
        OrganizationAuditLog(
            actor_user_uid=actor.get("user_uid", "UNKNOWN"),
            actor_email=actor.get("email", "unknown@asperion.in"),
            actor_role=actor.get("role", "UNKNOWN"),
            action="UPDATE_EMPLOYEE_PROFILE",
            target_type="EMPLOYEE",
            target_id=target_id,
            previous_value=json.dumps(prev_state),
            new_value=json.dumps(new_state),
        )
    )
    db.commit()
    return _build_profile_payload(db, emp, user, include_sensitive=True, include_dashboard=False)


@router.get("/{employee_id}/audit-logs")
def get_employee_audit_logs(employee_id: str, request: Request, db: Session = Depends(get_db)):
    actor = _actor(request)
    _reject_external(actor)
    caps = _actor_capabilities(db, actor)
    if not (caps["can_view_all_hr"] or caps["is_dept_head"]):
        raise HTTPException(status_code=403, detail="Insufficient permissions to view employee audit history.")

    emp, user = _resolve_target(db, employee_id)
    if not emp and not user:
        raise HTTPException(status_code=404, detail="Employee not found.")

    if not caps["can_view_all_hr"]:
        names, ids = _target_department_names_and_ids(db, emp, user)
        if not (names & caps["managed_dept_names"]) and not (ids & set(caps["managed_dept_ids"])):
            raise HTTPException(status_code=403, detail="Employee is outside your authorized department.")

    targets = [t for t in {emp.emp_code if emp else None, user.user_uid if user else None, employee_id} if t]
    rows = (
        db.query(OrganizationAuditLog)
        .filter(OrganizationAuditLog.target_id.in_(targets))
        .order_by(OrganizationAuditLog.created_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": r.id,
            "actor_email": r.actor_email,
            "actor_role": r.actor_role,
            "action": r.action,
            "target_id": r.target_id,
            "previous_value": r.previous_value,
            "new_value": r.new_value,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]
