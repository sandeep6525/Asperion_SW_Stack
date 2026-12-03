# Asperion Finance Global Theme Redesign Report

## 1. Executive Summary
The entire Asperion Corporate Finance & Operations Workbench has been upgraded to a unified institutional design system inspired by Bloomberg, Stripe, and modern enterprise banking platforms.

The new theme replaces inconsistent dark backgrounds with crisp white content surfaces (`#FFFFFF`), an off-white workspace background (`#F4F7FB`), an institutional deep navy sidebar (`#10243A` / `#0B1728`), and interactive teal accents (`#0D9488`).

---

## 2. Global Design System Specifications

### 2.1 Palette Tokens
- **Primary Navy**: `#10243A` (Used for sidebar, topbar, and hero page headers)
- **Deep Navy**: `#0B1728` (Used for sidebar header, user badge, and command modals)
- **Secondary Blue**: `#1D4ED8` (Used for comparisons, links, and secondary indicators)
- **Professional Teal**: `#0D9488` (Used for active navigation, primary action buttons, and KPI highlights)
- **Light Teal**: `#CCFBF1` (Used for active badges, soft highlights, and focus rings)
- **Main Background**: `#F4F7FB` (High-contrast canvas for financial tables and cards)
- **Card Background**: `#FFFFFF` (Clean white content surfaces with subtle borders)
- **Border**: `#E2E8F0` (Crisp separation for tables, inputs, and card containers)
- **Primary Text**: `#172B4D` (High-legibility charcoal navy for values, headers, and body copy)
- **Secondary Text**: `#64748B` (Muted slate for labels, timestamps, and subtitles)
- **Status Colors**:
  - Success: `#16A34A` (Background: `#DCFCE7`, Border: `#86EFAC`)
  - Warning: `#D97706` (Background: `#FEF3C7`, Border: `#FCD34D`)
  - Danger: `#DC2626` (Background: `#FEE2E2`, Border: `#FCA5A5`)
  - Information: `#2563EB` (Background: `#DBEAFE`, Border: `#93C5FD`)

---

## 3. Component Architecture

### 3.1 Centralized CSS Architecture
The design system is structured across:
- `frontend/src/styles/tokens.css`: Core design tokens, CSS variables, radii, shadows, typography scale.
- `frontend/src/styles/global.css`: Base typography, scrollbar styling, card and table utility classes.
- `frontend/src/styles/theme.css`: Theme exports and color utility bindings.
- `frontend/src/index.css`: Global cascading overrides enforcing the institutional light theme across all 20+ feature pages and modals.

### 3.2 Reusable UI Component Library (`frontend/src/components/ui/`)
- **`KPICard`**: Standardized financial metric card with variants (`default`, `teal`, `success`, `warning`, `danger`), trend indicators, and formatted numerals.
- **`Modal`**: Standardized institutional dialog with backdrop blur, crisp headers, and responsive sizing.
- **`Badge`**: Status badge supporting `success`, `warning`, `danger`, `info`, `teal`, and `neutral`.
- **`Button`**: Institutional action buttons supporting `primary`, `secondary`, `outline`, `danger`, and `ghost`.

---

## 4. Sidebar & Header Upgrades

### Sidebar (`Sidebar.tsx`)
- Deep navy background (`#10243A`) with dark header strip (`#0B1728`).
- Teal active route pill (`#0D9488`) with shadow accent and white bold typography.
- Expandable on hover (68px $\leftrightarrow$ 280px) with pin/unpin state.
- Category groupings preserved: Executive & Strategy, Core Accounting, Treasury & Capital, Operations & CFO Tools, Governance, Risk & Tax.
- RBAC module filtering: Automatically hides links based on active user role.

### Global Header (`Topbar.tsx`)
- High-contrast institutional navy banner (`#10243A`).
- Company branding & CIN badge (`U72900MH2026PTC123456`).
- Live system indicator with pulsing status dot.
- Quick search shortcut (`Ctrl K`).
- PDF export print trigger.
- Persona switcher dropdown with instant RBAC role transition.
- Demo data seeding shortcut for Admin users.

---

## 5. Visualizations & Chart Polish
- **Axis & Grids**: Light gridlines (`#E2E8F0`) with legible slate axis labels (`#64748B`).
- **Tooltips**: Institutional dark navy tooltips (`#10243A`) with crisp borders and teal formatted values.
- **Data Series**: Professional Teal (`#0D9488`) and Institutional Blue (`#1D4ED8`) for primary financial data.

---

## 6. Verification & Build Confirmation
- **Automated Test Suite**: 100 / 100 Tests Passed (100%).
- **Frontend Production Build**: `npm run build` compiled with zero TypeScript or packaging errors into `web_dist/`.
