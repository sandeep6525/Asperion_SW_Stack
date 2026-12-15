# ASPERION – Complete Form Field Alignment Audit

| Module | Form | Missing Fields Added | Field Mapping | API | DB Save | Refresh | Edit | Result |
|---|---|---|---|---|---|---|---|---|
| **ISO Standards & QMS** | Add ISO Certification | `scope_description`, `accreditation_body`, `management_representative`, `issue_date`, `expiry_date` | Aligned | `POST /api/v1/iso-standards/certifications` | Verified | Verified | N/A | PASS |
| **ISO Standards & QMS** | Add Clause Control | Acquired Standard `<select>` from `certs`, `control_domain`, `evidence_vault_ref`, `requirement_summary` | Aligned | `POST /api/v1/iso-standards/controls` | Verified | Verified | N/A | PASS |
| **ISO Standards & QMS** | Lodge Formal Grievance | Auto-generated `grievance_id` (`GRV-YYYY-XXXX`) | Aligned | `POST /api/v1/iso-standards/grievances` | Verified | Verified | N/A | PASS |

## Verification
- **Frontend Build (`npm run build`):** `tsc -b && vite build` passed with `0` errors.
- **Frontend Lint (`npm run lint`):** `0` errors (`725` warnings across `178` files).

| **ISO Standards & QMS** | Internal Audit | `standard_code`, `audit_date`, `auditee_name`, `audited_scope`, `major_nc_count`, `minor_nc_count`, `ofi_count` | Aligned | `POST /api/v1/iso-standards/audits` | Verified | Verified | N/A | PASS |
| **ISO Standards & QMS** | CAPA Worksheet (5 Whys) | `standard_code`, `owner`, `status` | Aligned | `POST /api/v1/iso-standards/capas` | Verified | Verified | N/A | PASS |
