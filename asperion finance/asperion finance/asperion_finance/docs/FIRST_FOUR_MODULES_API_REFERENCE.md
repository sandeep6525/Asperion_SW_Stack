# API Reference: First Four Sidebar Modules
**Asperion Corporate Finance & Operations Workbench**  
*Date: 18 November 2026*  
*Base URL: `http://127.0.0.1:8080/api`*  
*Authentication: Bearer Token (`Authorization: Bearer <token>`)*

---

## 1. Overview & General Headers

All requests to the Asperion Finance REST API require authentication via the `Authorization` header containing an active session token, except for unauthenticated preflight requests.

### Standard Request Headers
```http
Authorization: Bearer <SESSION_TOKEN>
Content-Type: application/json
Accept: application/json
```

### Standard Response Structure
```json
{
  "status": "success",
  "data": { ... }
}
```
*Note: In some analytics and metrics endpoints, data payloads are returned as the root JSON object for high-performance consumption.*

---

## 2. Module 1: Overview Endpoints

### 2.1 Get Consolidated Dashboard Data
- **Endpoint**: `GET /api/dashboard`
- **Permissions Required**: `VIEW_DASHBOARD`
- **Query Parameters**:
  - `period` (optional): `all`, `today`, `this_week`, `this_month`, `this_quarter`, `this_year`, `last_year`, `custom`
  - `segment` (optional): Filter calculations by specific business segment name or code.
- **Response**:
```json
{
  "kpis": {
    "cash_and_bank": 1425000.00,
    "total_assets": 5230000.00,
    "total_liabilities": 1180000.00,
    "recognized_revenue": 2450000.00,
    "operating_expenses": 1650000.00,
    "net_profit": 800000.00,
    "projected_runway_months": 18.5,
    "working_capital": 2150000.00,
    "balance_sheet_integrity": true,
    "financial_health_score": 88
  },
  "charts": {
    "cash_flow_forecast": [...],
    "revenue_vs_expenses": [...],
    "capital_structure": [...],
    "segment_performance": [...],
    "radar_metrics": [...],
    "expense_allocation": [...]
  },
  "recent_activity": [...]
}
```

### 2.2 Get Financial Intelligence & Risk Alerts
- **Endpoint**: `GET /api/financial-insights`
- **Permissions Required**: `VIEW_DASHBOARD`
- **Response**:
```json
{
  "insights": [
    {
      "id": "INS-001",
      "type": "liquidity",
      "severity": "medium",
      "title": "Working Capital Concentration",
      "message": "Accounts receivable represents 42% of current assets.",
      "recommended_action": "Accelerate collections cycle."
    }
  ],
  "anomalies": [],
  "approval_backlog_count": 3
}
```

### 2.3 Get Accounting Summary & Parity
- **Endpoint**: `GET /api/summary`
- **Permissions Required**: `VIEW_DASHBOARD`
- **Response**:
```json
{
  "total_debits": 8420100.00,
  "total_credits": 8420100.00,
  "balanced": true,
  "active_journals": 142,
  "pending_journals": 3
}
```

---

## 3. Module 2: Business & Tech Integration Endpoints

### 3.1 Get Business Segments
- **Endpoint**: `GET /api/segments`
- **Permissions Required**: `VIEW_REPORTS`
- **Response**:
```json
{
  "segments": [
    { "name": "YuktiPrep B2C", "code": "YP-B2C", "description": "Retail ed-tech platform", "archived": false },
    { "name": "YuktiEnterprise B2B", "code": "YE-B2B", "description": "Institutional corporate training", "archived": false },
    { "name": "Services & Consulting", "code": "SVC", "description": "Bespoke AI implementations", "archived": false },
    { "name": "Corporate Operations", "code": "CORP", "description": "Central administration & HR", "archived": false },
    { "name": "Asperion AI Studio", "code": "AAI", "description": "R&D model inference lab", "archived": false }
  ]
}
```

### 3.2 Create Business Segment
- **Endpoint**: `POST /api/segments`
- **Permissions Required**: `MANAGE_SETTINGS` or `MANAGE_SYSTEM`
- **Request Body**:
```json
{
  "name": "Global Licensing",
  "code": "GLO-LIC",
  "description": "Cross-border intellectual property licensing"
}
```
- **Response**:
```json
{
  "status": "success",
  "segment": {
    "name": "Global Licensing",
    "code": "GLO-LIC",
    "description": "Cross-border intellectual property licensing",
    "archived": false
  }
}
```

### 3.3 Update Business Segment
- **Endpoint**: `POST /api/segments/update`
- **Permissions Required**: `MANAGE_SETTINGS` or `MANAGE_SYSTEM`
- **Request Body**:
```json
{
  "name": "Global Licensing",
  "new_name": "Global IP & Licensing",
  "description": "Updated global licensing description",
  "archived": false
}
```
- **Response**:
```json
{
  "status": "success",
  "message": "Segment updated successfully",
  "segments": [...]
}
```

