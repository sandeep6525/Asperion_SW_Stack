# Module 13: Investors & Stakeholders Implementation Report

## 1. Executive Summary
The Investors & Stakeholders module (`/investors` & `/investors-stakeholders`) provides an institutional investor relationship management platform and role-gated stakeholder portal. It maintains stakeholder profiles, capital commitments, funding round pipelines, capital milestone tranches, and quarterly shareholder updates.

---

## 2. Stakeholder Architecture & CRM
Stakeholders are tracked in the `investor` register with role permissions tied to Asperion's cryptographic RBAC architecture:

- **Investor Directory**: Detailed records of VC leads, angel syndicates, promoter groups, board directors, and ESOP trustees.
- **Capital Commitment Tracking**: Persisted records of committed vs paid-in capital, equity percentage, voting rights, and board representation.
- **Quarterly Investor Updates (`investor_update`)**: Formal quarterly memoranda broadcasting burn rate, runway months, MoM revenue growth, and strategic milestones to verified stakeholders.
- **Funding Pipeline (`funding_pipeline`)**: Real-time tracking of incoming venture capital rounds (Seed/Pre-Series A), stage progression (Term Sheet Review, Due Diligence), probability weighting, and expected closing dates.
- **Tranche Milestones (`capital_milestone`)**: Progress tracking on technical and operational conditions required to unlock subsequent capital tranches.

---

## 3. Stakeholder Portal & Access Isolation
In compliance with corporate governance policies, stakeholder views are strictly isolated based on authenticated personas:

| Stakeholder Persona | Permitted Views | Data Isolation Rules |
|---|---|---|
| **Board Director** | Full Board Report, Audited Statements, Strategic OKRs | Board memo access; Operational journal posting disabled |
| **Lead Institutional VC** | Cap Table, Quarterly Updates, Audited P&L / Balance Sheet | Unmasking bank accounts restricted |
| **Angel Syndicate** | Portfolio Holding, Shareholding Summary, Quarterly Letters | High-level financial reporting only |
| **Commercial Bank / Lender** | Working Capital Ratios, Debt Coverage, Cash Balances | Cap table & ESOP details restricted |
| **ESOP Beneficiary** | Permitted option grants, vesting schedule | Corporate financial ledgers restricted |

---

## 4. UI/UX & Export Capabilities
- **Institutional Dossier Inspector**: Modal displaying comprehensive legal, financial, and governance metadata for any selected stakeholder.
- **Multi-Tab Workspace**: Streamlined switching between Investor Directory, Quarterly Updates, Funding Pipeline, and Stakeholder Security Portal.
- **CSV Data Export**: One-click download of the active investor register.
