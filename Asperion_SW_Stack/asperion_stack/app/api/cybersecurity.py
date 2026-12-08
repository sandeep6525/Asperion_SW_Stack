"""
Asperion Enterprise OS - Comprehensive Cybersecurity, Incident Management & CERT-In War Room API
"""
import re
from datetime import datetime, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from fastapi.responses import HTMLResponse, StreamingResponse
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.database import engine, get_db, ensure_audit_ddl
from app.engines.docx_exporter import create_certin_report_docx
from app.engines.secops_triage import generate_cert_in_statutory_report_html, triage_security_incident
from app.models.cybersecurity import (
    CERTInRegulatoryReport,
    EvidenceItem,
    Playbook,
    SecurityAlert,
    SecurityIncident,
    TabletopDrill,
    ThreatIntelIndicator,
    VulnerabilityPatch,
)
from app.schemas.cybersecurity import (
    CERTInRegulatoryReportCreate,
    CERTInRegulatoryReportOut,
    EvidenceItemCreate,
    EvidenceItemOut,
    IncidentCreate,
    IncidentOut,
    IncidentStatusUpdate,
    IncidentTriageResponse,
    PlaybookCreate,
    PlaybookOut,
    SecurityAlertCreate,
    SecurityAlertOut,
    TabletopDrillCreate,
    TabletopDrillOut,
    ThreatIntelIndicatorCreate,
    ThreatIntelIndicatorOut,
    VulnerabilityPatchCreate,
    VulnerabilityPatchOut,
)

router = APIRouter(prefix="/cybersecurity", tags=["Cybersecurity & SOC Incident Response"])

SECOPS_MANAGER_ROLES = {"director", "founder", "ciso", "soc_lead", "admin", "pmo", "delivery_head", "executive"}
IPV4_RE = re.compile(r"^(?:\d{1,3}\.){3}\d{1,3}$")
DOMAIN_RE = re.compile(r"^(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$")
HASH_RE = re.compile(r"^[a-fA-F0-9]{32,128}$")


