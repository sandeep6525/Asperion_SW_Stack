"""
Asperion Enterprise OS - Dynamic Role & Permission-Aware Executive Dashboard API.
Aggregates live SQL KPI metrics filtered by the authenticated user's role, department, and module permissions.
"""
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.security import get_data_scope_context, is_module_allowed
from app.database import get_db
from app.models.cybersecurity import SecurityIncident
from app.models.finance import APBill, Invoice
from app.models.governance import ComplianceCalendarItem
from app.models.hrms import Candidate, Employee
from app.models.infrastructure import CloudAccount, ITAsset
from app.models.pmo import Project
from app.models.procurement import Vendor

router = APIRouter(prefix="/dashboard", tags=["Executive Dashboard"])


@router.get("/overview")
def get_dashboard_overview(request: Request = None, db: Session = Depends(get_db)):
    user: Dict[str, Any] = getattr(request.state, "user", None) if request is not None else None
    if request is not None and not user:
        raise HTTPException(status_code=401, detail="Authentication required.")
    user = user or {"role": "DIRECTOR", "modules": ["all"]}

    role = str(user.get("role", "")).upper().strip()
    modules = list(user.get("modules") or [])
    is_director = role == "DIRECTOR" or "all" in modules

    kpis: Dict[str, Any] = {}
    authorized_pillars: list[str] = []

    if is_director or is_module_allowed(modules, ["finance", "finance-workbench"]):
        authorized_pillars.append("financials")
        kpis["financials"] = {
            "total_invoiced_inr": db.query(func.sum(Invoice.total_invoice_value)).scalar() or 0.0,
            "collections_received_inr": db.query(func.sum(Invoice.amount_received)).scalar() or 0.0,
            "accounts_receivable_outstanding_inr": db.query(func.sum(Invoice.outstanding_balance)).scalar() or 0.0,
            "accounts_payable_due_inr": db.query(func.sum(APBill.net_payable)).filter(APBill.approval_status != "Paid").scalar() or 0.0,
        }

    if is_director or is_module_allowed(modules, ["hrms"]):
        authorized_pillars.append("people_hrms")
        hrms_scope = get_data_scope_context(db, user, "hrms")
        emp_q = db.query(Employee).filter(Employee.employment_status == "Active")
        cand_q = db.query(Candidate).filter(Candidate.stage.notin_(["Rejected", "Accepted"]))
        if not is_director and not hrms_scope["is_global"] and hrms_scope["department_names"]:
            dept_names = list(hrms_scope["department_names"])
            emp_q = emp_q.filter(func.lower(Employee.department).in_(dept_names))
        kpis["people_hrms"] = {
            "active_headcount": emp_q.count(),
            "candidates_in_pipeline": cand_q.count(),
        }

    if is_director or is_module_allowed(modules, ["pmo"]):
        authorized_pillars.append("delivery_pmo")
        kpis["delivery_pmo"] = {
            "active_projects": db.query(Project).filter(Project.status.in_(["In Progress", "Planning"])).count(),
        }

    if is_director or is_module_allowed(modules, ["governance"]):
        authorized_pillars.append("governance_compliance")
        kpis["governance_compliance"] = {
            "upcoming_statutory_filings": db.query(ComplianceCalendarItem).filter(ComplianceCalendarItem.status == "Upcoming").count(),
        }

    if is_director or is_module_allowed(modules, ["secops"]):
        authorized_pillars.append("secops")
        kpis["secops"] = {
            "active_security_incidents": db.query(SecurityIncident).filter(SecurityIncident.status.notin_(["Closed", "Recovered"])).count(),
            "cert_in_sla_critical_alerts": db.query(SecurityIncident)
            .filter(
                SecurityIncident.cert_in_reporting_required == True,
                SecurityIncident.cert_in_status.in_(["Drafted", "Not Required"]),
            )
            .count(),
        }

    if is_director or is_module_allowed(modules, ["procurement"]):
        authorized_pillars.append("procurement")
        kpis["procurement"] = {
            "active_vendors": db.query(Vendor).filter(Vendor.is_active == True).count(),
        }

    if is_director or is_module_allowed(modules, ["infrastructure", "ai-cloud"]):
        authorized_pillars.append("infrastructure")
        kpis["infrastructure"] = {
            "managed_assets": db.query(ITAsset).count(),
            "cloud_accounts": db.query(CloudAccount).count(),
            "monthly_cloud_spend_inr": db.query(func.sum(CloudAccount.current_month_spend_inr)).scalar() or 0.0,
        }

    return {
        "status": "success",
        "company": "ASPERION DIGITAL TECHNOLOGIES (OPC) PRIVATE LIMITED",
        "cin": "U85500KA2026OPC222069",
        "viewer": {
            "user_uid": user.get("user_uid"),
            "name": user.get("name"),
            "role": role,
            "department": user.get("department"),
            "authorized_pillars": authorized_pillars,
        },
        "kpis": kpis,
    }
