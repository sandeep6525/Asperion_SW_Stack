# Operations & CFO Tools RBAC Permission Matrix

## Role-Based Access Control Structure

| Module / Operation | Admin (`local-admin`) | CFO (`cfo-approver`) | Analyst (`analyst-maker`) | Auditor (`auditor-viewer`) | Founder (`founder-ceo`) | External / Investors |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **CFO Decision Models Execution** | Full (Calculate & Save) | Full (Calculate & Save) | Full (Calculate & Draft) | View Only | Full | Restricted |
| **Scenario Persistence (DB & Local)** | Read / Write / Delete | Read / Write / Delete | Draft / Save | Read Only | Read / Write | Read Only |
| **AI Provider Configuration** | Read / Write / Budget | Read / Write / Budget | Read Only | Read Only | Read Only | Denied |
| **AI Telemetry & Token Logs** | Full Access | Full Access | Full Access | Read Only | Full Access | Summary Only |
| **Batch Journal Import** | Validate & Post | Validate & Post | Draft & Validate | Read Only | Validate & Post | Denied |
| **Depreciation Run Posting** | Execute & Post | Execute & Post | Calculate Only | Read Only | Execute & Post | Denied |
| **Bulk Invoicing & Sweeps** | Execute & Post | Execute & Post | Draft Records | Read Only | Execute & Post | Denied |
| **Planning Calculators** | Full | Full | Full | View & Export | Full | View Only |
| **Financial Health & Ratios** | Full Analytics | Full Analytics | Full Analytics | Full Read-Only | Full Analytics | View Pack |
| **Maker-Checker Segregation** | Enforced | Enforced | Enforced | N/A (Read) | Enforced | N/A |

### Backend Enforcement Mechanism
- Secured via Bearer token HMAC-SHA256 comparison in `finance/server.py`.
- Roles verified on all state-mutating endpoints (`/api/journals/batch`, `/api/records/*`, `/api/close`).
- Strict Maker-Checker rule: Analysts cannot approve their own submissions; self-approval attempts return HTTP 400/403.
