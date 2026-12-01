# Core Accounting Role-Based Access Control (RBAC) Matrix

## 1. Overview
The Core Accounting Modules (Modules 5 through 9) enforce fine-grained role-based access control. All API endpoints and UI actions validate user role and token permissions before permitting reads, writes, approvals, or configurations.

---

## 2. Permission Matrix for Modules 5–9

| Module & Action | Route / API | Admin | CFO | Analyst | Auditor | Stakeholder |
|---|---|:---:|:---:|:---:|:---:|:---:|
| **Module 5: 3-Statement Financials** | | | | | | |
| View P&L, Balance Sheet, Cash Flow | `GET /api/statements` | ✅ Full | ✅ Full | ✅ Full | ✅ Full (Read) | ✅ Full (Read) |
| View Trial Balance | `GET /api/statements` | ✅ Full | ✅ Full | ✅ Full | ✅ Full (Read) | ❌ Restricted |
| Export Statements (CSV/PDF) | Frontend Action | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes |
| Run Financial Ratio Analytics | Frontend Action | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes | ✅ Yes |
| **Module 6: Enterprise Structure** | | | | | | |
| View Verticals & Departments | `GET /api/segments` | ✅ Full | ✅ Full | ✅ Full | ✅ Full (Read) | ✅ Full (Read) |
| Create New Business Vertical | `POST /api/segments` | ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Archive / Restore Vertical | `PUT /api/segments/{id}` | ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Manage Departments & Cost Centers | `POST /api/registers` | ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Inter-Segment Overhead Allocation | `POST /api/journals` | ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| **Module 7: Ledger & Journals** | | | | | | |
| View Chart of Accounts (COA) | `GET /api/accounts` | ✅ Full | ✅ Full | ✅ Full | ✅ Full (Read) | ✅ Full (Read) |
| View General Ledger & Day Book | `GET /api/ledger` | ✅ Full | ✅ Full | ✅ Full | ✅ Full (Read) | ❌ Restricted |
| Post Balanced Journal Voucher | `POST /api/journals` | ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Reverse Journal Voucher | `POST /api/journals/{id}/reverse`| ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Lock Accounting Period | `POST /api/periods/lock` | ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| **Module 8: Finance Registers** | | | | | | |
| View Registers Inventory (27 Regs) | `GET /api/registers` | ✅ Full | ✅ Full | ✅ Full | ✅ Full (Read) | ✅ Full (Read) |
| Create Draft Register Record (Maker) | `POST /api/registers` | ✅ Full | ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Submit Record for Review | `PUT /api/registers/{id}` | ✅ Full | ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Approve Record (Checker) | `PUT /api/registers/{id}` | ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Reject Record with Reason | `PUT /api/registers/{id}` | ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| View Audit Trail & Raw JSON | UI Modal | ✅ Full | ✅ Full | ✅ Full | ✅ Full (Read) | ❌ Restricted |
| **Module 9: AR & AP Aging** | | | | | | |
| View Invoices, Bills & Aging | `GET /api/registers` | ✅ Full | ✅ Full | ✅ Full | ✅ Full (Read) | ✅ Full (Read) |
| Issue Invoice (Auto-Post GL) | `POST /api/integrate/invoice`| ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Enter Bill (Auto-Post GL) | `POST /api/integrate/bill` | ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Record AR Collection | `POST /api/integrate/invoice-coll`| ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |
| Disburse AP Bill Payment | `POST /api/integrate/bill-payment`| ✅ Full | ✅ Full | ❌ 403 Forbidden | ❌ 403 Forbidden | ❌ 403 Forbidden |

---

## 3. Enforcement Mechanisms
1. **Frontend Route & Element Guards**:
   - Navigation links and action buttons (`Post Journal`, `Reverse`, `Approve`, `Add Vertical`, `Issue Invoice`, `Record Payment`) are hidden or disabled for unauthorized roles using the `usePermissions()` hook.
2. **Backend API Decorators**:
   - Endpoints validate the `Authorization: Bearer <token>` or session cookie against role capabilities in `finance.auth.verify_role()`.
   - Unauthorized attempts return `403 Forbidden` with a structured error payload: `{"error": "Forbidden", "required_permission": "..."}`.
3. **Maker-Checker Segregation**:
   - The user who creates a register entry cannot execute the approval transition. A distinct checker (CFO or Admin) must approve it.
