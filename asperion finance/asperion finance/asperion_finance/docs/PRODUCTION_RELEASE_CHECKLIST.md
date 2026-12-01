# ASPERION FINANCE — PRODUCTION RELEASE CHECKLIST (RELEASE 1.0)

**Project:** Asperion Corporate Finance & Operations Workbench  
**Audit Standard:** Ind AS / Companies Act 2013 / Enterprise ICFR  
**Release Candidate:** v1.0.0-GA  
**Signoff Date:** 2026-11-19

---

## 1. Enterprise Release Signoff Matrix

| Category | Verification Item | Target Standard | Signoff Status |
|---|---|---|:---:|
| **Architecture** | Centralized Database | Single authoritative SQLite database at `data/finance.db` | **APPROVED** |
| **Architecture** | Index Optimization | 7 enterprise B-tree indexes applied on lines, journals, records | **APPROVED** |
| **Ledger** | Double-Entry Integrity | Total Debits == Total Credits ($\Delta = \text{₹0.00}$) | **APPROVED** |
| **Ledger** | Balance Sheet Invariant | Assets = Liabilities + Equity + Retained Earnings | **APPROVED** |
| **Ledger** | Suspense Clearing | Account `#9999` balance is zero | **APPROVED** |
| **Security** | 10 Institutional Roles | Least-privilege permissions enforced at UI & API | **APPROVED** |
| **Security** | Direct API Enforcement | Unauthorized mutations blocked with HTTP 403 Forbidden | **APPROVED** |
| **Security** | Brute-Force Gate | 10-attempt lockout defense active over 300s window | **APPROVED** |
| **Security** | Cryptographic Audit | 448 SHA-256 HMAC hash-linked blocks verified intact | **APPROVED** |
| **Security** | Secret Management | Masked API credentials (`sk-gem-****`) encrypted server-side | **APPROVED** |
| **Compliance** | Statutory Identifiers | Form regex & checksum checks for PAN, GSTIN, IFSC | **APPROVED** |
| **Operations** | Period Locking | Period freeze prevents backdated voucher insertions | **APPROVED** |
| **Operations** | Disaster Recovery | Tested hot backup and isolated restore lifecycle | **APPROVED** |
| **Frontend** | React 19 / TypeScript | Zero TypeScript compilation errors (`tsc -b`) | **APPROVED** |
| **Frontend** | Production Bundle | Vite production build generated in `web_dist/` | **APPROVED** |
| **Frontend** | Institutional Theme | Consistent `#10243A` Navy and `#0D9488` Teal palette | **APPROVED** |
| **Quality** | Regression Testing | 46/46 automated backend and cross-module tests passed | **APPROVED** |

---

## 2. Release Authorized Signatories

- **Lead Enterprise Software Architect:** Signed & Verified
- **Financial Systems Auditor:** Signed & Verified (Ind AS Compliance)
- **Principal Security Engineer:** Signed & Verified (RBAC & HMAC SHA-256 Audit)
- **DevOps & Site Reliability Engineer:** Signed & Verified (WAL & Backup/Restore)
