# ASPERION OS 2.0 – ISO Standards & QMS Complete Repair Report

## 1. Forms & Workflows Repaired in [ISOStandardsView.tsx](file:///e:/Asperion_SW_Stack/Asperion_SW_Stack/Asperion_SW_Stack/asperion_stack/frontend/src/views/ISOStandardsView.tsx)
1. **Acquired ISO Certifications (`isoModal === 'certs'`):** Added `scope_description`, `accreditation_body`, `management_representative`, `issue_date`, and `expiry_date` alongside `standard_code`, `certificate_number`, and `standard_name` (`POST /api/v1/iso-standards/certifications`).
2. **Clause Controls & Detailed Worksheets (`isoModal === 'controls'`):** Replaced plain text `standard_code` with a `<select>` populated from `certs`, and added `control_domain`, `evidence_vault_ref`, and `requirement_summary` (`POST /api/v1/iso-standards/controls`).
3. **Audit Inspections & Reports (`isoModal === 'audits'`):** Added `standard_code` dropdown, `audit_date`, `auditor_name`, `auditee_name`, `audited_scope`, `major_nc_count`, `minor_nc_count`, `ofi_count`, and `findings_summary` (`POST /api/v1/iso-standards/audits`).
4. **CAPA Worksheets (5 Whys) (`isoModal === 'capas'`):** Added `standard_code` dropdown, `owner`, `problem_statement`, `root_cause_findings`, `corrective_action`, and `status` (`Open`, `In Progress`, `Pending Verification`) (`POST /api/v1/iso-standards/capas`).
5. **Formal Grievances Register (`handleLodgeGrievance`):** Auto-generates `grievance_id` (`GRV-YYYY-XXXX`) on submission to `POST /api/v1/iso-standards/grievances` and formats `422` validation errors with field names.

## 2. Verification
- **Frontend Build (`npm run build`):** `tsc -b && vite build` passed with `0` errors.
- **Frontend Lint (`npm run lint`):** `0` errors (`725` warnings across `178` files).
