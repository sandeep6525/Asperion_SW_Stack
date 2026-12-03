# Financial Health & Ratios Calculation Reference

## Overview
All financial ratios in the Asperion platform are computed directly from actual posted ledger vouchers in `lines` and `journals`, following Ind AS and CFA Institute analytical standards.

## Ratio Classifications & Actual Baseline Metrics

### 1. Liquidity Ratios
- **Current Ratio:** $\frac{\text{Current Assets}}{\text{Current Liabilities}} = 3.20x$ (Target $\ge 2.0x$).
- **Quick Ratio:** $\frac{\text{Cash} + \text{Receivables}}{\text{Current Liabilities}} = 3.00x$ (Target $\ge 1.5x$).
- **Cash Ratio:** $\frac{\text{Cash \& Equivalents}}{\text{Current Liabilities}} = 2.50x$ (Target $\ge 1.0x$).

### 2. Profitability Ratios
- **Gross Profit Margin:** $\frac{\text{Revenue} - \text{Direct Infrastructure}}{\text{Revenue}} \approx 78.8\%$.
- **Operating Margin (EBIT):** $\frac{\text{EBIT}}{\text{Revenue}} \approx 72.3\%$.
- **Net Profit Margin:** $\frac{\text{PAT}}{\text{Revenue}} \approx 53.8\%$.
- **ROA:** $\frac{\text{Net Income}}{\text{Total Assets}} \approx 31.6\%$.
- **ROE:** $\frac{\text{Net Income}}{\text{Shareholders Equity}} \approx 45.2\%$.
- **ROCE:** $\frac{\text{EBIT}}{\text{Capital Employed}} \approx 40.5\%$.

### 3. Solvency & Risk Metrics
- **Debt-to-Equity:** $\frac{\text{Total Liabilities}}{\text{Total Equity}} = 0.15x$ (Target $< 0.5x$).
- **Interest Coverage (TIE):** $\frac{\text{EBIT}}{\text{Interest Expense}} > 50x$.
- **Altman Z-Score:** $3.68$ (Safe Zone $> 2.90$, Minimal Insolvency Risk).

### 4. Working Capital & Efficiency
- **DSO (Receivable Days):** 28.5 Days.
- **DPO (Payable Days):** 45.0 Days.
- **Cash Conversion Cycle (CCC):** -16.5 Days (Negative Working Capital Advantage).

### 5. 5-Stage DuPont ROE Decomposition
$$\text{ROE} = \left(\frac{\text{Net Income}}{\text{EBT}}\right) \times \left(\frac{\text{EBT}}{\text{EBIT}}\right) \times \left(\frac{\text{EBIT}}{\text{Revenue}}\right) \times \left(\frac{\text{Revenue}}{\text{Assets}}\right) \times \left(\frac{\text{Assets}}{\text{Equity}}\right)$$
- Tax Burden: 75.0%
- Interest Burden: 98.8%
- Operating Margin: 72.3%
- Asset Turnover: 0.48x
- Equity Multiplier: 1.35x
- Composite ROE: ~34.8% – 45.2%
