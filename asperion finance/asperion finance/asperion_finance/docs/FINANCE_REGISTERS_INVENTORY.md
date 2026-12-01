# Enterprise Finance Registers Inventory

## 1. Overview
The Asperion Finance Workbench maintains 27 comprehensive financial and statutory registers partitioned across 5 institutional domains. Each register supports record lifecycle management (`draft` $\rightarrow$ `submitted` $\rightarrow$ `approved` / `rejected`), JSON schema validation, maker-checker authorization segregation, and immutable audit logging.

---

## 2. Register Inventory by Category

### Category 1: Core Financial Registers
| # | Register Code | Display Name | Statutory Basis | Purpose & Data Payload |
|---|---|---|---|---|
| 1 | `invoice` | Customer Invoices | Companies Act / GST | Sales invoices issued to B2C students or B2B enterprise clients. Fields: `invoice_no`, `customer_id`, `amount`, `gst_rate`, `due_date`. |
| 2 | `bill` | Vendor Bills | Ind AS 37 / GST | Trade payables for supplier services, educator honoraria, and SaaS. Fields: `bill_no`, `vendor_id`, `amount`, `tds_applicable`, `due_date`. |
| 3 | `journal` | Journal Entries | Double-Entry Standard | General ledger manual postings, adjustments, inter-segment transfers. Fields: `voucher_no`, `debit_sum`, `credit_sum`, `lines`. |
| 4 | `asset` | Fixed Asset Register | Ind AS 16 | Tangible and intangible capital assets, depreciation schedule, salvage value. Fields: `asset_tag`, `category`, `acquisition_cost`, `useful_life`. |
| 5 | `expense` | Operating Expense Claims | Corporate Policy | Employee reimbursements, travel claims, departmental operating disbursements. Fields: `claimant`, `department`, `category`, `receipt_url`. |
| 6 | `contract` | Customer & Vendor Contracts | Indian Contract Act | Executed MSA agreements, renewal terms, SLA commitments, milestones. Fields: `counterparty`, `effective_date`, `expiration_date`, `contract_value`. |

---

### Category 2: Statutory & Tax Registers
| # | Register Code | Display Name | Statutory Basis | Purpose & Data Payload |
|---|---|---|---|---|
| 7 | `gst_return` | GST Filing Register | CGST / SGST Act 2017 | GSTR-1 outward supplies, GSTR-3B tax returns, ITC reconciliation. Fields: `return_type`, `period`, `taxable_value`, `igst`, `cgst`, `sgst`, `arn`. |
| 8 | `tds_register` | TDS Withholding Register | Income Tax Act 1961 | Tax deducted at source under Sections 194C, 194J, 192. Fields: `section`, `deductee_pan`, `gross_amount`, `tds_deducted`, `challan_no`. |
| 9 | `advance_tax` | Advance Tax Schedule | Income Tax Act Sec 208 | Quarterly advance corporate tax computations and challan receipts. Fields: `installment_qtr`, `estimated_pbt`, `tax_paid`, `bsr_code`. |
| 10 | `statutory_audit` | Statutory Audit Observations | Companies Act Sec 143 | Independent auditor queries, management representations, CARO disclosures. Fields: `audit_firm`, `fy`, `query_ref`, `management_response`, `status`. |
| 11 | `annual_return` | MCA Annual Filing (MGT-7/AOC-4)| MCA / RoC Rules | Annual returns, director disclosures, board resolutions submitted to MCA. Fields: `form_type`, `filing_date`, `srn_number`, `certification_status`. |

---

### Category 3: Treasury & Banking Registers
| # | Register Code | Display Name | Statutory Basis | Purpose & Data Payload |
|---|---|---|---|---|
| 12 | `bank_account` | Enterprise Bank Accounts | RBI Banking Guidelines | Institutional bank accounts, current accounts, and escrow holdings. Fields: `bank_name`, `account_no`, `ifsc`, `branch`, `authorized_signatories`. |
| 13 | `reconciliation` | Bank Reconciliation (BRS) | Internal Control Framework | Discrepancies between bank passbook and general ledger cash account. Fields: `account_id`, `statement_date`, `statement_balance`, `gl_balance`, `unreconciled_items`. |
| 14 | `treasury_fd` | Fixed Deposits & Liquid Funds | Investment Policy | Corporate fixed deposits, sweep accounts, interest accruals, maturity alerts. Fields: `fd_no`, `principal_amount`, `interest_rate`, `maturity_date`, `lien_status`. |
| 15 | `fx_exposure` | Foreign Currency Exposure | FEMA / RBI Regulations | Multi-currency cash flow tracking, USD/EUR receipts, hedging positions. Fields: `currency`, `notional_amount`, `hedged_amount`, `strike_rate`, `mtm_valuation`. |
| 16 | `gateway_escrow` | Gateway Settlements | RBI PA-PG Framework | Razorpay/Stripe settlement ledgers, gross charges, MDR, net bank transfers. Fields: `gateway_name`, `settlement_id`, `gross_amount`, `fee_deducted`, `net_payout`. |

