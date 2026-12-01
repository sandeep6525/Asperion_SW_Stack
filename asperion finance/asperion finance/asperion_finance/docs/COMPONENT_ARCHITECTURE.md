# ASPERION FINANCE — COMPONENT ARCHITECTURE & COMPOSITION
**Project:** Asperion Corporate Finance & Operations Workbench  
**Framework:** React 19 + TypeScript + Vite + Tailwind CSS  
**Architectural Layer:** Enterprise Common & Modular Component Hierarchy  

---

## 1. Architectural Overview

```
frontend/src/
├── components/
│   ├── layout/
│   │   ├── AppLayout.tsx           # Global shell with responsive sidebar + topbar
│   │   ├── Sidebar.tsx             # Collapsible primary navigation with 25 modules
│   │   └── Topbar.tsx              # Statutory header, persona switcher, search & actions
│   ├── common/
│   │   ├── DataTable.tsx           # Universal paginated, sortable financial table
│   │   ├── StatCard.tsx            # Standardized institutional KPI card
│   │   ├── StatusBadge.tsx         # Universal accessible semantic status tag
│   │   ├── LoadingSkeleton.tsx     # Skeleton placeholders for async loading states
│   │   ├── EmptyState.tsx          # Structured fallback when data registers are empty
│   │   ├── ErrorBoundary.tsx       # Unhandled React exception catcher
│   │   └── SearchCommand.tsx       # Omnibar Ctrl+K quick route/action switcher
│   └── ui/                         # Base primitive wrappers
├── features/
│   ├── auth/                       # 10 Role Personas, AuthContext, RBAC guards
│   ├── dashboard/                  # Executive Dashboard with 10 KPIs and 6 Recharts
│   └── (module features)/          # Core Accounting, Treasury, Statutory modules
└── pages/
    ├── dashboard/                  # Route entry for Executive Dashboard
    ├── cfo/                        # Route entry for CFO Workspace & 8 Models
    └── modules/                    # Consolidated 25 module pages with dynamic APIs
```

---

## 2. Reusable Component Specifications

### 2.1 Universal `DataTable`
The centerpiece of corporate reporting, supporting:
- Configurable typed column definitions (`key`, `label`, `align`, `render`, `sortable`).
- Automatic right-alignment and currency formatting for monetary data.
- Built-in pagination with selectable page sizes (10, 25, 50, 100).
- Live keyword search filtering.
- One-click institutional CSV export preserving raw numeric precision.

### 2.2 Institutional `StatCard`
Provides consistent metrics across the 25 modules:
- Primary metric value formatted with `tabular-nums`.
- Comparison indicator (Delta %, trend arrow, or target delta).
- Subtitle indicating Ind AS classification or underlying account code.
- Interactive drill-down click trigger invoking `MetricDetailModal`.

### 2.3 `SearchCommand` Omnibar (`Ctrl+K`)
Enables rapid keyboard-driven navigation across:
- All 25 sidebar financial modules.
- Statutory registers and tax filings.
- Quick user persona switching (CFO, Senior Accountant, External Auditor).
- Common actions (Post Journal, Record Payment, Trigger Backup).

### 2.4 Modal Dialog Hierarchy
- Background overlay: High-contrast `#0B1728` with subtle backdrop blur.
- Container: Surface `#FFFFFF` with `#E2E8F0` border and `shadow-2xl`.
- Header: Title, statutory description, and close trigger.
- Body: Scrollable contents with high-density form fields or transaction line tables.
- Footer: Distinct primary (`#0D9488`) and secondary actions with hotkeys (e.g. Esc to dismiss).
