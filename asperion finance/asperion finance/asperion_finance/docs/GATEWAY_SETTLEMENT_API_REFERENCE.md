# ASPERION FINANCE — GATEWAY SETTLEMENT API REFERENCE
**Document Identifier:** ASP-API-GW-01  
**Protocol:** RESTful JSON over HTTPS / HTTP 1.1  
**Authentication:** Bearer Token (`Authorization: Bearer <token>`)  
**Base URL:** `http://127.0.0.1:8080/api`  

---

## 1. Gateway Configuration Endpoints

### 1.1 Retrieve Configured Payment Gateways
- **Endpoint:** `GET /api/gateways`
- **RBAC Roles Allowed:** All authenticated personas (`admin`, `approver`, `analyst`, `viewer`, `founder`, `investor`, `board`, `lender`, `tax_officer`, `stakeholder`)
- **Response `200 OK`:**
```json
[
  {
    "id": "gw_razorpay",
    "name": "Razorpay",
    "merchant_id": "rzp_live_merch_asperion_9921",
    "account_ref": "AC_RZP_PRIMARY_01",
    "settlement_cycle": "T+1",
    "mdr_percent": 2.0,
    "fixed_fee": 0.0,
    "gst_rate": 18.0,
    "supported_methods": ["UPI", "Credit Card", "Debit Card", "Net Banking", "Wallets"],
    "status": "active"
  },
  {
    "id": "gw_stripe",
    "name": "Stripe",
    "merchant_id": "acct_1MtwxX2eZvKYlo2C",
    "account_ref": "AC_STRIPE_GLOBAL_USD",
    "settlement_cycle": "T+2",
    "mdr_percent": 2.9,
    "fixed_fee": 3.0,
    "gst_rate": 18.0,
    "supported_methods": ["Credit Card", "Debit Card", "International Cards"],
    "status": "active"
  }
]
```

### 1.2 Save / Update Payment Gateway Configuration
- **Endpoint:** `POST /api/gateways`
- **RBAC Roles Allowed:** `admin`, `approver`, `founder`
- **Request Body:** Array of `GatewayConfig` objects (no secret API keys exposed).
- **Response `200 OK`:**
```json
{
  "saved": true,
  "count": 4
}
```

---

## 2. Settlement Transactions & Reconciliation Endpoints

### 2.1 List All Gateway Settlement Transactions
- **Endpoint:** `GET /api/gateway/transactions`
- **RBAC Roles Allowed:** All personas
- **Response `200 OK`:**
```json
[
  {
    "id": 249,
    "module": "gateway_escrow",
    "status": "settled",
    "creator": "admin",
    "approver": "approver",
    "title": "Razorpay Student Tuition Batch #RZP-20261119-01",
    "gateway": "Razorpay",
    "transaction_id": "pay_Nvd2026111901",
    "settlement_id": "settl_RZP2026111901",
    "customer": "Ananya Sen (GATE AI & Data Science Elite)",
    "invoice_number": "INV-2026-YUKTI-0981",
    "payment_date": "2026-11-18",
    "gross_amount": 36000.0,
    "gateway_fee": 720.0,
    "gst_on_fee": 129.6,
    "refund_amount": 0.0,
    "net_settlement": 35150.4,
    "settlement_date": "2026-11-19",
    "bank_ref": "UTR-HDFC-9923847120",
    "gl_posted": true,
    "reconciliation_status": "matched"
  }
]
```

### 2.2 Run Automated Reconciliation Engine
- **Endpoint:** `POST /api/gateway/reconcile`
- **RBAC Roles Allowed:** `admin`, `approver`, `analyst`, `founder`
- **Request Body:** `{}`
- **Algorithm:**
  $$\text{Expected Net} = \text{Gross} - \text{Fee} - \text{GST} - \text{Refund}$$
  If $|\text{Actual Net} - \text{Expected Net}| > 0.05 \implies \text{discrepancy}$ flag.
- **Response `200 OK`:**
```json
{
  "status": "success",
  "total_processed": 10,
  "matched_count": 9,
  "discrepancies_count": 1,
  "discrepancies": [
    {
      "id": 253,
      "transaction_id": "pay_Nvd2026111904_FAIL",
      "diff": 3200.0
    }
  ]
}
```

---

## 3. General Ledger Integration Endpoints

### 3.1 Post Gateway Settlement to General Ledger
- **Endpoint:** `POST /api/integrate/gateway-settlement`
- **RBAC Roles Allowed:** `admin`, `approver`, `founder`
- **Request Body:**
```json
{
  "gross_collections": 50000.0,
  "processing_fee": 1000.0,
  "gst_on_processing_fee": 180.0,
  "net_bank_settlement": 48820.0,
  "day": "2026-12-05",
  "memo": "Razorpay T+1 Student Fees Settlement Batch",
  "clearing_account": "1100"
}
```
- **Response `200 OK`:**
```json
{
  "id": 142,
  "reference": "AUTO-GATEWAY-SET-E98F12",
  "status": "posted",
  "posted_at": "2026-11-19T10:45:00Z"
}
```

---

## 4. Webhook Ingestion Endpoints

### 4.1 Razorpay Payment Captured Webhook
- **Endpoint:** `POST /api/webhooks/razorpay`
- **Header:** `X-Razorpay-Signature: <hmac_sha256_hex>`
- **Secret:** `rzp_sec_live_asperion2026`
- **Payload:**
```json
{
  "event": "payment.captured",
  "payment_id": "pay_Nvd1982741991",
  "amount": 24000.0,
  "fee": 480.0,
  "student_name": "Aarav Sharma"
}
```
- **Response `200 OK`:**
```json
{
  "provider": "razorpay",
  "event": "payment.captured",
  "status": "Processed & Booked",
  "journal_id": 9,
  "record_id": 12,
  "gross_amount": 24000.0,
  "net_deposited": 23433.6
}
```