---

### Category 4: Governance & Capital Registers
| # | Register Code | Display Name | Statutory Basis | Purpose & Data Payload |
|---|---|---|---|---|
| 17 | `shareholding` | Register of Members (MGT-1) | Companies Act Sec 88 | Equity share capitalization table, preference shares, share certificates. Fields: `folio_no`, `shareholder_name`, `class_of_shares`, `shares_held`, `face_value`. |
| 18 | `board_resolution` | Board Resolutions Register | Companies Act Sec 118 | Minutes of Board meetings, circular resolutions, banking mandate changes. Fields: `meeting_date`, `resolution_no`, `subject`, `passed_unanimously`. |
| 19 | `related_party` | Related Party Register (MBP-4) | Companies Act Sec 189 | Arm's length transactions with directors, key managerial personnel, affiliates. Fields: `party_name`, `relationship`, `nature_of_contract`, `amount`, `board_approval_ref`. |
| 20 | `esop_pool` | ESOP & Stock Incentive Register| SEBI / MCA Guidelines | Employee stock option grants, vesting schedules, exercise logs, cancellations. Fields: `grant_id`, `employee_id`, `options_granted`, `vesting_cliff`, `exercise_price`. |
| 21 | `cap_table` | Cap Table Investment Rounds | Corporate Governance | Funding rounds (Seed, Pre-Series A), valuations, SAFE notes, convertible notes. Fields: `round_name`, `lead_investor`, `pre_money_val`, `capital_raised`, `post_money_val`. |

---

### Category 5: Operations & Cost Architecture Registers
| # | Register Code | Display Name | Statutory Basis | Purpose & Data Payload |
|---|---|---|---|---|
| 22 | `cost_allocation` | Inter-Segment Cost Allocation | Ind AS 108 (Operating Segments) | Shared overhead distributions (IT, HQ rent, Executive management) across units. Fields: `source_segment`, `target_segment`, `driver_basis`, `percentage`, `allocated_amount`. |
| 23 | `department` | Departmental Master | Enterprise Architecture | Organizational units, department heads, budget authorization thresholds. Fields: `dept_code`, `dept_name`, `head_of_dept`, `annual_budget`, `vertical_id`. |
| 24 | `cost_center` | Cost Center Master | Cost Accounting Standard | Granular cost accumulation units (`CC-101`..`CC-401`) for expense tracking. Fields: `cc_code`, `name`, `department_code`, `active_status`. |
| 25 | `vendor_master` | Approved Vendor Master | Procurement Policy | Supplier profile, GSTIN, MSME category, PAN, payment terms (Net-30/45). Fields: `vendor_code`, `trade_name`, `gstin`, `pan`, `msme_status`, `rating`. |
| 26 | `customer_master`| Enterprise Customer Master | Revenue Operations | B2B accounts, billing addresses, credit limits, tax exemption flags. Fields: `customer_code`, `company_name`, `gstin`, `credit_limit`, `payment_terms`. |
| 27 | `compliance_calendar`| Statutory Compliance Calendar | Multi-Statutory Mandate | Deadline tracking for TDS, GST, PF, ESIC, MCA, Advance Tax, Advance Audit. Fields: `statute`, `due_date`, `filing_frequency`, `responsible_officer`, `status`. |

---

## 3. Register Workflow State Machine
All register entries follow an audited state machine:
```
[DRAFT] --(submit by Maker)--> [SUBMITTED] --(approve by Checker)--> [APPROVED]
                                     |
                                     +--(reject with reason)-----> [REJECTED]
```
- **Makers**: Any role with write access (`Analyst`, `CFO`, `Admin`).
- **Checkers**: Segregated approval (`CFO`, `Admin`). A maker cannot approve their own entry (`created_by != approved_by`).
- **Audit Lineage**: Every transition writes an entry into the immutable event trail with timestamp, user ID, and transition metadata.
