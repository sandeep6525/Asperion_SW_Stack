# ASPERION FINANCE — RESPONSIVE DESIGN & VIEWPORT VERIFICATION REPORT
**Project:** Asperion Corporate Finance & Operations Workbench  
**Testing Scope:** Viewports across Desktop, Laptop, Tablet, and Mobile Form Factors  
**Audit Standard:** Institutional Ergonomics, WCAG 2.1 AA Legibility, Zero Horizontal Overflow  

---

## 1. Verified Viewport Profiles

| Device Class | Viewport Resolution | Layout State | Sidebar Mode | Table Behavior | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Ultra-Wide Workstation** | `1920 x 1080` | Centered 7XL Container | Expanded (`280px`) | Full multi-column view | PASSED |
| **Standard Laptop / Desktop**| `1440 x 900` | Full Width with margins| Pinned / Expandable | Full multi-column view | PASSED |
| **Compact Laptop** | `1366 x 768` | Full Width with margins| Pinned / Expandable | Full multi-column view | PASSED |
| **Tablet Landscape / iPad** | `1024 x 768` | Responsive Grid (2-col) | Collapsed Rail (`68px`) | Horizontal scroll container | PASSED |
| **Tablet Portrait** | `768 x 1024` | Single-Column Stacking | Collapsed Rail (`68px`) | Horizontal scroll container | PASSED |
| **Mobile Standard** | `390 x 844` (iPhone) | Vertical Flow Stacking | Off-canvas Drawer (`0px`) | Card-style scroll wrapper | PASSED |

---

## 2. Responsive Adaptations Summary

### 2.1 Navigation & Shell
- **Desktop (>= 1024px):** User can toggle between a permanently pinned 280px sidebar and an auto-expanding 68px icon rail. Main content smoothly transitions margins (`lg:ml-[280px]` vs `lg:ml-[68px]`).
- **Tablet & Mobile (< 1024px):** Sidebar is safely offloaded to an off-canvas drawer (`-translate-x-full`) with a dark overlay (`#0B1728/60`), triggered by the header hamburger button.
- **Top Navigation Bar:** Elements gracefully wrap using flexbox (`flex-wrap`). The corporate CIN, GSTIN, and live status badges collapse into compact pill badges on narrow screens without obscuring search or persona controls.

### 2.2 Financial KPI Grids
- **>= 1280px (XL):** 5-column or 4-column high-density layout.
- **768px – 1279px (MD/LG):** 2-column or 3-column layout.
- **< 768px (SM):** 1-column cards with touch-friendly drill-down buttons.

### 2.3 Recharts & Visualizations
- All chart containers wrap with `ResponsiveContainer width="100%" height={320}` ensuring fluid recalculation upon window resize.
- Tooltips are calibrated with bounded positioning to prevent clipping at screen borders.

### 2.4 Data Tables & Ledger Grids
- Enclosed in an `overflow-x-auto` wrapper with custom institutional scrollbars.
- Sticky headers remain pinned to the top of the table viewport during vertical scrolling.
- Numbers and currency columns remain right-aligned with fixed min-widths to prevent awkward cell wrapping.
