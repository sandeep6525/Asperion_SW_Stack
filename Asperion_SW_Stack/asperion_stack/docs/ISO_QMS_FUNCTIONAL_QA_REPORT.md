# ISO STANDARDS & QMS — FUNCTIONAL QA REPORT

**Date:** 2026-12-16

## 1. Endpoint & Feature Matrix (`app/api/iso_standards.py` & `frontend/src/views/ISOStandardsView.tsx`)
| Feature / Button | API Endpoint | Method | Database Table | Status |
|---|---|---|---|---|
| Refresh QMS | `/api/v1/iso-standards/overview` | GET | `iso_certifications`, `iso_clause_controls`, `iso_audit_inspections`, `iso_capa_worksheets`, `formal_grievances` | Wired |
| Add Certification | `/api/v1/iso-standards/certifications` | GET / POST | `iso_certifications` | Wired |
| Clause Controls & Worksheets | `/api/v1/iso-standards/controls` | GET / POST | `iso_clause_controls` | Wired |
| Audit Inspections & Reports | `/api/v1/iso-standards/audits` | GET / POST | `iso_audit_inspections` | Wired |
| CAPA Worksheets (5 Whys) | `/api/v1/iso-standards/capas` | GET / POST | `iso_capa_worksheets` | Wired |
| Lodge Formal Grievance | `/api/v1/iso-standards/grievances` | GET / POST | `formal_grievances` | Wired |
| Resolve Grievance | `/api/v1/iso-standards/grievances/{id}/resolve` | PATCH | `formal_grievances` | Wired |
| Grievance Document | `/api/v1/iso-standards/grievances/{id}/document` | GET | `formal_grievances` | Wired |
