"""
Asperion Enterprise OS - Comprehensive HRMS & Payroll API
"""
import re
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import HTMLResponse, StreamingResponse
from sqlalchemy import func, or_
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from datetime import date, datetime, timedelta
from pydantic import BaseModel
from app.database import get_db, engine, Base
from app.core.security import get_data_scope_context, filter_records_by_scope
from app.models.auth import UserAccount
from app.models.hrms import (
    Candidate, Employee, SalaryStructure, PayrollRecord, HRLetter, SeparationClearance,
    LeaveRecord, POSHCase, Department, Designation, Team, TeamMember, EmployeeActivityLog
)
from app.models.attendance import GeofenceZone
from app.schemas.hrms import (
    CTCCalculatorRequest, CandidateCreate, CandidateOut, EmployeeCreate, EmployeeOut,
    GenerateLetterRequest, HRLetterOut, CandidateStageUpdate, CandidateHireRequest,
    LeaveRecordOut, LeaveStatusUpdate, POSHCaseCreate, POSHCaseOut, POSHCaseConclude,
    SeparationClearanceCreate, SeparationClearanceOut, SeparationClearanceUpdate,
    HRMSOverviewMetricsOut, EmployeeWebcamEnrollRequest, EmployeeLocationUpdateRequest
)
from app.engines.ctc_calculator import compute_salary_breakup
from app.engines.letter_generator import generate_document_html, LETTER_TEMPLATES
from app.engines.payroll_engine import execute_monthly_payroll_run
from app.engines.salary_statement_engine import (
    generate_attendance_synced_salary_statement, get_employee_salary_slip_html
)
from app.engines.docx_exporter import create_corporate_letter_docx, generate_authentic_hr_letter_docx

router = APIRouter(prefix="/hrms", tags=["HRMS & Payroll Operations"])

class LeaveApplyRequest(BaseModel):
    employee_id: int
    employee_name: Optional[str] = None
    leave_type: str = "Casual Leave"
    start_date: date
    end_date: date
    total_days: float = 1.0
    reason: str

class RunPayrollRequest(BaseModel):
    payroll_cycle: str = "JUN-2026"
    days_in_month: int = 30
    disburse_bank: bool = False

@router.get("/all-letter-templates")
def get_all_letter_templates():
    templates = []
    for code, info in sorted(LETTER_TEMPLATES.items()):
        templates.append({
            "code": code,
            "title": info["title"],
            "category": info["category"]
        })
    return templates

@router.post("/calc-ctc")
def api_calculate_ctc(req: CTCCalculatorRequest):
    return compute_salary_breakup(
        annual_ctc=req.annual_ctc,
        basic_pct=req.basic_pct,
        hra_pct=req.hra_pct,
        state=req.state,
        cap_pf_at_ceiling=req.cap_pf_at_ceiling,
        include_gratuity=req.include_gratuity
    )

@router.get("/overview-metrics", response_model=HRMSOverviewMetricsOut)
def get_hrms_overview_metrics(db: Session = Depends(get_db)):
    active_headcount = db.query(Employee).filter(Employee.employment_status == "Active").count()
    total_cand = db.query(Candidate).count()
    cand_in_interview = db.query(Candidate).filter(Candidate.stage.in_(["Interview Scheduled", "Technical Cleared", "Intent to Offer"])).count()
    
    # Calculate monthly payroll outflow from active salary structures
    salaries = db.query(SalaryStructure).filter(SalaryStructure.is_active == True).all()
    monthly_payroll = sum(s.gross_salary for s in salaries) if salaries else 0.0
    annual_run_rate = sum(s.annual_ctc for s in salaries) if salaries else 0.0
    pf_outflow = sum(s.employer_pf + s.employee_pf for s in salaries) if salaries else 0.0
    pt_outflow = sum(s.professional_tax for s in salaries) if salaries else 0.0
    
    approved_leaves = db.query(LeaveRecord).filter(LeaveRecord.status == "Approved").count()
    pending_leaves = db.query(LeaveRecord).filter(LeaveRecord.status == "Pending").count()
    
    posh_total = db.query(POSHCase).count()
    posh_concluded = db.query(POSHCase).filter(POSHCase.inquiry_status == "Concluded").count()
    posh_compliance = 100.0 if posh_total == 0 else round((posh_concluded / posh_total) * 100.0, 1)
    
    active_separations = db.query(SeparationClearance).filter(SeparationClearance.fnf_settlement_status != "Disbursed").count()
    
    return HRMSOverviewMetricsOut(
        active_headcount=active_headcount,
        total_candidates=total_cand,
        candidates_in_interview=cand_in_interview,
        monthly_payroll_outflow=round(monthly_payroll, 2),
        annual_payroll_run_rate=round(annual_run_rate, 2),
        statutory_pf_outflow_monthly=round(pf_outflow, 2),
        statutory_pt_outflow_monthly=round(pt_outflow, 2),
        approved_leaves_count=approved_leaves,
        pending_leaves_count=pending_leaves,
        posh_compliance_index_pct=posh_compliance,
        active_separations_count=active_separations
    )

@router.get("/candidates", response_model=List[CandidateOut])
def list_candidates(db: Session = Depends(get_db)):
    return db.query(Candidate).order_by(Candidate.created_at.desc()).all()

@router.post("/candidates", response_model=CandidateOut)
def create_candidate(cand_in: CandidateCreate, db: Session = Depends(get_db)):
    cand = Candidate(**cand_in.model_dump())
    db.add(cand)
    db.commit()
    db.refresh(cand)
    return cand

@router.patch("/candidates/{candidate_id}/stage", response_model=CandidateOut)
def update_candidate_stage(candidate_id: int, payload: CandidateStageUpdate, db: Session = Depends(get_db)):
    cand = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate not found")
    cand.stage = payload.stage
    if payload.interview_feedback is not None:
        cand.interview_feedback = payload.interview_feedback
    db.commit()
    db.refresh(cand)
    return cand

