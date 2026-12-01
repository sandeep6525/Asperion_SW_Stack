# Module 12: Cap Table & Waterfall Implementation Report

## 1. Executive Summary
The Cap Table & Waterfall module (`/cap-table` & `/cap-table-waterfall`) manages equity capitalization, Series Seed Compulsorily Convertible Preference Shares (CCPS), employee option pools (ESOP), funding round dilution simulation, and exit liquidation waterfall scenarios.

---

## 2. Equity Capital Structure
The equity capital structure is maintained across statutory registers (`investor`, `shareholding`, `cap_table`):

| Stakeholder Category | Security Instrument | Shares Allocated | Equity Ownership (%) | Governance & Preference |
|---|---|:---:|:---:|---|
| **Founders / Promoter Group** | Equity Shares (Par ₹10) | 80,000 | 80.0% | Managing Director, Board Chair, Common Equity |
| **Alpha Peak Ventures Fund I**| Series Seed CCPS (0.01%) | 10,000 | 10.0% | 1x Non-Participating Preference, Board Director |
| **YuktiPrep ESOP Trust 2026**| Reserved Option Pool | 8,000 | 8.0% | 4-Year Vesting with 1-Year Cliff |
| **EdTech Angels Syndicate** | Series Seed CCPS (0.01%) | 2,000 | 2.0% | 1x Non-Participating Preference, Pro-Rata |
| **Total Fully Diluted** | | **100,000** | **100.0%** | |

---

## 3. Dilution Simulation Engine (`dilution-simulator`)
Allows executive leadership and CFOs to model new venture capital investments before signing term sheets:
$$\text{Post-Money Valuation} = \text{Pre-Money Valuation} + \text{Investment Amount}$$
$$\text{Effective Share Price} = \frac{\text{Pre-Money Valuation}}{\text{Existing Shares}}$$
$$\text{New Shares Issued} = \frac{\text{Investment Amount}}{\text{Effective Share Price}}$$
$$\text{Post-Dilution Ownership (\%)} = \frac{\text{Shares Held}}{\text{Total Post-Closing Shares}} \times 100$$

- **ESOP Expansion Option**: Simulates pre-closing or post-closing unallocated option pool expansions (e.g. creating an additional 2–5% reserve).
- **Pro-Forma Ownership Breakdown**: Automatically projects revised founder, new investor, existing VC, and ESOP pool holdings.

---

## 4. Exit Liquidation Waterfall Engine (`cap-table-waterfall`)
Evaluates payout outcomes across M&A acquisition or IPO exit scenarios:
- **1x Non-Participating Liquidation Preference**: Preferred investors receive the greater of:
  1. Return of initial committed capital $\times$ Preference Multiple ($1.0\text{x}$).
  2. Pro-rata share of proceeds upon conversion to common equity.
- **Scenario Distinction**:
  - *Downside Protection*: In modest exits, liquidation preference ensures seed investors recoup principal before common distributions.
  - *Common Conversion*: In high-value exits, preferred investors voluntarily convert to common equity to capture full upside participation.
