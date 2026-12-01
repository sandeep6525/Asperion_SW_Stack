# Enterprise UI/UX Design System Report
**Asperion Corporate Finance & Operations Workbench**  
*Date: 18 November 2026*  
*Standard: Bloomberg Terminal / Stripe Institutional Dark Theme*

---

## 1. Design Philosophy & Aesthetic Foundation

The Asperion Finance interface is engineered to institutional banking and private equity standards, prioritizing:
1. **High Information Density**: Compact, legible typography and streamlined spatial budgeting that avoids excessive whitespace while preventing visual clutter.
2. **Predictable Layout Structure**: Standardized 12-column responsive grid, fixed collapsible sidebar, and sticky statutory topbar.
3. **Institutional Color Palette**: Deep navy backgrounds with high-contrast teal, cyan, and emerald accents designed for prolonged analytical focus.
4. **Tabular Numerals**: Numeric alignment ensuring immediate scanning of rupees, ratios, and percentages.

---

## 2. Institutional Color System

| Token | Hex Value | Role & Usage |
|---|---|---|
| **Primary Navy Background** | `#071324` | Global application shell, main page container |
| **Surface Card Background** | `#09172c` | Content cards, data tables, modals, visualization containers |
| **Elevated Surface** | `#0f223d` | Hover states, active filter chips, table headers |
| **Institutional Border** | `#1e293b` | 1px clean card and divider borders |
| **Accent Teal (Primary)** | `#0d9488` | Active navigation, primary action buttons, key positive metrics |
| **Accent Cyan** | `#06b6d4` | Secondary metric indicators, revenue data series |
| **Emerald (Success)** | `#10b981` | Positive variances, balanced ledger badges, on-track OKRs |
| **Amber (Warning)** | `#f59e0b` | Liquidity watchlists, Grey-Zone Altman Z, pending approvals |
| **Rose / Crimson (Danger)** | `#ef4444` | Deficit burn, over-budget segments, Distress-Zone flags |
| **Muted Slate Text** | `#94a3b8` | Subtitles, helper text, chart grid lines, table labels |
| **High-Contrast Text** | `#f8fafc` | Primary KPI amounts, headers, table values |

---

## 3. Typography & Numerical Formatting

- **Font Family**: Clean sans-serif system stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial`).
- **Tabular Numerals**: Enforced on all monetary figures and percentages via `.tabular-nums` (`font-feature-settings: "tnum"`).
- **Scale Hierarchy**:
  - Hero KPI Amount: `text-2xl` to `text-3xl font-black`
  - Card Heading: `text-sm font-bold uppercase tracking-wider`
  - Contextual Subtitle: `text-xs font-medium text-slate-400`
  - Table Cell Text: `text-xs font-semibold`
  - Statutory Badges: `text-[10px] font-extrabold uppercase`

---

## 4. Component Standards

### 4.1 Collapsible Sidebar Navigation (`Sidebar.tsx`)
- Fixed positioning (`fixed top-0 left-0 bottom-0`).
- Dual mode: Collapsed (`68px`) on desktop for maximum content workspace; expands on hover or pin (`280px`).
- Mobile responsive overlay with backdrop blur (`z-50`).
- Role-based menu item visibility powered by `useCanAccessModule`.
- Active route indicator with left teal border strip and glowing backdrop.

### 4.2 Topbar Command Header (`Topbar.tsx`)
- Displays corporate statutory identity:
  - Entity: `ASPERION DIGITAL TECHNOLOGIES PVT LTD`
  - CIN: `U72900MH2026PTC123456`
  - Accounting Standard: `Ind AS`
- Real-time role and persona switcher supporting all 10 corporate roles.
- Direct demo data seed trigger and print shortcut.

### 4.3 Institutional Financial KPI Cards (`KPICard.tsx`)
- Left accent border (`border-l-4 border-teal-500`).
- Clean hover elevation (`hover:-translate-y-0.5 hover:shadow-lg`).
- Status badge with color-coded background (`bg-emerald-500/15 text-emerald-400`).
- Click-to-inspect trigger opening the underlying ledger formula modal.

### 4.4 Data Display Tables (`DataTable.tsx`)
- Built-in search input with instant debounced filtering.
- Multi-column sort with bidirectional arrow indicators.
- Pagination controls with customizable page sizes.
- Direct CSV export button generating structured spreadsheet files.

### 4.5 Visual Analytics Suite (Recharts)
- Custom dark tooltips styled with `#0f172a` backgrounds and `#1e293b` borders.
- Formatted currency axes (`₹Lakhs`, `₹Crores`).
- Responsive sizing (`ResponsiveContainer width="100%" height={280}`).

---

## 5. Responsive Breakpoint Coverage

- **Mobile (< 768px)**: Single-column stacked cards, sliding sidebar drawer, horizontal scroll on filter chips.
- **Tablet (768px - 1024px)**: 2-column KPI grid, stacked chart rows, compact table pagination.
- **Desktop (1024px+)**: Full 12-column grid, dual-chart side-by-side comparative views, persistent pinned navigation.