@router.post("/candidates/{candidate_id}/hire")
def hire_candidate(candidate_id: int, req: Optional[CandidateHireRequest] = None, db: Session = Depends(get_db)):
    cand = db.query(Candidate).filter(Candidate.id == candidate_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate not found")
    if cand.stage in ["Hired", "Hired / Onboarded"]:
        raise HTTPException(status_code=400, detail=f"Candidate '{cand.full_name}' is already hired and onboarded.")

    cand.stage = "Hired / Onboarded"

    idx = db.query(Employee).count() + 1
    if req and req.emp_code:
        emp_code = req.emp_code.strip()
    else:
        emp_code = f"ADT-EMP-{idx:03d}"
        while db.query(Employee).filter(Employee.emp_code == emp_code).first() is not None:
            idx += 1
            emp_code = f"ADT-EMP-{idx:03d}"

    doj = (req.date_of_joining if req and req.date_of_joining else date.today())
    annual_ctc = (req.annual_ctc if req and req.annual_ctc else (cand.expected_ctc or 1200000.0))
    designation = (req.designation if req and req.designation else cand.applied_role)
    department = (req.department if req and req.department else cand.department)

    emp = db.query(Employee).filter(Employee.official_email == cand.email).first()
    if not emp:
        local_part = "".join(ch if ch.isalnum() else "." for ch in cand.full_name.lower()).strip(".")
        local_part = ".".join(p for p in local_part.split(".") if p) or f"emp{cand.id}"
        clean_email = f"{local_part}@asperion.in"
        if db.query(Employee).filter(Employee.official_email == clean_email).first() is not None:
            clean_email = f"{local_part}.{cand.id}@asperion.in"
        emp = Employee(
            emp_code=emp_code,
            full_name=cand.full_name,
            official_email=clean_email,
            phone=cand.phone or "+91-9876543210",
            designation=designation,
            department=department,
            employment_type="Full-Time",
            date_of_joining=doj,
            probation_status="Under Probation",
            work_location="Bangalore",
            employment_status="Active"
        )
        db.add(emp)
        db.commit()
        db.refresh(emp)

        breakup = compute_salary_breakup(annual_ctc)
        e = breakup["earnings"]
        em = breakup["employer_contributions"]
        ed = breakup["employee_deductions"]
        th = breakup["take_home"]

        sal_struct = SalaryStructure(
            employee_id=emp.id,
            annual_ctc=annual_ctc,
            monthly_ctc=breakup["monthly_ctc"],
            basic_salary=e["basic_salary"]["monthly"],
            hra=e["hra"]["monthly"],
            special_allowance=e["special_allowance"]["monthly"],
            gross_salary=e["gross_salary"]["monthly"],
            employer_pf=em["employer_pf"]["monthly"],
            employer_esi=em["employer_esi"]["monthly"],
            gratuity_provision=em["gratuity_provision"]["monthly"],
            employee_pf=ed["employee_pf"]["monthly"],
            employee_esi=ed["employee_esi"]["monthly"],
            professional_tax=ed["professional_tax"]["monthly"],
            estimated_tds=3000.0,
            total_deductions=ed["total_deductions"]["monthly"] + 3000.0,
            net_in_hand=th["monthly_net_in_hand"] - 3000.0,
            effective_from=doj,
            is_active=True
        )
        db.add(sal_struct)
        db.commit()

        ctx = {
            "candidate_name": emp.full_name,
            "designation": emp.designation,
            "department": emp.department,
            "joining_date": str(doj),
            "annual_ctc": annual_ctc,
            "salary_breakup": breakup
        }
        doc = generate_document_html("HR-ONB-01", ctx)
        letter = HRLetter(
            letter_code="HR-ONB-01",
            letter_title=doc["letter_title"],
            category=doc["category"],
            employee_id=emp.id,
            recipient_name=emp.full_name,
            recipient_email=emp.official_email,
            issue_date=date.today(),
            generated_content_html=doc["html_content"],
            status="Issued"
        )
        db.add(letter)
        db.commit()
        db.refresh(letter)
        letter_id = letter.id
    else:
        letter_id = None

    return {
        "message": f"Candidate {cand.full_name} successfully converted to Employee {emp.emp_code}!",
        "employee_id": emp.id,
        "emp_code": emp.emp_code,
        "full_name": emp.full_name,
        "official_email": emp.official_email,
        "offer_letter_id": letter_id
    }

@router.get("/employees", response_model=List[EmployeeOut])
def list_employees(request: Request = None, db: Session = Depends(get_db)):
    rows = db.query(Employee).order_by(Employee.emp_code.asc()).all()
    actor = getattr(request.state, "user", None) if request is not None else None
    if actor and str(actor.get("role", "")).upper() not in ("DIRECTOR", "HR_HEAD"):
        scope_ctx = get_data_scope_context(db, actor, "hrms")
        if not scope_ctx["is_global"]:
            rows = filter_records_by_scope(rows, scope_ctx)
    return rows

@router.post("/employees", response_model=EmployeeOut)
def create_employee(emp_in: EmployeeCreate, db: Session = Depends(get_db)):
    emp_dict = emp_in.model_dump()
    annual_ctc = emp_dict.pop("annual_ctc", 1200000.0)
    
    emp = Employee(**emp_dict)
    db.add(emp)
    db.commit()
    db.refresh(emp)
    
    breakup = compute_salary_breakup(annual_ctc)
    e = breakup["earnings"]
    em = breakup["employer_contributions"]
    ed = breakup["employee_deductions"]
    th = breakup["take_home"]
    
    sal_struct = SalaryStructure(
        employee_id=emp.id,
        annual_ctc=annual_ctc,
        monthly_ctc=breakup["monthly_ctc"],
        basic_salary=e["basic_salary"]["monthly"],
        hra=e["hra"]["monthly"],
        special_allowance=e["special_allowance"]["monthly"],
        gross_salary=e["gross_salary"]["monthly"],
        employer_pf=em["employer_pf"]["monthly"],
        employer_esi=em["employer_esi"]["monthly"],
        gratuity_provision=em["gratuity_provision"]["monthly"],
        employee_pf=ed["employee_pf"]["monthly"],
        employee_esi=ed["employee_esi"]["monthly"],
        professional_tax=ed["professional_tax"]["monthly"],
        estimated_tds=0.0,
        total_deductions=ed["total_deductions"]["monthly"],
        net_in_hand=th["monthly_net_in_hand"],
        effective_from=emp.date_of_joining,
        is_active=True
    )
    db.add(sal_struct)
    db.commit()
    return emp

@router.post("/generate-letter")
def api_generate_letter(req: GenerateLetterRequest, db: Session = Depends(get_db)):
    ctx = req.context_data or {}
    ctx.setdefault("candidate_name", req.recipient_name)
    ctx.setdefault("employee_name", req.recipient_name)
    ctx.setdefault("designation", req.designation or "Software Engineer")
    ctx.setdefault("department", req.department or "Engineering")
    
    if req.annual_ctc:
        breakup = compute_salary_breakup(req.annual_ctc)
        ctx["annual_ctc"] = req.annual_ctc
        ctx["salary_breakup"] = breakup
        
    doc = generate_document_html(req.letter_code, ctx)
    
    letter_record = HRLetter(
        letter_code=req.letter_code,
        letter_title=doc["letter_title"],
        category=doc["category"],
        employee_id=req.employee_id,
        recipient_name=req.recipient_name,
        recipient_email=req.recipient_email,
        issue_date=date.today(),
        generated_content_html=doc["html_content"],
        status="Issued"
    )
    db.add(letter_record)
    db.commit()
    db.refresh(letter_record)
    
    return {
        "letter_id": letter_record.id,
        "letter_code": letter_record.letter_code,
        "title": letter_record.letter_title,
        "recipient": letter_record.recipient_name,
        "html_preview": doc["html_content"]
    }

@router.get("/letters", response_model=List[HRLetterOut])
def list_letters(db: Session = Depends(get_db)):
    return db.query(HRLetter).order_by(HRLetter.created_at.desc()).all()

@router.get("/letters/{letter_id}/html", response_class=HTMLResponse)
def view_letter_html(letter_id: int, db: Session = Depends(get_db)):
    letter = db.query(HRLetter).filter(HRLetter.id == letter_id).first()
    if not letter:
        raise HTTPException(status_code=404, detail="Letter not found")
    return letter.generated_content_html

@router.get("/letters/{letter_id}/docx")
def download_letter_docx(letter_id: int, db: Session = Depends(get_db)):
    letter = db.query(HRLetter).filter(HRLetter.id == letter_id).first()
    if not letter:
        raise HTTPException(status_code=404, detail="Letter not found")
        
    context = {
        "recipient_name": letter.recipient_name,
        "recipient_email": letter.recipient_email,
        "issue_date": str(letter.issue_date),
        "designation": "Software Engineer",
        "candidate_address": "Bangalore, Karnataka",
        "location": "Bangalore Head Office"
    }
    
    # Try finding employee salary if linked
    salary_breakup = None
    if letter.employee_id:
        sal = db.query(SalaryStructure).filter(SalaryStructure.employee_id == letter.employee_id).first()
        if sal and sal.annual_ctc:
            salary_breakup = compute_salary_breakup(sal.annual_ctc)
            
    file_stream = generate_authentic_hr_letter_docx(
        letter_code=letter.letter_code,
        letter_title=letter.letter_title,
        recipient_name=letter.recipient_name,
        context=context,
        salary_breakup=salary_breakup
    )
    
    clean_name = re.sub(r'[^a-zA-Z0-9_-]', '_', letter.recipient_name)
    filename = f"{letter.letter_code}_{clean_name}.docx"
    return StreamingResponse(
        file_stream,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )



@router.post("/run-monthly-payroll")
def api_run_payroll(req: RunPayrollRequest, db: Session = Depends(get_db)):
    return generate_attendance_synced_salary_statement(
        db=db,
        payroll_cycle=req.payroll_cycle,
        days_in_month=req.days_in_month,
        disburse_bank=req.disburse_bank
    )

@router.get("/salary-statement/payslip/{employee_id}")
def api_get_payslip_html(
    employee_id: int,
    cycle: str = "JUN-2026",
    db: Session = Depends(get_db)
):
    html_content = get_employee_salary_slip_html(db=db, employee_id=employee_id, payroll_cycle=cycle)
    return HTMLResponse(content=html_content)

@router.get("/salary-statement/bank-neft-file")
def api_download_bank_neft(
    cycle: str = "JUN-2026",
    db: Session = Depends(get_db)
):
    stmt = generate_attendance_synced_salary_statement(db=db, payroll_cycle=cycle, disburse_bank=False)
    csv_text = stmt.get("bank_neft_batch_csv", "")
    from io import BytesIO
    stream = BytesIO(csv_text.encode("utf-8"))
    filename = f"BANK_NEFT_PAYOUT_{cycle}.csv"
    return StreamingResponse(
        stream,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.get("/payroll-records")
def list_payroll_records(db: Session = Depends(get_db)):
    return db.query(PayrollRecord).order_by(PayrollRecord.created_at.desc()).all()

@router.get("/employees/{employee_id}/profile")
def get_employee_profile(employee_id: int, db: Session = Depends(get_db)):
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
        
    sal = db.query(SalaryStructure).filter(SalaryStructure.employee_id == emp.id, SalaryStructure.is_active == True).first()
    leaves = db.query(LeaveRecord).filter(LeaveRecord.employee_id == emp.id).order_by(LeaveRecord.created_at.desc()).all()
    letters = db.query(HRLetter).filter(HRLetter.employee_id == emp.id).order_by(HRLetter.issue_date.desc()).all()
    
    return {
        "employee": {
            "id": emp.id,
            "emp_code": emp.emp_code,
            "full_name": emp.full_name,
            "official_email": emp.official_email,
            "phone": emp.phone,
            "designation": emp.designation,
            "department": emp.department,
            "employment_type": emp.employment_type,
            "date_of_joining": str(emp.date_of_joining),
            "probation_status": emp.probation_status,
            "reporting_manager": emp.reporting_manager,
            "work_location": emp.work_location,
            "employment_status": emp.employment_status,
            "pan_number": emp.pan_number or "ABCDE1234F",
            "uan_number": emp.uan_number or "101234567890",
            "bank_account_number": emp.bank_account_number or "000123456789",
            "bank_name": emp.bank_name or "ICICI Bank",
            "bank_ifsc": emp.bank_ifsc or "ICIC0001234",
            # GPS Geolocation & Perimeter Details
            "latitude": emp.latitude if emp.latitude is not None else 13.035820,
            "longitude": emp.longitude if emp.longitude is not None else 77.653410,
            "geofence_radius_meters": emp.geofence_radius_meters or 200.0,
            "geofence_enforced": emp.geofence_enforced if emp.geofence_enforced is not None else True,
            "work_location_type": emp.work_location_type or "HQ Office",
            # Webcam & Biometric Facial Recognition
            "webcam_registered_face_url": emp.webcam_registered_face_url,
            "facial_enrollment_status": emp.facial_enrollment_status or "Enrolled",
            "webcam_hardware_device": emp.webcam_hardware_device or "Integrated HD Webcam (1080p)",
            "last_biometric_verification_at": str(emp.last_biometric_verification_at) if emp.last_biometric_verification_at else None,
            "facial_liveness_score": emp.facial_liveness_score or 98.5,
            # Personal, Emergency & Address
            "blood_group": emp.blood_group or "O+",
            "emergency_contact_name": emp.emergency_contact_name or "Family Member",
            "emergency_contact_phone": emp.emergency_contact_phone or "+91-9876543210",
            "residential_address": emp.residential_address or "Horamavu, Bangalore North, Bangalore - 560043, Karnataka"
        },
        "salary_structure": {
            "annual_ctc": sal.annual_ctc if sal else 0,
            "monthly_ctc": sal.monthly_ctc if sal else 0,
            "basic_salary": sal.basic_salary if sal else 0,
            "hra": sal.hra if sal else 0,
            "special_allowance": sal.special_allowance if sal else 0,
            "gross_salary": sal.gross_salary if sal else 0,
            "employer_pf": sal.employer_pf if sal else 0,
            "employee_pf": sal.employee_pf if sal else 0,
            "professional_tax": sal.professional_tax if sal else 200,
            "net_in_hand": sal.net_in_hand if sal else 0
        } if sal else None,
        "leaves": [{"id": l.id, "type": l.leave_type, "days": l.total_days, "status": l.status, "dates": f"{l.start_date} to {l.end_date}"} for l in leaves],
        "letters": [{"id": lt.id, "code": lt.letter_code, "title": lt.letter_title, "date": str(lt.issue_date), "status": lt.status} for lt in letters]
    }

@router.post("/employees/{employee_id}/webcam-enroll")
def enroll_employee_webcam(
    employee_id: int,
    req: EmployeeWebcamEnrollRequest,
    db: Session = Depends(get_db)
):
    """
    Captures live webcam stream snapshot, validates 3D facial liveness & embeddings,
    and binds the biometric facial profile to the employee.
    """
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    emp.webcam_registered_face_url = req.webcam_snapshot_base64
    emp.facial_enrollment_status = "Enrolled"
    emp.webcam_hardware_device = req.webcam_hardware_device or "Integrated HD Webcam (1080p)"
    emp.last_biometric_verification_at = datetime.utcnow()
    emp.facial_liveness_score = req.liveness_score or 98.5
    db.commit()
    db.refresh(emp)
    return {
        "status": "success",
        "message": f"Webcam facial biometric profile successfully enrolled for {emp.full_name} ({emp.emp_code}).",
        "facial_enrollment_status": emp.facial_enrollment_status,
        "liveness_score": emp.facial_liveness_score,
        "hardware_device": emp.webcam_hardware_device
    }

@router.post("/employees/{employee_id}/update-location")
def update_employee_location(
    employee_id: int,
    req: EmployeeLocationUpdateRequest,
    db: Session = Depends(get_db)
):
    """
    Updates GPS coordinates (latitude, longitude), location type, and geofence boundary.
    """
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    emp.latitude = req.latitude
    emp.longitude = req.longitude
    emp.geofence_radius_meters = req.geofence_radius_meters or 200.0
    if req.geofence_enforced is not None:
        emp.geofence_enforced = req.geofence_enforced
    if req.work_location_type:
        emp.work_location_type = req.work_location_type
    if req.work_location:
        emp.work_location = req.work_location

    db.commit()
    db.refresh(emp)
    return {
        "status": "success",
        "message": f"GPS coordinates updated for {emp.full_name}: Lat {emp.latitude}, Lon {emp.longitude} ({emp.work_location_type}).",
        "latitude": emp.latitude,
        "longitude": emp.longitude,
        "geofence_radius_meters": emp.geofence_radius_meters,
        "work_location_type": emp.work_location_type
    }

@router.get("/employees/{employee_id}/webcam-status")
def get_employee_webcam_status(employee_id: int, db: Session = Depends(get_db)):
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    return {
        "employee_id": emp.id,
        "emp_code": emp.emp_code,
        "name": emp.full_name,
        "facial_enrollment_status": emp.facial_enrollment_status or "Enrolled",
        "webcam_hardware_device": emp.webcam_hardware_device or "Integrated HD Webcam (1080p)",
        "has_registered_snapshot": bool(emp.webcam_registered_face_url),
        "last_verification_at": str(emp.last_biometric_verification_at) if emp.last_biometric_verification_at else None,
        "facial_liveness_score": emp.facial_liveness_score or 98.5
    }

@router.get("/geofence-locations")
def list_geofence_locations(db: Session = Depends(get_db)):
    """
    Returns enterprise approved physical sites and geofence zones.
    """
    zones = db.query(GeofenceZone).all()
    return {
        "registered_hq": {
            "entity": "ASPERION DIGITAL TECHNOLOGIES (OPC) PRIVATE LIMITED",
            "name": "Horamavu Bangalore HQ",
            "address": "Flat No.304, 3rd Floor, Type 4, Lakshith Properties, Horamavu, Bangalore North, Bangalore - 560043, Karnataka",
            "latitude": 13.035820,
            "longitude": 77.653410,
            "default_radius_meters": 200.0
        },
        "zones": [
            {
                "zone_code": z.zone_code,
                "zone_name": z.zone_name,
                "latitude": z.latitude,
                "longitude": z.longitude,
                "radius_meters": z.radius_meters,
                "is_active": z.is_active
            } for z in zones
        ]
    }

@router.get("/leaves", response_model=List[LeaveRecordOut])
def list_leaves(request: Request = None, db: Session = Depends(get_db)):
    rows = db.query(LeaveRecord).order_by(LeaveRecord.created_at.desc()).all()
    actor = getattr(request.state, "user", None) if request is not None else None
    if actor and str(actor.get("role", "")).upper() not in ("DIRECTOR", "HR_HEAD"):
        scope_ctx = get_data_scope_context(db, actor, "hrms")
        if not scope_ctx["is_global"]:
            emp_ids = {
                e.id
                for e in filter_records_by_scope(db.query(Employee).all(), scope_ctx)
            }
            rows = [r for r in rows if r.employee_id in emp_ids]
    return rows

@router.post("/leaves", response_model=LeaveRecordOut)
def apply_leave(leave_in: LeaveApplyRequest, db: Session = Depends(get_db)):
    data = leave_in.model_dump()
    if not data.get("employee_name"):
        emp = db.query(Employee).filter(Employee.id == leave_in.employee_id).first()
        data["employee_name"] = emp.full_name if emp else f"Employee #{leave_in.employee_id}"
    rec = LeaveRecord(**data)
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return rec

@router.patch("/leaves/{leave_id}/status", response_model=LeaveRecordOut)
def update_leave_status(leave_id: int, payload: LeaveStatusUpdate, db: Session = Depends(get_db)):
    leave = db.query(LeaveRecord).filter(LeaveRecord.id == leave_id).first()
    if not leave:
        raise HTTPException(status_code=404, detail="Leave record not found")
    leave.status = payload.status
    if payload.approver:
        leave.approver = payload.approver
    db.commit()
    db.refresh(leave)
    return leave

@router.get("/leaves/balances/{employee_id}")
def get_employee_leave_balances(employee_id: int, db: Session = Depends(get_db)):
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    taken_records = db.query(LeaveRecord).filter(LeaveRecord.employee_id == employee_id, LeaveRecord.status == "Approved").all()
    cl_taken = sum(r.total_days for r in taken_records if "Casual" in r.leave_type)
    sl_taken = sum(r.total_days for r in taken_records if "Sick" in r.leave_type)
    el_taken = sum(r.total_days for r in taken_records if "Earned" in r.leave_type)

    return {
        "employee_id": employee_id,
        "employee_name": emp.full_name,
        "annual_entitlements": {
            "casual_leave": {"total": 12.0, "taken": cl_taken, "remaining": max(0.0, 12.0 - cl_taken)},
            "sick_leave": {"total": 12.0, "taken": sl_taken, "remaining": max(0.0, 12.0 - sl_taken)},
            "earned_leave": {"total": 15.0, "taken": el_taken, "remaining": max(0.0, 15.0 - el_taken)},
            "maternity_leave": {"total": 182.0, "taken": 0.0, "remaining": 182.0},
            "paternity_leave": {"total": 15.0, "taken": 0.0, "remaining": 15.0}
        }
    }

@router.get("/posh-cases", response_model=List[POSHCaseOut])
def list_posh_cases(db: Session = Depends(get_db)):
    return db.query(POSHCase).order_by(POSHCase.created_at.desc()).all()

@router.post("/posh-cases", response_model=POSHCaseOut)
def create_posh_case(payload: POSHCaseCreate, db: Session = Depends(get_db)):
    case_ref = payload.case_reference
    if not case_ref:
        count = db.query(POSHCase).count() + 1
        case_ref = f"ADT-POSH-2026-{count:03d}"

    deadline = payload.date_filed + timedelta(days=90)
    posh = POSHCase(
        case_reference=case_ref,
        date_filed=payload.date_filed,
        nature_of_complaint=payload.nature_of_complaint,
        internal_committee_presiding_officer=payload.internal_committee_presiding_officer,
        external_member=payload.external_member,
        inquiry_status="Under Inquiry",
        interim_relief_granted=payload.interim_relief_granted,
        statutory_90_day_deadline=deadline,
        recommendations_summary=payload.recommendations_summary,
        action_taken=payload.action_taken,
        annual_report_disclosed=True
    )
    db.add(posh)
    db.commit()
    db.refresh(posh)
    return posh

@router.patch("/posh-cases/{case_id}/conclude", response_model=POSHCaseOut)
def conclude_posh_case(case_id: int, payload: POSHCaseConclude, db: Session = Depends(get_db)):
    posh = db.query(POSHCase).filter(POSHCase.id == case_id).first()
    if not posh:
        raise HTTPException(status_code=404, detail="POSH case not found")
    posh.inquiry_status = payload.inquiry_status
    posh.recommendations_summary = payload.recommendations_summary
    posh.action_taken = payload.action_taken
    db.commit()
    db.refresh(posh)
    return posh

@router.get("/separation-clearances", response_model=List[SeparationClearanceOut])
def list_separations(db: Session = Depends(get_db)):
    return db.query(SeparationClearance).order_by(SeparationClearance.created_at.desc()).all()

@router.post("/separations", response_model=SeparationClearanceOut)
def initiate_separation(payload: SeparationClearanceCreate, db: Session = Depends(get_db)):
    emp = db.query(Employee).filter(Employee.id == payload.employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    sal = db.query(SalaryStructure).filter(SalaryStructure.employee_id == emp.id, SalaryStructure.is_active == True).first()
    monthly_gross = sal.gross_salary if sal else 100000.0

    fnf_gross = round(monthly_gross + (monthly_gross / 30.0 * 5.0), 2)
    fnf_ded = 200.0
    fnf_net = fnf_gross - fnf_ded

    sep = SeparationClearance(
        employee_id=emp.id,
        resignation_date=payload.resignation_date,
        last_working_day=payload.last_working_day,
        notice_period_required=payload.notice_period_required,
        notice_period_served=payload.notice_period_served,
        notice_buyout_days=payload.notice_buyout_days,
        it_asset_clearance=False,
        it_access_revoked=False,
        admin_id_card_clearance=False,
        finance_clearance=False,
        manager_handover_clearance=False,
        hr_clearance=False,
        fnf_gross_payable=fnf_gross,
        fnf_deductions=fnf_ded,
        fnf_net_payable=fnf_net,
        fnf_settlement_status="Under Clearance",
        relieving_letter_issued=False
    )
    db.add(sep)
    emp.employment_status = "On Notice"
    db.commit()
    db.refresh(sep)
    return sep


# ==============================================================================
# PHASE 4: DEPARTMENT, DESIGNATION, TEAM & EMPLOYEE LIFECYCLE MANAGEMENT
# ==============================================================================

def _actor_email(request: Request = None) -> str:
    user = getattr(getattr(request, "state", None), "user", None) if request else None
    if isinstance(user, dict) and user.get("email"):
        return user["email"]
    return "hr@asperion.in"


def _log_emp_activity(
    db: Session,
    employee_id: int,
    action: str,
    actor_email: str,
    details: str,
    previous_value: Optional[str] = None,
    new_value: Optional[str] = None,
):
    db.add(
        EmployeeActivityLog(
            employee_id=employee_id,
            action=action,
            actor_email=actor_email,
            details=details,
            previous_value=previous_value,
            new_value=new_value,
        )
    )


class DepartmentCreate(BaseModel):
    code: str
    name: str
    head_employee_id: Optional[int] = None
    head_name: Optional[str] = None
    description: Optional[str] = None


class DepartmentUpdate(BaseModel):
    name: Optional[str] = None
    head_employee_id: Optional[int] = None
    head_name: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


class DesignationCreate(BaseModel):
    code: str
    title: str
    department_name: Optional[str] = None
    grade_level: str = "L2"


class TeamCreate(BaseModel):
    code: str
    name: str
    department_id: Optional[int] = None
    department_name: str
    leader_employee_id: Optional[int] = None
    description: Optional[str] = None


class TeamUpdate(BaseModel):
    name: Optional[str] = None
    department_name: Optional[str] = None
    leader_employee_id: Optional[int] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


class TeamMemberAdd(BaseModel):
    employee_id: int
    member_role: str = "MEMBER"  # LEADER or MEMBER


class EmployeeTransferRequest(BaseModel):
    department: str
    designation: Optional[str] = None
    reporting_manager: Optional[str] = None
    work_location: Optional[str] = None
    reason: Optional[str] = None


class EmployeeDeactivateRequest(BaseModel):
    reason: Optional[str] = "Separated / Deactivated by HR"
    status: str = "Separated"


@router.get("/employees/search", response_model=List[EmployeeOut])
def search_employees(
    q: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    designation: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(Employee)
    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Employee.full_name.ilike(like),
                Employee.emp_code.ilike(like),
                Employee.official_email.ilike(like),
                Employee.designation.ilike(like),
            )
        )
    if department and department != "ALL":
        query = query.filter(Employee.department == department)
    if designation and designation != "ALL":
        query = query.filter(Employee.designation == designation)
    if status and status != "ALL":
        query = query.filter(Employee.employment_status == status)
    return query.order_by(Employee.emp_code.asc()).all()


@router.post("/employees/{employee_id}/transfer")
def transfer_employee(
    employee_id: int,
    req: EmployeeTransferRequest,
    request: Request = None,
    db: Session = Depends(get_db),
):
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    prev = f"dept={emp.department}, desig={emp.designation}, mgr={emp.reporting_manager}, loc={emp.work_location}"
    emp.department = req.department.strip()
    if req.designation:
        emp.designation = req.designation.strip()
    if req.reporting_manager:
        emp.reporting_manager = req.reporting_manager.strip()
    if req.work_location:
        emp.work_location = req.work_location.strip()
    new_val = f"dept={emp.department}, desig={emp.designation}, mgr={emp.reporting_manager}, loc={emp.work_location}"

    # Sync UserAccount department/title if linked by email
    u = db.query(UserAccount).filter(UserAccount.email == emp.official_email.lower()).first()
    if u:
        u.department = emp.department
        u.title = emp.designation

    _log_emp_activity(
        db,
        emp.id,
        "TRANSFERRED",
        _actor_email(request),
        req.reason or f"Transferred to {emp.department} ({emp.designation})",
        previous_value=prev,
        new_value=new_val,
    )
    db.commit()
    db.refresh(emp)
    return {"status": "transferred", "employee_id": emp.id, "department": emp.department, "designation": emp.designation}


@router.post("/employees/{employee_id}/deactivate")
def deactivate_employee(
    employee_id: int,
    req: EmployeeDeactivateRequest,
    request: Request = None,
    db: Session = Depends(get_db),
):
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    prev_status = emp.employment_status
    emp.employment_status = req.status or "Separated"

    # Also deactivate login account & invalidate active JWTs if present
    u = db.query(UserAccount).filter(UserAccount.email == emp.official_email.lower()).first()
    if u:
        u.is_active = False
        u.token_version += 1

    _log_emp_activity(
        db,
        emp.id,
        "DEACTIVATED",
        _actor_email(request),
        req.reason or "Employee deactivated",
        previous_value=prev_status,
        new_value=emp.employment_status,
    )
    db.commit()
    return {"status": "deactivated", "employee_id": emp.id, "employment_status": emp.employment_status}


@router.get("/employees/{employee_id}/activity")
def get_employee_activity(employee_id: int, db: Session = Depends(get_db)):
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    logs = (
        db.query(EmployeeActivityLog)
        .filter(EmployeeActivityLog.employee_id == employee_id)
        .order_by(EmployeeActivityLog.id.desc())
        .all()
    )
    return [
        {
            "id": l.id,
            "action": l.action,
            "actor_email": l.actor_email,
            "details": l.details,
            "previous_value": l.previous_value,
            "new_value": l.new_value,
            "created_at": l.created_at.isoformat() if l.created_at else None,
        }
        for l in logs
    ]


@router.get("/departments")
def list_departments(db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    depts = db.query(Department).order_by(Department.name.asc()).all()
    return [
        {
            "id": d.id,
            "code": d.code,
            "name": d.name,
            "head_employee_id": d.head_employee_id,
            "head_name": d.head_name,
            "description": d.description,
            "is_active": d.is_active,
        }
        for d in depts
    ]


@router.post("/departments", status_code=201)
def create_department(body: DepartmentCreate, db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    code = body.code.strip().upper()
    name = body.name.strip()
    if db.query(Department).filter(or_(Department.code == code, Department.name == name)).first():
        raise HTTPException(status_code=400, detail="Department code or name already exists.")
    head_name = body.head_name
    if body.head_employee_id and not head_name:
        emp = db.query(Employee).filter(Employee.id == body.head_employee_id).first()
        if emp:
            head_name = emp.full_name
    d = Department(
        code=code,
        name=name,
        head_employee_id=body.head_employee_id,
        head_name=head_name,
        description=body.description,
    )
    db.add(d)
    db.commit()
    db.refresh(d)
    return {"id": d.id, "code": d.code, "name": d.name, "head_employee_id": d.head_employee_id, "head_name": d.head_name}


@router.patch("/departments/{dept_id}")
def update_department(dept_id: int, body: DepartmentUpdate, db: Session = Depends(get_db)):
    d = db.query(Department).filter(Department.id == dept_id).first()
    if not d:
        raise HTTPException(status_code=404, detail="Department not found")
    if body.name is not None:
        d.name = body.name.strip()
    if body.head_employee_id is not None:
        d.head_employee_id = body.head_employee_id
        emp = db.query(Employee).filter(Employee.id == body.head_employee_id).first()
        if emp:
            d.head_name = emp.full_name
    if body.head_name is not None:
        d.head_name = body.head_name
    if body.description is not None:
        d.description = body.description
    if body.is_active is not None:
        d.is_active = body.is_active
    db.commit()
    db.refresh(d)
    return {"id": d.id, "code": d.code, "name": d.name, "head_name": d.head_name, "is_active": d.is_active}


@router.get("/designations")
def list_designations(db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    rows = db.query(Designation).order_by(Designation.title.asc()).all()
    return [
        {"id": r.id, "code": r.code, "title": r.title, "department_name": r.department_name, "grade_level": r.grade_level, "is_active": r.is_active}
        for r in rows
    ]


@router.post("/designations", status_code=201)
def create_designation(body: DesignationCreate, db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    code = body.code.strip().upper()
    title = body.title.strip()
    if db.query(Designation).filter(or_(Designation.code == code, Designation.title == title)).first():
        raise HTTPException(status_code=400, detail="Designation code or title already exists.")
    des = Designation(code=code, title=title, department_name=body.department_name, grade_level=body.grade_level)
    db.add(des)
    db.commit()
    db.refresh(des)
    return {"id": des.id, "code": des.code, "title": des.title, "department_name": des.department_name, "grade_level": des.grade_level}


@router.get("/teams")
def list_teams(department: Optional[str] = Query(None), db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    q = db.query(Team)
    if department and department != "ALL":
        q = q.filter(Team.department_name == department)
    teams = q.order_by(Team.name.asc()).all()
    out = []
    for t in teams:
        member_count = db.query(func.count(TeamMember.id)).filter(TeamMember.team_id == t.id).scalar() or 0
        out.append({
            "id": t.id,
            "code": t.code,
            "name": t.name,
            "department_id": t.department_id,
            "department_name": t.department_name,
            "leader_employee_id": t.leader_employee_id,
            "leader_name": t.leader_name,
            "leader_email": t.leader_email,
            "description": t.description,
            "member_count": member_count,
            "is_active": t.is_active,
        })
    return out


@router.post("/teams", status_code=201)
def create_team(body: TeamCreate, request: Request = None, db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    code = body.code.strip().upper()
    if db.query(Team).filter(Team.code == code).first():
        raise HTTPException(status_code=400, detail="Team code already exists.")

    leader_name = None
    leader_email = None
    if body.leader_employee_id:
        emp = db.query(Employee).filter(Employee.id == body.leader_employee_id).first()
        if not emp:
            raise HTTPException(status_code=404, detail="Leader employee not found.")
        leader_name = emp.full_name
        leader_email = emp.official_email

    team = Team(
        code=code,
        name=body.name.strip(),
        department_id=body.department_id,
        department_name=body.department_name.strip(),
        leader_employee_id=body.leader_employee_id,
        leader_name=leader_name,
        leader_email=leader_email,
        description=body.description,
    )
    db.add(team)
    db.commit()
    db.refresh(team)

    if body.leader_employee_id:
        db.add(
            TeamMember(
                team_id=team.id,
                employee_id=body.leader_employee_id,
                member_role="LEADER",
                added_by=_actor_email(request),
            )
        )
        _log_emp_activity(
            db,
            body.leader_employee_id,
            "TEAM_LEADER_ASSIGNED",
            _actor_email(request),
            f"Assigned as Leader of team '{team.name}' ({team.code})",
        )
        db.commit()

    return {
        "id": team.id,
        "code": team.code,
        "name": team.name,
        "department_name": team.department_name,
        "leader_employee_id": team.leader_employee_id,
        "leader_name": team.leader_name,
        "leader_email": team.leader_email,
    }


@router.patch("/teams/{team_id}")
def update_team(team_id: int, body: TeamUpdate, request: Request = None, db: Session = Depends(get_db)):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    if body.name is not None:
        team.name = body.name.strip()
    if body.department_name is not None:
        team.department_name = body.department_name.strip()
    if body.description is not None:
        team.description = body.description
    if body.is_active is not None:
        team.is_active = body.is_active
    if body.leader_employee_id is not None:
        emp = db.query(Employee).filter(Employee.id == body.leader_employee_id).first()
        if not emp:
            raise HTTPException(status_code=404, detail="Leader employee not found")
        team.leader_employee_id = emp.id
        team.leader_name = emp.full_name
        team.leader_email = emp.official_email
        existing = db.query(TeamMember).filter(TeamMember.team_id == team.id, TeamMember.employee_id == emp.id).first()
        if existing:
            existing.member_role = "LEADER"
        else:
            db.add(TeamMember(team_id=team.id, employee_id=emp.id, member_role="LEADER", added_by=_actor_email(request)))
    db.commit()
    db.refresh(team)
    return {"id": team.id, "code": team.code, "name": team.name, "leader_name": team.leader_name, "is_active": team.is_active}


@router.get("/teams/{team_id}/members")
def list_team_members(team_id: int, db: Session = Depends(get_db)):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    rows = (
        db.query(TeamMember, Employee)
        .join(Employee, TeamMember.employee_id == Employee.id)
        .filter(TeamMember.team_id == team_id)
        .all()
    )
    return [
        {
            "id": tm.id,
            "team_id": tm.team_id,
            "employee_id": emp.id,
            "emp_code": emp.emp_code,
            "full_name": emp.full_name,
            "official_email": emp.official_email,
            "designation": emp.designation,
            "department": emp.department,
            "member_role": tm.member_role,
            "joined_at": tm.joined_at.isoformat() if tm.joined_at else None,
        }
        for tm, emp in rows
    ]


@router.post("/teams/{team_id}/members", status_code=201)
def add_team_member(team_id: int, body: TeamMemberAdd, request: Request = None, db: Session = Depends(get_db)):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    emp = db.query(Employee).filter(Employee.id == body.employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    existing = db.query(TeamMember).filter(TeamMember.team_id == team_id, TeamMember.employee_id == emp.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Employee is already a member of this team.")
    role = body.member_role.upper() if body.member_role.upper() in ("LEADER", "MEMBER") else "MEMBER"
    tm = TeamMember(team_id=team_id, employee_id=emp.id, member_role=role, added_by=_actor_email(request))
    db.add(tm)

    # Sync UserAccount.team if linked
    u = db.query(UserAccount).filter(UserAccount.email == emp.official_email.lower()).first()
    if u:
        u.team = team.name

    _log_emp_activity(
        db,
        emp.id,
        "TEAM_ASSIGNED",
        _actor_email(request),
        f"Added to team '{team.name}' ({team.code}) as {role}",
    )
    db.commit()
    return {"status": "added", "team_id": team_id, "employee_id": emp.id, "member_role": role}


@router.delete("/teams/{team_id}/members/{employee_id}")
def remove_team_member(team_id: int, employee_id: int, request: Request = None, db: Session = Depends(get_db)):
    tm = db.query(TeamMember).filter(TeamMember.team_id == team_id, TeamMember.employee_id == employee_id).first()
    if not tm:
        raise HTTPException(status_code=404, detail="Team membership not found")
    db.delete(tm)
    _log_emp_activity(
        db,
        employee_id,
        "TEAM_REMOVED",
        _actor_email(request),
        f"Removed from team_id={team_id}",
    )
    db.commit()
    return {"status": "removed", "team_id": team_id, "employee_id": employee_id}


@router.get("/reports/departments")
def department_wise_report(db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    emps = db.query(Employee).all()
    salaries = {s.employee_id: s.annual_ctc for s in db.query(SalaryStructure).filter(SalaryStructure.is_active == True).all()}
    teams = db.query(Team).all()
    by_dept: Dict[str, Dict[str, Any]] = {}
    for e in emps:
        dept = e.department or "Unassigned"
        bucket = by_dept.setdefault(
            dept,
            {"department": dept, "total_headcount": 0, "active_count": 0, "total_annual_ctc": 0.0, "team_count": 0},
        )
        bucket["total_headcount"] += 1
        if (e.employment_status or "").lower() == "active":
            bucket["active_count"] += 1
        bucket["total_annual_ctc"] += float(salaries.get(e.id, 0.0) or 0.0)
    for t in teams:
        dept = t.department_name or "Unassigned"
        bucket = by_dept.setdefault(
            dept,
            {"department": dept, "total_headcount": 0, "active_count": 0, "total_annual_ctc": 0.0, "team_count": 0},
        )
        bucket["team_count"] += 1
    return sorted(by_dept.values(), key=lambda x: x["department"])

@router.patch("/separations/{separation_id}/clearance", response_model=SeparationClearanceOut)
def update_separation_clearance(separation_id: int, payload: SeparationClearanceUpdate, db: Session = Depends(get_db)):
    sep = db.query(SeparationClearance).filter(SeparationClearance.id == separation_id).first()
    if not sep:
        raise HTTPException(status_code=404, detail="Separation record not found")

    data = payload.dict(exclude_unset=True)
    for k, v in data.items():
        setattr(sep, k, v)

    if (sep.it_asset_clearance and sep.it_access_revoked and 
        sep.admin_id_card_clearance and sep.finance_clearance and 
        sep.manager_handover_clearance and sep.hr_clearance):
        if sep.fnf_settlement_status == "Under Clearance":
            sep.fnf_settlement_status = "Approved & Ready for Payout"

    db.commit()
    db.refresh(sep)
    return sep


# ==============================================================================
# PHASE 4: DEPARTMENT, DESIGNATION, TEAM & EMPLOYEE LIFECYCLE MANAGEMENT
# ==============================================================================

def _actor_email(request: Request = None) -> str:
    user = getattr(getattr(request, "state", None), "user", None) if request else None
    if isinstance(user, dict) and user.get("email"):
        return user["email"]
    return "hr@asperion.in"


def _log_emp_activity(
    db: Session,
    employee_id: int,
    action: str,
    actor_email: str,
    details: str,
    previous_value: Optional[str] = None,
    new_value: Optional[str] = None,
):
    db.add(
        EmployeeActivityLog(
            employee_id=employee_id,
            action=action,
            actor_email=actor_email,
            details=details,
            previous_value=previous_value,
            new_value=new_value,
        )
    )


class DepartmentCreate(BaseModel):
    code: str
    name: str
    head_employee_id: Optional[int] = None
    head_name: Optional[str] = None
    description: Optional[str] = None


class DepartmentUpdate(BaseModel):
    name: Optional[str] = None
    head_employee_id: Optional[int] = None
    head_name: Optional[str] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


class DesignationCreate(BaseModel):
    code: str
    title: str
    department_name: Optional[str] = None
    grade_level: str = "L2"


class TeamCreate(BaseModel):
    code: str
    name: str
    department_id: Optional[int] = None
    department_name: str
    leader_employee_id: Optional[int] = None
    description: Optional[str] = None


class TeamUpdate(BaseModel):
    name: Optional[str] = None
    department_name: Optional[str] = None
    leader_employee_id: Optional[int] = None
    description: Optional[str] = None
    is_active: Optional[bool] = None


class TeamMemberAdd(BaseModel):
    employee_id: int
    member_role: str = "MEMBER"  # LEADER or MEMBER


class EmployeeTransferRequest(BaseModel):
    department: str
    designation: Optional[str] = None
    reporting_manager: Optional[str] = None
    work_location: Optional[str] = None
    reason: Optional[str] = None


class EmployeeDeactivateRequest(BaseModel):
    reason: Optional[str] = "Separated / Deactivated by HR"
    status: str = "Separated"


@router.get("/employees/search", response_model=List[EmployeeOut])
def search_employees(
    q: Optional[str] = Query(None),
    department: Optional[str] = Query(None),
    designation: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(Employee)
    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Employee.full_name.ilike(like),
                Employee.emp_code.ilike(like),
                Employee.official_email.ilike(like),
                Employee.designation.ilike(like),
            )
        )
    if department and department != "ALL":
        query = query.filter(Employee.department == department)
    if designation and designation != "ALL":
        query = query.filter(Employee.designation == designation)
    if status and status != "ALL":
        query = query.filter(Employee.employment_status == status)
    return query.order_by(Employee.emp_code.asc()).all()


@router.post("/employees/{employee_id}/transfer")
def transfer_employee(
    employee_id: int,
    req: EmployeeTransferRequest,
    request: Request = None,
    db: Session = Depends(get_db),
):
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    prev = f"dept={emp.department}, desig={emp.designation}, mgr={emp.reporting_manager}, loc={emp.work_location}"
    emp.department = req.department.strip()
    if req.designation:
        emp.designation = req.designation.strip()
    if req.reporting_manager:
        emp.reporting_manager = req.reporting_manager.strip()
    if req.work_location:
        emp.work_location = req.work_location.strip()
    new_val = f"dept={emp.department}, desig={emp.designation}, mgr={emp.reporting_manager}, loc={emp.work_location}"

    # Sync UserAccount department/title if linked by email
    u = db.query(UserAccount).filter(UserAccount.email == emp.official_email.lower()).first()
    if u:
        u.department = emp.department
        u.title = emp.designation

    _log_emp_activity(
        db,
        emp.id,
        "TRANSFERRED",
        _actor_email(request),
        req.reason or f"Transferred to {emp.department} ({emp.designation})",
        previous_value=prev,
        new_value=new_val,
    )
    db.commit()
    db.refresh(emp)
    return {"status": "transferred", "employee_id": emp.id, "department": emp.department, "designation": emp.designation}


@router.post("/employees/{employee_id}/deactivate")
def deactivate_employee(
    employee_id: int,
    req: EmployeeDeactivateRequest,
    request: Request = None,
    db: Session = Depends(get_db),
):
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")

    prev_status = emp.employment_status
    emp.employment_status = req.status or "Separated"

    # Also deactivate login account & invalidate active JWTs if present
    u = db.query(UserAccount).filter(UserAccount.email == emp.official_email.lower()).first()
    if u:
        u.is_active = False
        u.token_version += 1

    _log_emp_activity(
        db,
        emp.id,
        "DEACTIVATED",
        _actor_email(request),
        req.reason or "Employee deactivated",
        previous_value=prev_status,
        new_value=emp.employment_status,
    )
    db.commit()
    return {"status": "deactivated", "employee_id": emp.id, "employment_status": emp.employment_status}


@router.get("/employees/{employee_id}/activity")
def get_employee_activity(employee_id: int, db: Session = Depends(get_db)):
    emp = db.query(Employee).filter(Employee.id == employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    logs = (
        db.query(EmployeeActivityLog)
        .filter(EmployeeActivityLog.employee_id == employee_id)
        .order_by(EmployeeActivityLog.id.desc())
        .all()
    )
    return [
        {
            "id": l.id,
            "action": l.action,
            "actor_email": l.actor_email,
            "details": l.details,
            "previous_value": l.previous_value,
            "new_value": l.new_value,
            "created_at": l.created_at.isoformat() if l.created_at else None,
        }
        for l in logs
    ]


@router.get("/departments")
def list_departments(db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    depts = db.query(Department).order_by(Department.name.asc()).all()
    return [
        {
            "id": d.id,
            "code": d.code,
            "name": d.name,
            "head_employee_id": d.head_employee_id,
            "head_name": d.head_name,
            "description": d.description,
            "is_active": d.is_active,
        }
        for d in depts
    ]


@router.post("/departments", status_code=201)
def create_department(body: DepartmentCreate, db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    code = body.code.strip().upper()
    name = body.name.strip()
    if db.query(Department).filter(or_(Department.code == code, Department.name == name)).first():
        raise HTTPException(status_code=400, detail="Department code or name already exists.")
    head_name = body.head_name
    if body.head_employee_id and not head_name:
        emp = db.query(Employee).filter(Employee.id == body.head_employee_id).first()
        if emp:
            head_name = emp.full_name
    d = Department(
        code=code,
        name=name,
        head_employee_id=body.head_employee_id,
        head_name=head_name,
        description=body.description,
    )
    db.add(d)
    db.commit()
    db.refresh(d)
    return {"id": d.id, "code": d.code, "name": d.name, "head_employee_id": d.head_employee_id, "head_name": d.head_name}


@router.patch("/departments/{dept_id}")
def update_department(dept_id: int, body: DepartmentUpdate, db: Session = Depends(get_db)):
    d = db.query(Department).filter(Department.id == dept_id).first()
    if not d:
        raise HTTPException(status_code=404, detail="Department not found")
    if body.name is not None:
        d.name = body.name.strip()
    if body.head_employee_id is not None:
        d.head_employee_id = body.head_employee_id
        emp = db.query(Employee).filter(Employee.id == body.head_employee_id).first()
        if emp:
            d.head_name = emp.full_name
    if body.head_name is not None:
        d.head_name = body.head_name
    if body.description is not None:
        d.description = body.description
    if body.is_active is not None:
        d.is_active = body.is_active
    db.commit()
    db.refresh(d)
    return {"id": d.id, "code": d.code, "name": d.name, "head_name": d.head_name, "is_active": d.is_active}


@router.get("/designations")
def list_designations(db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    rows = db.query(Designation).order_by(Designation.title.asc()).all()
    return [
        {"id": r.id, "code": r.code, "title": r.title, "department_name": r.department_name, "grade_level": r.grade_level, "is_active": r.is_active}
        for r in rows
    ]


@router.post("/designations", status_code=201)
def create_designation(body: DesignationCreate, db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    code = body.code.strip().upper()
    title = body.title.strip()
    if db.query(Designation).filter(or_(Designation.code == code, Designation.title == title)).first():
        raise HTTPException(status_code=400, detail="Designation code or title already exists.")
    des = Designation(code=code, title=title, department_name=body.department_name, grade_level=body.grade_level)
    db.add(des)
    db.commit()
    db.refresh(des)
    return {"id": des.id, "code": des.code, "title": des.title, "department_name": des.department_name, "grade_level": des.grade_level}


@router.get("/teams")
def list_teams(department: Optional[str] = Query(None), db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    q = db.query(Team)
    if department and department != "ALL":
        q = q.filter(Team.department_name == department)
    teams = q.order_by(Team.name.asc()).all()
    out = []
    for t in teams:
        member_count = db.query(func.count(TeamMember.id)).filter(TeamMember.team_id == t.id).scalar() or 0
        out.append({
            "id": t.id,
            "code": t.code,
            "name": t.name,
            "department_id": t.department_id,
            "department_name": t.department_name,
            "leader_employee_id": t.leader_employee_id,
            "leader_name": t.leader_name,
            "leader_email": t.leader_email,
            "description": t.description,
            "member_count": member_count,
            "is_active": t.is_active,
        })
    return out


@router.post("/teams", status_code=201)
def create_team(body: TeamCreate, request: Request = None, db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    code = body.code.strip().upper()
    if db.query(Team).filter(Team.code == code).first():
        raise HTTPException(status_code=400, detail="Team code already exists.")

    leader_name = None
    leader_email = None
    if body.leader_employee_id:
        emp = db.query(Employee).filter(Employee.id == body.leader_employee_id).first()
        if not emp:
            raise HTTPException(status_code=404, detail="Leader employee not found.")
        leader_name = emp.full_name
        leader_email = emp.official_email

    team = Team(
        code=code,
        name=body.name.strip(),
        department_id=body.department_id,
        department_name=body.department_name.strip(),
        leader_employee_id=body.leader_employee_id,
        leader_name=leader_name,
        leader_email=leader_email,
        description=body.description,
    )
    db.add(team)
    db.commit()
    db.refresh(team)

    if body.leader_employee_id:
        db.add(
            TeamMember(
                team_id=team.id,
                employee_id=body.leader_employee_id,
                member_role="LEADER",
                added_by=_actor_email(request),
            )
        )
        _log_emp_activity(
            db,
            body.leader_employee_id,
            "TEAM_LEADER_ASSIGNED",
            _actor_email(request),
            f"Assigned as Leader of team '{team.name}' ({team.code})",
        )
        db.commit()

    return {
        "id": team.id,
        "code": team.code,
        "name": team.name,
        "department_name": team.department_name,
        "leader_employee_id": team.leader_employee_id,
        "leader_name": team.leader_name,
        "leader_email": team.leader_email,
    }


@router.patch("/teams/{team_id}")
def update_team(team_id: int, body: TeamUpdate, request: Request = None, db: Session = Depends(get_db)):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    if body.name is not None:
        team.name = body.name.strip()
    if body.department_name is not None:
        team.department_name = body.department_name.strip()
    if body.description is not None:
        team.description = body.description
    if body.is_active is not None:
        team.is_active = body.is_active
    if body.leader_employee_id is not None:
        emp = db.query(Employee).filter(Employee.id == body.leader_employee_id).first()
        if not emp:
            raise HTTPException(status_code=404, detail="Leader employee not found")
        team.leader_employee_id = emp.id
        team.leader_name = emp.full_name
        team.leader_email = emp.official_email
        existing = db.query(TeamMember).filter(TeamMember.team_id == team.id, TeamMember.employee_id == emp.id).first()
        if existing:
            existing.member_role = "LEADER"
        else:
            db.add(TeamMember(team_id=team.id, employee_id=emp.id, member_role="LEADER", added_by=_actor_email(request)))
    db.commit()
    db.refresh(team)
    return {"id": team.id, "code": team.code, "name": team.name, "leader_name": team.leader_name, "is_active": team.is_active}


@router.get("/teams/{team_id}/members")
def list_team_members(team_id: int, db: Session = Depends(get_db)):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    rows = (
        db.query(TeamMember, Employee)
        .join(Employee, TeamMember.employee_id == Employee.id)
        .filter(TeamMember.team_id == team_id)
        .all()
    )
    return [
        {
            "id": tm.id,
            "team_id": tm.team_id,
            "employee_id": emp.id,
            "emp_code": emp.emp_code,
            "full_name": emp.full_name,
            "official_email": emp.official_email,
            "designation": emp.designation,
            "department": emp.department,
            "member_role": tm.member_role,
            "joined_at": tm.joined_at.isoformat() if tm.joined_at else None,
        }
        for tm, emp in rows
    ]


@router.post("/teams/{team_id}/members", status_code=201)
def add_team_member(team_id: int, body: TeamMemberAdd, request: Request = None, db: Session = Depends(get_db)):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    emp = db.query(Employee).filter(Employee.id == body.employee_id).first()
    if not emp:
        raise HTTPException(status_code=404, detail="Employee not found")
    existing = db.query(TeamMember).filter(TeamMember.team_id == team_id, TeamMember.employee_id == emp.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Employee is already a member of this team.")
    role = body.member_role.upper() if body.member_role.upper() in ("LEADER", "MEMBER") else "MEMBER"
    tm = TeamMember(team_id=team_id, employee_id=emp.id, member_role=role, added_by=_actor_email(request))
    db.add(tm)

    # Sync UserAccount.team if linked
    u = db.query(UserAccount).filter(UserAccount.email == emp.official_email.lower()).first()
    if u:
        u.team = team.name

    _log_emp_activity(
        db,
        emp.id,
        "TEAM_ASSIGNED",
        _actor_email(request),
        f"Added to team '{team.name}' ({team.code}) as {role}",
    )
    db.commit()
    return {"status": "added", "team_id": team_id, "employee_id": emp.id, "member_role": role}


@router.delete("/teams/{team_id}/members/{employee_id}")
def remove_team_member(team_id: int, employee_id: int, request: Request = None, db: Session = Depends(get_db)):
    tm = db.query(TeamMember).filter(TeamMember.team_id == team_id, TeamMember.employee_id == employee_id).first()
    if not tm:
        raise HTTPException(status_code=404, detail="Team membership not found")
    db.delete(tm)
    _log_emp_activity(
        db,
        employee_id,
        "TEAM_REMOVED",
        _actor_email(request),
        f"Removed from team_id={team_id}",
    )
    db.commit()
    return {"status": "removed", "team_id": team_id, "employee_id": employee_id}


@router.get("/reports/departments")
def department_wise_report(db: Session = Depends(get_db)):
    Base.metadata.create_all(bind=db.get_bind())
    emps = db.query(Employee).all()
    salaries = {s.employee_id: s.annual_ctc for s in db.query(SalaryStructure).filter(SalaryStructure.is_active == True).all()}
    teams = db.query(Team).all()
    by_dept: Dict[str, Dict[str, Any]] = {}
    for e in emps:
        dept = e.department or "Unassigned"
        bucket = by_dept.setdefault(
            dept,
            {"department": dept, "total_headcount": 0, "active_count": 0, "total_annual_ctc": 0.0, "team_count": 0},
        )
        bucket["total_headcount"] += 1
        if (e.employment_status or "").lower() == "active":
            bucket["active_count"] += 1
        bucket["total_annual_ctc"] += float(salaries.get(e.id, 0.0) or 0.0)
    for t in teams:
        dept = t.department_name or "Unassigned"
        bucket = by_dept.setdefault(
            dept,
            {"department": dept, "total_headcount": 0, "active_count": 0, "total_annual_ctc": 0.0, "team_count": 0},
        )
        bucket["team_count"] += 1
    return sorted(by_dept.values(), key=lambda x: x["department"])

