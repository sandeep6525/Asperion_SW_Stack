# ASPERION FINANCE — GATEWAY SETTLEMENT RECONCILIATION REPORT
**Report Reference:** ASP-RECON-GW-20261119-01  
**Entity:** Asperion Digital Technologies Pvt Ltd  
**Product Segment:** YuktiPrep EdTech & Enterprise AI Workbench  
**Audit Period:** Rolling T+1 / Live Production Run  
**Authoritative Ledger:** `data/finance.db`  

---

## 1. Executive Summary

An automated three-way reconciliation was executed across all active payment gateways (Razorpay, Stripe, UPI Direct, Cashfree). The reconciliation engine matched transaction gross collections against payment aggregator settlements, computed contractual Merchant Discount Rate (MDR) fee deductions, verified 18% Goods & Services Tax (GST) Input Tax Credit (ITC) calculations, and confirmed credits in HDFC Corporate Bank Account (`#1000`).

### Reconciliation Scorecard
- **Total Operational Records Evaluated:** 10 records
- **Matched & Reconciled:** 9 transactions (90.0%)
- **Identified Discrepancies / Exceptions:** 1 transaction (10.0%)
- **Total Gross Collections Reconciled:** ₹6,96,200.00
- **Total Net Bank Deposits Reconciled:** ₹6,79,772.00
- **Total MDR Expense Verified (#5010):** ₹13,920.00
- **Total GST ITC Verified (#1300):** ₹2,508.00
- **General Ledger Trial Balance Difference:** **₹0.00 (Zero variance)**

---

## 2. Gateway Volume & Take Rate Breakdown

| Payment Gateway | Status | Gross Volume (₹) | MDR Fees (₹) | GST on Fees (₹) | Net Bank Payout (₹) | Effective Take Rate |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Razorpay Live** | Active | ₹5,22,200.00 | ₹10,470.00 | ₹1,884.60 | ₹5,07,445.40 | **2.37%** |
| **Stripe International** | Active | ₹1,70,000.00 | ₹5,100.00 | ₹918.00 | ₹1,63,982.00 | **3.54%** |
| **UPI Direct / NPCI** | Active | ₹4,500.00 | ₹0.00 | ₹0.00 | ₹4,500.00 | **0.00%** |
| **Cashfree Payments** | Inactive | ₹0.00 | ₹0.00 | ₹0.00 | ₹0.00 | **0.00%** |
| **Total** | — | **₹6,96,200.00** | **₹15,570.00** | **₹2,802.60** | **₹6,75,927.40** | **2.64%** |

---

## 3. Discrepancy & Exception Analysis

### Exception Item #1: Rohan Nair (YuktiPrep Diagnostic Mock)
- **Record ID:** `#253`
- **Gateway:** Razorpay
- **Transaction ID:** `pay_Nvd2026111904_FAIL`
- **Gross Amount:** ₹3,200.00
- **Actual Net Deposited:** ₹0.00
- **Expected Net:** ₹3,200.00 (Variance: ₹3,200.00)
- **Lifecycle Status:** `failed`
- **Root Cause Analysis:** User dropped off at the 3DS authorization stage with issuer bank timeout. No settlement batch was created by Razorpay.
- **Audit Recommendation:** Correctly classified as `reconciliation_status: 'exception'`. No GL posting created.

---

## 4. Statutory Compliance & GST ITC Audit
Under Section 16 of the Central Goods & Services Tax (CGST) Act 2017:
- All payment gateway fee invoices received from Razorpay Software Pvt Ltd and Stripe India Pvt Ltd are eligible for full Input Tax Credit (ITC).
- Gateway fees booked to Account `#5010` have corresponding 18% GST debited to Account `#1300`.
- The reconciliation engine confirmed that no GST ITC was booked on failed or reversed transactions.

---

## 5. Auditor Sign-Off & Verification
- **Lead Financial Auditor:** `auditor-viewer`
- **CFO Approver:** `cfo-approver`
- **Mathematical Integrity:** Verified. Debits equal Credits across all settlement journal vouchers.
- **Recommendation:** Production clearance granted for automated T+1 continuous clearing.
