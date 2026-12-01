# ASPERION FINANCE — DESIGN SYSTEM DOCUMENTATION
**Specification:** Asperion Institutional Design System v1.0  
**Target Applications:** High-Fidelity Corporate Finance, Treasury, General Ledger & Operations  

---

## 1. Tokens Architecture (`tokens.css`)

All design tokens are standardized in `frontend/src/styles/tokens.css` as native CSS custom properties.

### 1.1 Color Tokens
```css
:root {
  /* Brand Navy Spectrum */
  --color-primary-navy: #10243A;
  --color-deep-navy: #0B1728;
  --color-sidebar-bg: #10243A;
  --color-sidebar-border: #1E3A5F;
  --color-header-bg: #10243A;

  /* Accent & Action Tokens */
  --color-professional-teal: #0D9488;
  --color-professional-teal-hover: #0F766E;
  --color-light-teal: #CCFBF1;
  --color-secondary-blue: #1D4ED8;

  /* Surfaces & Dividers */
  --color-main-bg: #F4F7FB;
  --color-card-bg: #FFFFFF;
  --color-border: #E2E8F0;
  --color-border-subtle: #F1F5F9;
  --color-border-strong: #CBD5E1;

  /* Typography */
  --color-text-primary: #172B4D;
  --color-text-secondary: #64748B;
  --color-text-tertiary: #94A3B8;
  --color-text-inverse: #FFFFFF;

  /* Semantic Alerts */
  --color-success: #16A34A;
  --color-success-bg: #DCFCE7;
  --color-warning: #D97706;
  --color-warning-bg: #FEF3C7;
  --color-danger: #DC2626;
  --color-danger-bg: #FEE2E2;
  --color-info: #2563EB;
  --color-info-bg: #DBEAFE;
}
```

### 1.2 Spacing & Elevations
- **Sidebar Collapsed:** `68px` (Icon-only rail)
- **Sidebar Expanded:** `280px` (Full category hierarchy)
- **Header Height:** `64px` (Unified topbar)
- **Radius System:** `xs: 4px`, `sm: 6px`, `md: 8px`, `lg: 12px`, `xl: 16px`, `full: 9999px`
- **Elevation System:**
  - Card: `0 4px 6px -1px rgba(16, 36, 58, 0.06), 0 2px 4px -1px rgba(16, 36, 58, 0.04)`
  - Card Hover: `0 10px 15px -3px rgba(16, 36, 58, 0.08), 0 4px 6px -2px rgba(16, 36, 58, 0.04)`
  - Dialog Modal: `0 20px 25px -5px rgba(16, 36, 58, 0.2), 0 10px 10px -5px rgba(16, 36, 58, 0.1)`

---

## 2. Typography Hierarchy

| Level | Size | Weight | Tracking | Line Height | Application |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Page Title** | 28px (`1.75rem`) | 800 (Bold) | `-0.025em` | 1.2 | Module primary header |
| **Section Title**| 18px (`1.15rem`) | 700 (Semi-Bold) | `-0.015em` | 1.3 | Card / Block header |
| **Card Value** | 24px (`1.5rem`) | 800 (Bold) | `tnum` | 1.2 | KPI Metric headline |
| **Body Primary** | 14px (`0.875rem`)| 500 (Medium) | Normal | 1.5 | General descriptions, forms |
| **Table Data** | 13px (`0.8125rem`)| 500 / 600 | `tnum` | 1.4 | Financial tables, entries |
| **Caption/Tag** | 11px (`0.6875rem`)| 700 (Extrabold)| `+0.05em` | 1.3 | Category headers, status badges |

---

## 3. UI Component Patterns

### 3.1 Status Badges
Status indicators must always use accessible, institutional color pairings with a 1px border:
- `badge-success`: Text `#16A34A`, Background `#DCFCE7`, Border `#86EFAC`
- `badge-warning`: Text `#D97706`, Background `#FEF3C7`, Border `#FCD34D`
- `badge-danger`: Text `#DC2626`, Background `#FEE2E2`, Border `#FCA5A5`
- `badge-info`: Text `#2563EB`, Background `#DBEAFE`, Border `#93C5FD`

### 3.2 Financial Data Tables
- Sticky `thead` styled with `#F8FAFC`, uppercase 11px font, `#475569` text color.
- Row heights standardized at 44px with hover state `#F8FAFC`.
- All monetary columns right-aligned with monospace/tabular-nums class.
- Trailing actions (View, Edit, Post, Download) grouped into rightmost column.
