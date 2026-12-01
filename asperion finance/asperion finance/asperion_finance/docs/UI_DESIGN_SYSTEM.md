# Asperion Corporate Finance — Enterprise Design System Specification

## 1. System Vision & Architecture
Asperion Corporate Finance & Operations Workbench is an institutional-grade corporate finance ERP platform. The design system enforces consistent visual hierarchy, high-contrast legibility, precise financial data presentation, and strict layout stability.

---

## 2. Global Color Tokens

### 2.1 Core Brand & Canvas
| Token Name | Hex Code | Purpose / Application | Contrast Ratio (vs #FFFFFF) |
| :--- | :--- | :--- | :--- |
| **Primary Navy** | `#10243A` | Page headers, top navigation background, strong container badges | 13.8:1 (AAA) |
| **Deep Navy** | `#0B1728` | Left-hand navigation sidebar, terminal/footer elements | 17.2:1 (AAA) |
| **Secondary Navy** | `#183653` | Sub-headers, panel titles, elevated toolbars | 10.5:1 (AAA) |
| **Professional Teal** | `#0D9488` | Primary call-to-action buttons, active tab indicators, brand accents | 4.8:1 (AA) |
| **Teal Hover** | `#0F766E` | Hover state for interactive primary actions | 6.4:1 (AA Large) |
| **Main Background** | `#F4F7FB` | Application canvas / body workspace background | 1.08:1 (soft background) |
| **Card Background** | `#FFFFFF` | Financial cards, table containers, modal bodies, flyouts | 1.0:1 (pure white surface) |
| **Section Background** | `#F8FAFC` | Table headers, secondary panels, inset formula summaries | 1.05:1 (neutral cool light) |

### 2.2 Text & Typography Palette
| Token Name | Hex Code | Context / Usage | Contrast Ratio |
| :--- | :--- | :--- | :--- |
| **Text Primary** | `#172B4D` | Primary headings, table data values, card values | 12.1:1 on `#FFFFFF` (AAA) |
| **Text Secondary** | `#475569` | Metric labels, table header titles, descriptive body copy | 6.8:1 on `#FFFFFF` (AA) |
| **Text Muted** | `#64748B` | Timestamp notes, sub-labels, helper microcopy | 4.6:1 on `#FFFFFF` (AA) |
| **Text Disabled** | `#94A3B8` | Inactive controls, placeholder text | 2.6:1 (non-critical controls) |
| **Text on Dark** | `#FFFFFF` | Text on `#10243A` (Header) and `#0B1728` (Sidebar) | > 13.8:1 (AAA) |
| **Link Color** | `#0D9488` | Hyperlinks, "View All" actions, breadcrumb links | 4.8:1 on `#FFFFFF` (AA) |

### 2.3 Borders & Elevation
| Token Name | Hex Code | Usage |
| :--- | :--- | :--- |
| **Border Default** | `#E2E8F0` | Default card boundaries, table cell grid lines, input outlines |
| **Border Strong** | `#CBD5E1` | Active modal borders, pinned table column dividers |
| **Border Focus** | `#0D9488` | Active input ring focus, selected row highlights |
| **Shadow Subtle** | `0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)` | Standard card elevation |
| **Shadow Modal** | `0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)` | Overlay dialogs |

### 2.4 Status & Accounting Alert Tokens
| Status | Badge / Surface Hex | Border Hex | Text / Icon Hex | Accounting Use Case |
| :--- | :--- | :--- | :--- | :--- |
| **Success** | `#DCFCE7` | `#86EFAC` | `#15803D` | Balanced Ledger, Settled Gateway Payout, Approved Voucher |
| **Warning** | `#FEF3C7` | `#FCD34D` | `#D97706` | Pending Approval, Aging 31–60 Days, Near Threshold |
| **Danger** | `#FEE2E2` | `#FCA5A5` | `#DC2626` | Out-of-Balance, Overdue >90 Days, Failed Gateway, Rejected |
| **Info / Neutral** | `#DBEAFE` | `#93C5FD` | `#1E40AF` | Draft Voucher, Processing Batch, Informational Notice |

---

## 3. Financial Recharts Palette
Standardized across all Recharts visualizations:
- **Revenue / Income:** `#0D9488` (Teal)
- **Expenses / Outflows:** `#DC2626` (Red)
- **Assets / Cash Reserves:** `#2563EB` (Blue)
- **Liabilities / Debt:** `#D97706` (Amber)
- **Net Cash Flow / Inflows:** `#0891B2` (Cyan)
- **Net Profit / Surplus:** `#15803D` (Green)
- **Financial Projections / Forecast:** `#8B5CF6` (Purple)

---

## 4. Typography Scale & Hierarchy

- **Font Family:** `Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
- **Monospace & Numerical Alignment:** `font-variant-numeric: tabular-nums` for all financial tables, currencies, voucher numbers, and reconciliation balances.

| Scale Item | Size / Line Height | Weight | Tailwind Equivalent | Use Case |
| :--- | :--- | :--- | :--- | :--- |
| **Page Title (H1)** | 24px / 32px | 700 (Bold) | `text-2xl font-bold` | Main Module Header |
| **Section Title (H2)** | 18px / 26px | 600 (Semibold) | `text-lg font-semibold` | Card Group, Dashboard Section |
| **Card Heading (H3)** | 15px / 22px | 600 (Semibold) | `text-[15px] font-semibold` | Card / Table Header |
| **Table Header** | 12px / 16px | 600 (Semibold) | `text-xs font-semibold uppercase` | Table column labels (`tracking-wider`) |
| **Table Data / Body** | 13px / 20px | 400 or 500 | `text-sm font-normal` | Standard financial grid cell |
| **KPI Metrics** | 24px / 30px | 700 (Bold) | `text-2xl font-bold font-mono` | Card hero financial metric |
| **Microcopy / Badges**| 11px / 14px | 500 (Medium) | `text-[11px] font-medium` | Status pills, voucher date stamps |

---

## 5. Layout Shell & Navigation Rules

1. **Fixed Sidebar:**
   - Width: `280px`
   - Background: Deep Navy `#0B1728`
   - Position: `fixed`, `top: 0`, `bottom: 0`, `left: 0`, `z-index: 40`.
   - Independent vertical scrolling with custom discreet scrollbar.
   - Active Module Pill: Teal background `#0D9488`, pure white text, rounded corners.
   - Zero overlap: Main content has exact `margin-left: 280px`.

2. **Application Header (Topbar):**
   - Height: `64px` (`h-16`)
   - Background: Pure White `#FFFFFF`
   - Border Bottom: 1px solid `#E2E8F0`
   - Position: `sticky`, `top: 0`, `z-index: 30`.
   - Includes breadcrumbs, live database indicator, system search, notifications, and user profile drawer.

3. **Workspace Canvas (Main):**
   - Background: `#F4F7FB`
   - Min Height: `100vh`
   - Independent vertical scrolling for financial grids and analytics panels.
