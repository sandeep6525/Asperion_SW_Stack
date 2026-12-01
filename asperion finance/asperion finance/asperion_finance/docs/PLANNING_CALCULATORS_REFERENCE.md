# Planning Calculators & Valuation Reference

## Overview
The Planning Suite provides 7 dynamic financial calculators with instant recalculation, formula explanations, and historical audit trail persistence.

## Calculators & Formulas

### 1. DCF and WACC Valuation
- **DCF Formula:** $\text{EV} = \sum_{t=1}^n \frac{\text{FCF}_t}{(1 + WACC)^t} + \frac{\text{FCF}_n (1 + g)}{(WACC - g)(1 + WACC)^n}$
- **WACC Formula:** $WACC = \left(\frac{E}{V} \times K_e\right) + \left(\frac{D}{V} \times K_d \times (1 - T)\right)$
- **CAPM Formula:** $K_e = R_f + \beta \times (R_m - R_f)$

### 2. Break-Even Analysis
- **Contribution Margin:** $\text{CM} = \text{Selling Price} - \text{Unit Variable Cost}$
- **Break-Even Units:** $Q = \frac{\text{Fixed Costs}}{\text{Contribution Margin}}$

### 3. Cash Runway & Net Burn
- **Net Burn:** $\text{Monthly Outflows} - \text{Monthly Inflows}$
- **Runway Months:** $\frac{\text{Liquid Cash}}{\text{Net Monthly Burn}}$

### 4. Loan EMI (Reducing Balance)
- **Formula:** $EMI = \frac{P \times r \times (1+r)^n}{(1+r)^n - 1}$ where $r = \frac{\text{Annual Rate}}{12}$.

### 5. Compound Growth (CAGR)
- **Future Value:** $FV = P \times \left(1 + \frac{r}{n}\right)^{nt}$

### 6. Schedule II Depreciation
- **SLM Charge:** $\frac{\text{Gross Cost} - \text{Residual Value}}{\text{Useful Life}}$
- **WDV Rate:** $R = 1 - \left(\frac{S}{C}\right)^{1/n}$

### 7. Corporate Income Tax Estimation
- **Sec 115BAA:** $22\% \text{ Base Tax} + 10\% \text{ Surcharge} + 4\% \text{ Health \& Education Cess} = 25.168\% \text{ Effective Tax}$.
- **Advance Tax Schedule:** 15% (Q1), 45% (Q2), 75% (Q3), 100% (Q4).
