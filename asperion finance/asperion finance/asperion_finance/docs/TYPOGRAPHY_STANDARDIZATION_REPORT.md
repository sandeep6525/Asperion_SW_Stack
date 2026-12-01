# ASPERION FINANCE — TYPOGRAPHY STANDARDIZATION REPORT
**Project:** Asperion Corporate Finance & Operations Workbench  
**Typeface Families:** Google Fonts Inter & JetBrains Mono  
**Standards:** Institutional Financial Grade (Linear, Stripe, Bloomberg Terminal)  
**Date:** November 19, 2026  
**Status:** FULLY STANDARDIZED  

---

## 1. Typeface Specifications

- **Primary Proportional Typeface:** **Inter** (`wght@300;400;500;600;700`).
- **Monospace & Code Typeface:** **JetBrains Mono** (`wght@400;500;600`).
- **Tabular Figures:**
  ```css
  .tabular-nums, .font-mono {
    font-feature-settings: "tnum", "cv02", "cv03", "cv04", "cv11";
    font-variant-numeric: tabular-nums;
  }
  ```

---

## 2. Standardized Type Scale & Hierarchy

| Semantic Level | Font Size | Font Weight | Line Height | Tracking | Color Token | Application |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Page Title** | 28px (`1.75rem`) | 800 (Bold) | 1.2 | `-0.025em` | `#10243A` / `#FFFFFF` | Module Hero Header |
| **Section Title**| 18px (`1.125rem`)| 700 (SemiBold)| 1.3 | `-0.015em` | `#10243A` | Container & Block Headings |
| **Card Headline**| 14px (`0.875rem`)| 600 (SemiBold)| 1.3 | Normal | `#10243A` | Dialog & Modal Titles |
| **KPI Metric** | 24px (`1.5rem`) | 800 (Bold) | 1.2 | `tnum` | `#0F172A` / `#0D9488` | Key Metric Display Values |
| **Body Primary** | 14px (`0.875rem`)| 400 (Regular) | 1.5 | Normal | `#172B4D` | General Paragraphs & Forms |
| **Body Secondary**| 13px (`0.8125rem`)| 500 (Medium) | 1.4 | Normal | `#52647A` | Sub-labels, Descriptions |
| **Table Headings**| 11px (`0.6875rem`)| 700 (Bold) | 1.3 | `+0.05em` | `#334155` | Table Headers (Uppercase) |
| **Table Cells** | 13px (`0.8125rem`)| 500 (Medium) | 1.4 | `tnum` | `#172B4D` | Ledger Rows, Numeric Data |
| **Micro Labels** | 10px (`0.625rem`)| 700 (Bold) | 1.2 | `+0.05em` | `#718096` | Status Badges, Categories |
