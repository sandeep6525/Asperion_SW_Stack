# Asperion OS — Old Test Account & Configuration Cleanup Report

**Audit Date:** 2026-12-07  
**Git Branch:** `main` (`https://github.com/sandeep6525/Asperion_SW_Stack.git`)  
**PostgreSQL Connection Status:** **BLOCKED / NOT CONFIGURED** (`fe_sendauth: no password supplied`; no `.env` or `DATABASE_URL` provided yet).  
**Inspected Local Source Database:** `asperion.db` (`46` rows in `user_accounts`, read-only audit; zero records deleted without explicit approval).

## 1. Protected Core Accounts (DO NOT DELETE)
| User ID | Email | Role | Active | Owned Records (`msgs`/`emps`/`tkts`) | Status |
|---|---|---|---|---|---|
| `USR-DIR-001` | `director@asperion.in` | `DIRECTOR` | `1` | `174` / `0` / `0` | **PROTECTED — KEEP** |
| `USR-FIN-002` | `finance@asperion.in` | `FINANCE_HEAD` | `1` | `0` / `0` / `0` | **PROTECTED — KEEP** |
| `USR-HR-003` | `hr@asperion.in` | `HR_HEAD` | `1` | `0` / `0` / `1` | **PROTECTED — KEEP** |
| `USR-DEL-004` | `delivery@asperion.in` | `DELIVERY_HEAD` | `1` | `0` / `0` / `0` | **PROTECTED — KEEP** |
| `USR-SOC-005` | `soc@asperion.in` | `SOC_LEAD` | `1` | `1` / `0` / `0` | **PROTECTED — KEEP** |
| `USR-EMP-001` | `employee@asperion.in` | `EMPLOYEE` | `1` | `1` / `0` / `0` | **PROTECTED — KEEP** |
| `USR-CLT-001` | `client@zenith.com` | `CLIENT` | `1` | `0` / `0` / `0` | **PROTECTED — KEEP** |
| `USR-VND-001` | `vendor@nexuscables.in` | `VENDOR` | `1` | `0` / `0` / `0` | **PROTECTED — KEEP** |

## 2. Custom / Non-Core Accounts Found (`38` rows)
| Account Group | Count | Role(s) | Active | Owned Business Records | Recommendation |
|---|---|---|---|---|---|
| `USR-EMP-0B77E5` (`sandeepkanna@asperion.in`) | `1` | `EMPLOYEE` | `1` | `0` msgs, `0` emps, `0` tkts | **KEEP** (real/custom named account unless explicitly marked for removal) |
| `fin.analyst.<hex>@asperion.in` | `19` | `FINANCE_HEAD` | `0` | `0` msgs, `0` emps, `0` tkts | **SAFE TO DELETE UPON APPROVAL** (historical pytest leftovers from `test_rbac_security.py`) |
| `pmo.viewer.<hex>@asperion.in` | `18` | `DELIVERY_HEAD` | `1` | `0` msgs, `0` emps, `0` tkts | **SAFE TO DELETE UPON APPROVAL** (historical pytest leftovers from `test_rbac_security.py`) |

- **Deletion Status:** Zero accounts were deleted during this audit because PostgreSQL credentials were not yet supplied and explicit per-account deletion approval is pending.

## 3. Development Configuration & Git Hygiene
- `.gitignore` excludes `*.db`, `*.db-wal`, `*.db-shm`, `*.sqlite*`, `*.bak`, `backups/`, `.env`, `.env.*`, `uploads/`, `venv/`, `node_modules/`, `dist/`, and `archive/`, while allowing `!.env.example`.
- `.env.example` contains placeholder values only (zero real credentials).
- `asperion.db` and `finance.db` remain preserved locally and untracked in Git.