### 3.4 Archive / Restore Business Segment
- **Endpoint**: `POST /api/segments/archive`
- **Permissions Required**: `MANAGE_SETTINGS` or `MANAGE_SYSTEM`
- **Request Body**:
```json
{
  "name": "Global IP & Licensing",
  "archived": true
}
```
- **Response**:
```json
{
  "status": "success",
  "message": "Segment archive status updated",
  "segments": [...]
}
```

### 3.5 Get Integration & Synchronization Matrix
- **Endpoint**: `GET /api/integration-matrix`
- **Permissions Required**: `VIEW_REPORTS`
- **Response**:
```json
{
  "pillars": [
    { "id": "fin_tech", "name": "Finance & Technology", "status": "synchronized", "score": 96 },
    { "id": "sales_ops", "name": "Sales & Operations", "status": "synchronized", "score": 91 },
    { "id": "gov_sec", "name": "Governance & Security", "status": "synchronized", "score": 98 }
  ],
  "overall_sync_index": 95.2
}
```

---

## 4. Module 3: CFA Institutional Metrics Hub Endpoints

### 4.1 Get Quantitative CFA Metrics & DuPont Analysis
- **Endpoint**: `GET /api/cfa-metrics`
- **Permissions Required**: `VIEW_CFO_WORKSPACE`
- **Response**:
```json
{
  "dupont_analysis": {
    "tax_burden": 0.78,
    "interest_burden": 0.92,
    "operating_margin": 0.285,
    "asset_turnover": 0.65,
    "financial_leverage": 1.34,
    "roe": 0.178
  },
  "liquidity_metrics": {
    "current_ratio": 2.45,
    "quick_ratio": 2.10,
    "cash_ratio": 1.45,
    "operating_cash_flow_ratio": 1.25
  },
  "solvency_metrics": {
    "debt_to_equity": 0.34,
    "debt_to_capital": 0.25,
    "interest_coverage": 12.4,
    "debt_to_ebitda": 1.15
  },
  "efficiency_metrics": {
    "inventory_turnover": 14.2,
    "days_sales_outstanding": 42.5,
    "days_payables_outstanding": 38.0,
    "cash_conversion_cycle": 28.5
  },
  "valuation_and_risk": {
    "enterprise_value": 18500000.00,
    "ev_to_ebitda": 11.2,
    "price_to_earnings": 14.8,
    "price_to_book": 2.65
  },
  "credit_risk": {
    "altman_z_score": 3.82,
    "zone": "Safe",
    "implied_credit_rating": "AA"
  },
  "economic_value_added": {
    "nopat": 1240000.00,
    "wacc": 0.088,
    "invested_capital": 9800000.00,
    "eva": 377600.00
  }
}
```

---

## 5. Module 4: Architectures & Strategies Endpoints

### 5.1 Get Architecture Blueprint & Roadmaps
- **Endpoint**: `GET /api/architectures-and-strategies`
- **Permissions Required**: `VIEW_REPORTS`
- **Response**:
```json
{
  "architecture_matrix": {
    "layers": [
      { "id": "layer_1", "name": "Business Capability", "status": "active", "nodes_count": 12 },
      { "id": "layer_2", "name": "Data & Intelligence", "status": "active", "nodes_count": 8 },
      { "id": "layer_3", "name": "Application & API", "status": "active", "nodes_count": 18 },
      { "id": "layer_4", "name": "Infrastructure & Cloud", "status": "active", "nodes_count": 6 },
      { "id": "layer_5", "name": "Governance & Security", "status": "active", "nodes_count": 10 }
    ]
  },
  "strategic_roadmaps": [
    {
      "horizon": "H1",
      "title": "Margin Expansion & Core Scale",
      "target_quarter": "Q4 2026",
      "status": "on_track",
      "completion_pct": 74
    }
  ],
  "simulation_presets": {
    "base": { "growth": 0.15, "expense_growth": 0.08, "headcount_mult": 1.0 },
    "downside": { "growth": -0.10, "expense_growth": 0.12, "headcount_mult": 0.9 },
    "upside": { "growth": 0.35, "expense_growth": 0.15, "headcount_mult": 1.25 }
  }
}
```

---

## 6. Enterprise Generic Record Storage Endpoints

The generic records API provides structured persistence for modules using standard JSON document collections in the `records` table.

- `GET /api/records/<module>`: Retrieve all records for a module.
- `POST /api/records/<module>`: Create a new record.
- `POST /api/records/update/<module>`: Update an existing record.
- `POST /api/records/delete/<module>`: Delete a record.

### Modules Used:
- `compute_delivery`: Cloud and GPU infrastructure expense line items.
- `budget`: Departmental and segment-level budget allocations.
- `strategic_objective`: Multi-horizon OKRs and governance initiatives.
- `cfa_benchmark`: Industry benchmark percentiles for ratio comparison.