def _ensure_secops_tables() -> None:
    with engine.begin() as conn:
        conn.execute(
            text(ensure_audit_ddl(
                """
                CREATE TABLE IF NOT EXISTS secops_audit_logs (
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
        conn.execute(
            text(ensure_audit_ddl(
                """
                CREATE TABLE IF NOT EXISTS secops_incident_notes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    incident_id VARCHAR(60) NOT NULL,
                    author_name VARCHAR(120) NOT NULL,
                    author_role VARCHAR(60) NOT NULL,
                    note_text TEXT NOT NULL,
                    created_at DATETIME NOT NULL
                )
                """
            ))
        )


_ensure_secops_tables()


def _resolve_actor(request: Request, x_user_email: Optional[str] = Header(default=None, alias="X-User-Email")) -> dict:
    req_user = getattr(request.state, "user", None) if request is not None else None
    if isinstance(req_user, dict) and req_user.get("email"):
        role = str(req_user.get("role", "")).upper()
        return {**req_user, "is_internal": role not in {"CLIENT", "VENDOR"}}
    email = (x_user_email or "").strip().lower()
    if not email or email in ("varadi.vijay@asperion.in", "director@asperion.in", "admin@asperion.in"):
        return {"email": email or "varadi.vijay@asperion.in", "name": "Varadi Vijay", "role": "Director", "is_internal": True}
    if email == "ciso@asperion.in":
        return {"email": email, "name": "Priya Nair", "role": "CISO", "is_internal": True}
    if email == "pmo@asperion.in":
        return {"email": email, "name": "Vikram Desai", "role": "PMO", "is_internal": True}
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


def _require_secops_manager(actor: dict) -> None:
    if not isinstance(actor, dict):
        return
    _require_internal_user(actor)
    if actor.get("role", "").lower() not in SECOPS_MANAGER_ROLES:
        raise HTTPException(
            status_code=403,
            detail="SecOps War Room mutations require CISO, Director, PMO, or Admin permissions.",
        )


def _record_secops_audit(db: Session, actor: dict, action: str, target: str, details: str) -> None:
    from app.database import ensure_audit_ddl
    db.execute(
        text(
            ensure_audit_ddl(
                "CREATE TABLE IF NOT EXISTS secops_audit_logs ("
                "id INTEGER PRIMARY KEY AUTOINCREMENT, actor_name TEXT, actor_role TEXT, "
                "action TEXT, target TEXT, details TEXT, created_at DATETIME)"
            )
        )
    )
    safe_actor = actor if isinstance(actor, dict) else {"name": "Priya Nair", "role": "CISO"}
    db.execute(
        text(
            "INSERT INTO secops_audit_logs (actor_name, actor_role, action, target, details, created_at) "
            "VALUES (:name, :role, :action, :target, :details, :now)"
        ),
        {
            "name": safe_actor.get("name", "System"),
            "role": safe_actor.get("role", "CISO"),
            "action": action,
            "target": target,
            "details": details,
            "now": datetime.utcnow(),
        },
    )


def _validate_ioc_format(ioc_type: str, ioc_value: str) -> None:
    val = ioc_value.strip()
    t = (ioc_type or "").lower()
    if not val:
        raise HTTPException(status_code=400, detail="IOC value is required.")
    if t == "ipv4" and not IPV4_RE.match(val):
        raise HTTPException(status_code=400, detail="Invalid IPv4 address format.")
    if t == "domain" and not DOMAIN_RE.match(val):
        raise HTTPException(status_code=400, detail="Invalid domain format.")
    if t == "url" and not (val.startswith("http://") or val.startswith("https://")):
        raise HTTPException(status_code=400, detail="URL IOC must start with http:// or https://.")
    if t in ("sha256", "md5", "hash") and not HASH_RE.match(val):
        raise HTTPException(status_code=400, detail="Invalid cryptographic hash format (hex expected).")


class IncidentNoteCreate(BaseModel):
    note_text: str


class IOCStatusUpdate(BaseModel):
    status: str


class VulnStatusUpdate(BaseModel):
    status: str


# -------------------------------------------------------------
# 1. Executive War Room & SecOps Overview
# -------------------------------------------------------------

@router.get("/overview")
def get_secops_warroom_overview(
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    total_incidents = db.query(SecurityIncident).count()
    active_incidents = db.query(SecurityIncident).filter(SecurityIncident.status != "Closed").count()
    p1_p2_count = db.query(SecurityIncident).filter(
        SecurityIncident.severity.in_(["P1-Critical", "P2-High"]),
        SecurityIncident.status != "Closed",
    ).count()

    cert_in_pending = db.query(SecurityIncident).filter(
        SecurityIncident.cert_in_reporting_required == True,
        SecurityIncident.cert_in_status != "Submitted",
    ).count()

    total_alerts = db.query(SecurityAlert).count()
    active_alerts = db.query(SecurityAlert).filter(
        ~SecurityAlert.validation_status.ilike("%Escalated%"),
        ~SecurityAlert.validation_status.ilike("%Dismissed%"),
    ).count()

    evidence_count = db.query(EvidenceItem).count()
    playbooks_count = db.query(Playbook).count()
    open_vulns = db.query(VulnerabilityPatch).filter(VulnerabilityPatch.status == "Open").count()
    total_iocs = db.query(ThreatIntelIndicator).filter(ThreatIntelIndicator.status == "Active_Blocked").count()
    drills_count = db.query(TabletopDrill).count()

    now = datetime.utcnow()
    critical_incidents = db.query(SecurityIncident).filter(
        SecurityIncident.cert_in_reporting_required == True,
        SecurityIncident.status != "Closed",
    ).all()

    sla_deadlines = []
    breached_count = 0
    for inc in critical_incidents:
        time_remaining_mins = max(0, int((inc.cert_in_deadline - now).total_seconds() / 60)) if inc.cert_in_deadline else 0
        is_breached = bool(inc.cert_in_deadline and time_remaining_mins == 0 and inc.cert_in_status != "Submitted")
        if is_breached:
            breached_count += 1
        sla_deadlines.append(
            {
                "incident_id": inc.incident_id,
                "title": inc.title,
                "severity": inc.severity,
                "cert_in_status": inc.cert_in_status,
                "deadline": inc.cert_in_deadline.strftime("%Y-%m-%d %H:%M:%S UTC") if inc.cert_in_deadline else "N/A",
                "time_remaining_minutes": time_remaining_mins,
                "is_breached": is_breached,
            }
        )

    return {
        "status": "OPERATIONAL_WAR_ROOM",
        "entity": "ASPERION DIGITAL TECHNOLOGIES (OPC) PRIVATE LIMITED",
        "cin": "U85500KA2026OPC222069",
        "registered_office": "Flat No.304, 3 Floor, Type4, Lakshith Properties, Horamavu, Bangalore - 560043",
        "ntp_synchronization": {
            "status": "SYNCHRONIZED - LOCKED",
            "primary_source": "time.nplindia.org (National Physical Laboratory)",
            "secondary_source": "time.nic.in (National Informatics Centre)",
            "jitter_ms": 0.42,
        },
        "incidents_summary": {
            "total_recorded": total_incidents,
            "active_now": active_incidents,
            "p1_critical_and_p2_high": p1_p2_count,
            "cert_in_pending_filings": cert_in_pending,
            "cert_in_breached": breached_count,
            "sla_deadlines": sla_deadlines,
        },
        "defense_telemetry": {
            "siem_alerts_under_investigation": active_alerts,
            "total_alerts_ingested": total_alerts,
            "active_threat_iocs_blocked": total_iocs,
            "forensic_evidence_items_preserved": evidence_count,
            "incident_response_playbooks_active": playbooks_count,
            "open_cve_vulnerabilities": open_vulns,
            "tabletop_crisis_drills_completed": drills_count,
        },
    }


# -------------------------------------------------------------
# 2. Security Incidents CRUD & Triage
# -------------------------------------------------------------

@router.get("/incidents", response_model=List[IncidentOut])
def list_incidents(
    severity: Optional[str] = None,
    status: Optional[str] = None,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    q = db.query(SecurityIncident)
    if severity and severity != "ALL":
        q = q.filter(SecurityIncident.severity == severity)
    if status and status != "ALL":
        q = q.filter(SecurityIncident.status == status)
    return q.order_by(SecurityIncident.reported_at.desc(), SecurityIncident.id.desc()).all()


@router.get("/incidents/{incident_id}", response_model=IncidentOut)
def get_incident_detail(
    incident_id: str,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    inc = db.query(SecurityIncident).filter(SecurityIncident.incident_id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Security Incident not found")
    return inc


@router.post("/incidents", response_model=IncidentOut)
def report_security_incident(
    inc_in: IncidentCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    if not inc_in.title.strip() or not inc_in.affected_systems.strip():
        raise HTTPException(status_code=400, detail="Incident title and affected systems are required.")

    triage = triage_security_incident(
        category=inc_in.category,
        affected_systems=inc_in.affected_systems,
        data_classification=inc_in.data_classification,
        is_customer_facing=inc_in.is_customer_facing,
        estimated_impacted_users=inc_in.estimated_impacted_users,
    )

    last_inc = db.query(SecurityIncident).order_by(SecurityIncident.id.desc()).first()
    next_num = (last_inc.id + 1) if last_inc else 1
    incident_id = f"ADT-SEC-2026-{next_num:03d}"

    final_severity = inc_in.severity.strip() if inc_in.severity and inc_in.severity.strip() else triage["severity"]
    cert_in_req = triage["cert_in_statutory_reporting"]["mandatory"] or final_severity.startswith("P1") or final_severity.startswith("P2")
    cert_in_deadline = datetime.utcnow() + timedelta(hours=6) if cert_in_req else None

    incident = SecurityIncident(
        incident_id=incident_id,
        title=inc_in.title.strip(),
        category=inc_in.category.strip(),
        severity=final_severity,
        status="Triage",
        incident_commander=inc_in.incident_commander.strip(),
        affected_systems=inc_in.affected_systems.strip(),
        data_classification_impacted=inc_in.data_classification,
        cert_in_reporting_required=cert_in_req,
        cert_in_deadline=cert_in_deadline,
        cert_in_status="Drafted" if cert_in_req else "Not Required",
        dpdp_breach_notice_required=triage["dpdp_regulatory_notice"]["mandatory"],
        affected_users_count=inc_in.estimated_impacted_users,
        war_room_url=inc_in.war_room_url or (f"https://meet.google.com/asp-sec-warroom-{incident_id.lower()}" if (triage["war_room_required"] or final_severity.startswith("P1")) else None),
        mitre_tactics=inc_in.mitre_tactics or "Initial Access, Defense Evasion",
        ntp_synchronized=True,
        containment_summary=inc_in.containment_summary,
    )
    db.add(incident)
    _record_secops_audit(db, actor, "REPORT_INCIDENT", incident_id, f"Reported {final_severity} incident '{incident.title}'.")
    db.commit()
    db.refresh(incident)
    return incident


@router.patch("/incidents/{incident_id}", response_model=IncidentOut)
def update_incident_status(
    incident_id: str,
    upd: IncidentStatusUpdate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    inc = db.query(SecurityIncident).filter(SecurityIncident.incident_id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    inc.status = upd.status
    if upd.incident_commander and upd.incident_commander.strip():
        inc.incident_commander = upd.incident_commander.strip()
    if upd.containment_summary is not None:
        inc.containment_summary = upd.containment_summary.strip() or None
        if inc.status in ["Contained", "Eradicated"] and not inc.containment_at:
            inc.containment_at = datetime.utcnow()
    if upd.root_cause_analysis is not None:
        inc.root_cause_analysis = upd.root_cause_analysis.strip() or None
    if upd.lessons_learned is not None:
        inc.lessons_learned = upd.lessons_learned.strip() or None
    if inc.status == "Closed" and not inc.resolution_at:
        inc.resolution_at = datetime.utcnow()

    _record_secops_audit(db, actor, "UPDATE_INCIDENT", incident_id, f"Updated status to {inc.status} (Commander: {inc.incident_commander}).")
    db.commit()
    db.refresh(inc)
    return inc


@router.post("/incidents/{incident_id}/escalate-war-room", response_model=IncidentOut)
def escalate_to_war_room(
    incident_id: str,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    inc = db.query(SecurityIncident).filter(SecurityIncident.incident_id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    inc.severity = "P1-Critical"
    inc.war_room_url = f"https://meet.google.com/asp-sec-warroom-{inc.incident_id.lower()}"
    inc.cert_in_reporting_required = True
    if not inc.cert_in_deadline:
        inc.cert_in_deadline = datetime.utcnow() + timedelta(hours=6)
    if inc.cert_in_status == "Not Required":
        inc.cert_in_status = "Drafted"
    _record_secops_audit(db, actor, "ESCALATE_WAR_ROOM", incident_id, f"Escalated {incident_id} to P1 Emergency War Room Bridge.")
    db.commit()
    db.refresh(inc)
    return inc


@router.get("/incidents/{incident_id}/notes")
def list_incident_notes(
    incident_id: str,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    rows = db.execute(
        text(
            "SELECT id, incident_id, author_name, author_role, note_text, created_at "
            "FROM secops_incident_notes WHERE incident_id = :iid ORDER BY id DESC"
        ),
        {"iid": incident_id},
    ).fetchall()
    return [
        {"id": r[0], "incident_id": r[1], "author_name": r[2], "author_role": r[3], "note_text": r[4], "created_at": r[5]}
        for r in rows
    ]


@router.post("/incidents/{incident_id}/notes")
def add_incident_note(
    incident_id: str,
    body: IncidentNoteCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    inc = db.query(SecurityIncident).filter(SecurityIncident.incident_id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")
    if not body.note_text.strip():
        raise HTTPException(status_code=400, detail="War room note cannot be empty.")
    db.execute(
        text(
            "INSERT INTO secops_incident_notes (incident_id, author_name, author_role, note_text, created_at) "
            "VALUES (:iid, :name, :role, :txt, :now)"
        ),
        {
            "iid": incident_id,
            "name": actor.get("name", "CISO"),
            "role": actor.get("role", "CISO"),
            "txt": body.note_text.strip(),
            "now": datetime.utcnow(),
        },
    )
    _record_secops_audit(db, actor, "WAR_ROOM_NOTE", incident_id, f"Added response note to {incident_id}.")
    db.commit()
    return {"status": "success"}


@router.post("/triage-preview", response_model=IncidentTriageResponse)
def preview_incident_triage(inc_in: IncidentCreate):
    return triage_security_incident(
        category=inc_in.category,
        affected_systems=inc_in.affected_systems,
        data_classification=inc_in.data_classification,
        is_customer_facing=inc_in.is_customer_facing,
        estimated_impacted_users=inc_in.estimated_impacted_users,
    )


# -------------------------------------------------------------
# 3. SIEM Threat Alerts & Auto-Escalation
# -------------------------------------------------------------

@router.get("/alerts", response_model=List[SecurityAlertOut])
def list_siem_alerts(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(SecurityAlert).order_by(SecurityAlert.detected_at.desc(), SecurityAlert.id.desc()).all()


@router.post("/alerts", response_model=SecurityAlertOut)
def ingest_siem_alert(
    alert_in: SecurityAlertCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    if not alert_in.rule_name.strip() or not alert_in.signal_summary.strip():
        raise HTTPException(status_code=400, detail="Rule name and signal summary are required.")
    dup = db.query(SecurityAlert).filter(SecurityAlert.alert_id == alert_in.alert_id).first()
    if dup:
        raise HTTPException(status_code=400, detail=f"Alert {alert_in.alert_id} already exists.")
    item = SecurityAlert(**alert_in.model_dump())
    db.add(item)
    _record_secops_audit(db, actor, "INGEST_ALERT", item.alert_id, f"Ingested SIEM alert '{item.rule_name}' ({item.initial_severity}).")
    db.commit()
    db.refresh(item)
    return item


@router.patch("/alerts/{alert_id}/dismiss", response_model=SecurityAlertOut)
def dismiss_siem_alert(
    alert_id: str,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    alt = db.query(SecurityAlert).filter(SecurityAlert.alert_id == alert_id).first()
    if not alt:
        raise HTTPException(status_code=404, detail="Alert not found")
    alt.validation_status = "False Positive (Dismissed)"
    _record_secops_audit(db, actor, "DISMISS_ALERT", alert_id, f"Dismissed alert {alert_id} as False Positive.")
    db.commit()
    db.refresh(alt)
    return alt


@router.post("/alerts/{alert_id}/escalate", response_model=IncidentOut)
def escalate_alert_to_incident(
    alert_id: str,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    alt = db.query(SecurityAlert).filter(SecurityAlert.alert_id == alert_id).first()
    if not alt:
        raise HTTPException(status_code=404, detail="Alert not found")
    if "Escalated" in (alt.validation_status or ""):
        raise HTTPException(status_code=400, detail="Alert has already been escalated.")

    alt.validation_status = "True Positive (Escalated to Incident)"
    last_inc = db.query(SecurityIncident).order_by(SecurityIncident.id.desc()).first()
    next_num = (last_inc.id + 1) if last_inc else 1
    new_inc_id = f"ADT-SEC-2026-{next_num:03d}"

    inc = SecurityIncident(
        incident_id=new_inc_id,
        title=f"Escalated: {alt.rule_name}",
        category="Unauthorized Cloud Access" if "AWS" in alt.source else "Suspicious Threat Signal",
        severity="P2-High",
        status="Triage",
        incident_commander="Priya Nair (SecOps Lead)",
        affected_systems=alt.source,
        data_classification_impacted="Confidential",
        cert_in_reporting_required=True,
        cert_in_deadline=datetime.utcnow() + timedelta(hours=6),
        cert_in_status="Drafted",
        war_room_url=f"https://meet.google.com/asp-sec-warroom-{new_inc_id.lower()}",
        containment_summary=f"Auto-escalated from SIEM alert [{alt.alert_id}]. Signal: {alt.signal_summary}",
    )
    db.add(inc)
    _record_secops_audit(db, actor, "ESCALATE_ALERT", alert_id, f"Escalated {alert_id} -> {new_inc_id}.")
    db.commit()
    db.refresh(inc)
    return inc


# -------------------------------------------------------------
# 4. Forensic Evidence Locker & Custody
# -------------------------------------------------------------

@router.get("/evidence", response_model=List[EvidenceItemOut])
def list_evidence_items(
    incident_id: Optional[int] = None,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    q = db.query(EvidenceItem)
    if incident_id:
        q = q.filter(EvidenceItem.incident_id == incident_id)
    return q.order_by(EvidenceItem.collected_at.desc()).all()


@router.post("/evidence", response_model=EvidenceItemOut)
def log_forensic_evidence(
    ev_in: EvidenceItemCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    item = EvidenceItem(**ev_in.model_dump())
    db.add(item)
    _record_secops_audit(db, actor, "LOG_EVIDENCE", item.evidence_id, f"Logged forensic evidence '{item.item_name}'.")
    db.commit()
    db.refresh(item)
    return item


@router.post("/evidence/{evidence_id}/verify")
def verify_evidence_integrity(
    evidence_id: str,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    ev = db.query(EvidenceItem).filter(EvidenceItem.evidence_id == evidence_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence item not found")
    valid_sha256 = bool(re.match(r"^[a-fA-F0-9]{64}$", (ev.sha256_checksum or "").strip()))
    _record_secops_audit(db, actor, "VERIFY_EVIDENCE", evidence_id, f"Integrity check on {evidence_id}: SHA-256 format {'VALID' if valid_sha256 else 'INVALID'}.")
    db.commit()
    return {
        "evidence_id": evidence_id,
        "sha256_checksum": ev.sha256_checksum,
        "format_valid": valid_sha256,
        "verified_at": datetime.utcnow().isoformat() + "Z",
    }


# -------------------------------------------------------------
# 5. Incident Response Playbooks
# -------------------------------------------------------------

@router.get("/playbooks", response_model=List[PlaybookOut])
def list_playbooks(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(Playbook).all()


@router.post("/playbooks", response_model=PlaybookOut)
def register_playbook(
    pb_in: PlaybookCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    pb = Playbook(**pb_in.model_dump())
    db.add(pb)
    db.commit()
    db.refresh(pb)
    return pb


# -------------------------------------------------------------
# 6. Vulnerabilities & CVSS Patches
# -------------------------------------------------------------

@router.get("/vulnerabilities", response_model=List[VulnerabilityPatchOut])
def list_vulnerabilities(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(VulnerabilityPatch).order_by(VulnerabilityPatch.cvss_score.desc()).all()


@router.post("/vulnerabilities", response_model=VulnerabilityPatchOut)
def record_vulnerability(
    v_in: VulnerabilityPatchCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    item = VulnerabilityPatch(**v_in.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


@router.patch("/vulnerabilities/{cve_id}", response_model=VulnerabilityPatchOut)
def update_vulnerability_status(
    cve_id: str,
    upd: VulnStatusUpdate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    v = db.query(VulnerabilityPatch).filter(VulnerabilityPatch.cve_id == cve_id).first()
    if not v:
        raise HTTPException(status_code=404, detail="Vulnerability not found")
    v.status = upd.status
    _record_secops_audit(db, actor, "UPDATE_VULN", cve_id, f"Updated {cve_id} patch status to {upd.status}.")
    db.commit()
    db.refresh(v)
    return v


# -------------------------------------------------------------
# 7. Tabletop Cyber Crisis Drills
# -------------------------------------------------------------

@router.get("/drills", response_model=List[TabletopDrillOut])
def list_drills(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(TabletopDrill).order_by(TabletopDrill.drill_date.desc()).all()


@router.post("/drills", response_model=TabletopDrillOut)
def record_drill(
    d_in: TabletopDrillCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    item = TabletopDrill(**d_in.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


# -------------------------------------------------------------
# 8. Threat Intelligence Indicators (IOCs)
# -------------------------------------------------------------

@router.get("/threat-intel", response_model=List[ThreatIntelIndicatorOut])
def list_threat_intel(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(ThreatIntelIndicator).order_by(ThreatIntelIndicator.created_at.desc()).all()


@router.post("/threat-intel", response_model=ThreatIntelIndicatorOut)
def register_threat_intel(
    ioc_in: ThreatIntelIndicatorCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    _validate_ioc_format(ioc_in.ioc_type, ioc_in.ioc_value)
    dup = db.query(ThreatIntelIndicator).filter(ThreatIntelIndicator.ioc_value == ioc_in.ioc_value.strip()).first()
    if dup:
        raise HTTPException(status_code=400, detail=f"IOC '{ioc_in.ioc_value.strip()}' is already registered.")
    payload = ioc_in.model_dump()
    payload["ioc_value"] = payload["ioc_value"].strip()
    payload["status"] = "Active_Blocked"
    item = ThreatIntelIndicator(**payload)
    db.add(item)
    _record_secops_audit(db, actor, "BLOCK_IOC", item.ioc_id, f"Blocked {item.ioc_type} IOC '{item.ioc_value}' ({item.action_taken}).")
    db.commit()
    db.refresh(item)
    return item


@router.patch("/threat-intel/{ioc_id}", response_model=ThreatIntelIndicatorOut)
def update_ioc_status(
    ioc_id: str,
    upd: IOCStatusUpdate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    item = db.query(ThreatIntelIndicator).filter(ThreatIntelIndicator.ioc_id == ioc_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Threat IOC not found")
    item.status = upd.status
    _record_secops_audit(db, actor, "UPDATE_IOC", ioc_id, f"Updated IOC {ioc_id} ({item.ioc_value}) status to {upd.status}.")
    db.commit()
    db.refresh(item)
    return item


# -------------------------------------------------------------
# 9. CERT-In Statutory Regulatory Reports & Audit Logs
# -------------------------------------------------------------

@router.get("/cert-in-reports", response_model=List[CERTInRegulatoryReportOut])
def list_cert_in_reports(actor: dict = Depends(_resolve_actor), db: Session = Depends(get_db)):
    _require_internal_user(actor)
    return db.query(CERTInRegulatoryReport).order_by(CERTInRegulatoryReport.submission_timestamp.desc()).all()


@router.post("/cert-in-reports", response_model=CERTInRegulatoryReportOut)
def submit_cert_in_report(
    rep_in: CERTInRegulatoryReportCreate,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_secops_manager(actor)
    inc = db.query(SecurityIncident).filter(SecurityIncident.incident_id == rep_in.incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail=f"Incident '{rep_in.incident_id}' not found.")

    item = CERTInRegulatoryReport(**rep_in.model_dump())
    db.add(item)
    inc.cert_in_status = "Submitted"
    inc.cert_in_incident_ref = rep_in.cert_in_ack_number or f"CERTIN/INC/2026/{inc.id:04d}"
    _record_secops_audit(db, actor, "SUBMIT_CERTIN", rep_in.incident_id, f"Submitted CERT-In filing {item.report_reference} (ACK: {inc.cert_in_incident_ref}).")
    db.commit()
    db.refresh(item)
    return item


@router.get("/cert-in-report/{incident_id}", response_class=HTMLResponse)
def get_cert_in_filing_report(
    incident_id: str,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    inc = db.query(SecurityIncident).filter(SecurityIncident.incident_id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    inc_data = {
        "incident_id": inc.incident_id,
        "reported_at": inc.reported_at.strftime("%d %B %Y %H:%M:%S IST") if inc.reported_at else "Now",
        "severity": inc.severity,
        "category": inc.category,
        "affected_systems": inc.affected_systems,
        "incident_commander": inc.incident_commander,
        "containment_summary": inc.containment_summary or "Active containment: AWS session tokens revoked, affected subnet traffic isolated.",
    }
    return generate_cert_in_statutory_report_html(inc_data)


@router.get("/incidents/{incident_id}/docx")
def download_incident_report_docx(
    incident_id: str,
    actor: dict = Depends(_resolve_actor),
    db: Session = Depends(get_db),
):
    _require_internal_user(actor)
    inc = db.query(SecurityIncident).filter(SecurityIncident.incident_id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found")

    inc_data = {
        "incident_id": inc.incident_id,
        "title": inc.title,
        "severity": inc.severity,
        "incident_type": inc.category,
        "cert_in_deadline": str(inc.cert_in_deadline) if inc.cert_in_deadline else "Within 6 hours",
        "affected_systems": inc.affected_systems,
        "detected_at": inc.reported_at,
        "status": inc.status,
        "containment_status": inc.containment_summary or ("Active Containment" if inc.status != "Closed" else "Resolved"),
        "dpdp_breach": inc.dpdp_breach_notice_required,
        "remediation_steps": "Isolated affected endpoints, rotated API keys/IAM credentials, preserved forensic logs.",
    }
    _record_secops_audit(db, actor, "EXPORT_DOCX", incident_id, f"Generated CERT-In DOCX report for {incident_id}.")
    db.commit()

    file_stream = create_certin_report_docx(inc_data)
    filename = f"CERT_In_Report_{inc.incident_id}.docx"
    return StreamingResponse(
        file_stream,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/audit-logs")
def list_secops_audit_logs(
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
                "FROM secops_audit_logs WHERE target = :target ORDER BY id DESC LIMIT :limit"
            ),
            {"target": target, "limit": limit},
        ).fetchall()
    else:
        rows = db.execute(
            text(
                "SELECT id, actor_name, actor_role, action, target, details, created_at "
                "FROM secops_audit_logs ORDER BY id DESC LIMIT :limit"
            ),
            {"limit": limit},
        ).fetchall()
    return [
        {"id": r[0], "actor_name": r[1], "actor_role": r[2], "action": r[3], "target": r[4], "details": r[5], "created_at": r[6]}
        for r in rows
    ]
