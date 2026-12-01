# FINANCIAL WORKFLOW TEST REPORT
**Asperion / YuktiPrep Corporate Finance & Operations Workbench**  
*Test Execution Date: 12 November 2026*  
*Environment: Local Automated Test Rig (`test_enterprise_workflows.py`, `test_rbac_suite.py`, `tests/`)*  
*Backend Engine: Python 3.13 + SQLite WAL Mode*

---

## 1. Test Suite Results Summary

| Suite Name | Total Tests | Passed | Failed | Errors | Duration |
|---|---|---|---|---|---|
| Enterprise Financial Workflows (`test_enterprise_workflows.py`) | 6 | 6 | 0 | 0 | 0.13s |
| RBAC Authorization & Guardrails (`test_rbac_suite.py`) | 5 | 5 | 0 | 0 | 0.11s |
| Core Accounting & Server Unit Tests (`tests/`) | 69 | 69 | 0 | 0 | 3.56s |
| **Total Comprehensive Test Footprint** | **80** | **80** | **0** | **0** | **3.80s** |

---

## 2. End-to-End Financial Lifecycle Verification

### Workflow 1: Customer Invoice Creation -> Revenue & Tax Recognition -> Trial Balance
- **Trigger**: `POST /api/integrate/invoice`
- **Payload**:
  - `taxable_amount`: ₹ 1,00,000.00
  - `gst_amount`: ₹ 18,000.00
  - `segment`: `YuktiPrep`
- **Resulting Journal Lines**:
  - Debit `1100` (Accounts Receivable): ₹ 1,18,000.00
  - Credit `4000` (YuktiPrep Revenue): ₹ 1,00,000.00
  - Credit `2210` (GST Output Liability): ₹ 18,000.00
- **Verification**: Debits = Credits. Trial Balance balanced to ₹ 0.00 discrepancy.

### Workflow 2: Payment Gateway MDR Recognition & Net Bank Deposit
- **Trigger**: `POST /api/integrate/gateway-settlement`
- **Payload**:
  - `gross_collections`: ₹ 50,000.00
  - `processing_fee`: ₹ 1,000.00
  - `gst_on_processing_fee`: ₹ 180.00
  - `net_bank_settlement`: ₹ 48,820.00
- **Resulting Journal Lines**:
  - Debit `1000` (HDFC Bank Account): ₹ 48,820.00
  - Debit `5010` (Gateway Processing Charges): ₹ 1,000.00
  - Debit `1300` (Input Tax Credit on Fees): ₹ 180.00
  - Credit `1100` (Accounts Receivable / Gateway Clearing): ₹ 50,000.00
- **Verification**: Balanced double entry. Asset & Expense additions precisely offset receivables.

### Workflow 3: Statutory GST Discharge with Input Tax Credit Offset
- **Trigger**: `POST /api/integrate/gst-payment`
- **Payload**:
  - `gross_output_gst`: ₹ 18,000.00
  - `itc_utilized`: ₹ 5,000.00
  - `net_cash_gst_payable`: ₹ 13,000.00
- **Resulting Journal Lines**:
  - Debit `2210` (GST Output Liability): ₹ 18,000.00
  - Credit `1300` (Input Tax Credit): ₹ 5,000.00
  - Credit `1000` (HDFC Corporate Bank): ₹ 13,000.00
- **Verification**: Output GST liability fully discharged with correct statutory ITC utilization.

### Workflow 4: Maker-Checker Segregation of Duties
- **Trigger**: Analyst attempts `POST /api/close` with `{"period": "2026-12"}`
- **Response**: `403 Forbidden` (`Admin required`)
- **Verification**: Strict role enforcement prevents unauthorized accounting period closure.

### Workflow 5: CFO Analytical Calculation Execution
- **Trigger**: `POST /api/calculate/{model}` across all 8 models (`cfo-three-statement`, `cfo-treasury`, `cfo-workforce`, `cfo-cohorts`, `cfo-fundraise`, `cfo-covenants`, `cfo-allocation`, `cfo-board`)
- **Response**: `200 OK` across all 8 models with populated mathematical projection results.

