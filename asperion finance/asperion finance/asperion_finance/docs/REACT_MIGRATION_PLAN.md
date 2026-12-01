# REACT MIGRATION PLAN: Asperion Finance Workbench

## 1. Migration Strategy Overview
We are transitioning from a monolithic single-file client (`web/app.js`, ~7,500 lines) into a modern, modular, production-ready React 19 application built with **Vite**, **TypeScript**, **Tailwind CSS**, **React Router v6+**, **TanStack Query v5**, **Lucide React**, and **Recharts**.

The Python backend (`finance.server`), calculation engines (`finance.models`, `finance.cfo`), connectors (`finance.connectors`), and SQLite persistence layer (`data/finance.db`) are preserved without disruption.

---

## 2. Directory Structure Plan

```
asperion_finance/
├── frontend/                        # Clean isolated React + Vite application
│   ├── index.html                   # HTML entry point
│   ├── package.json                 # Dependencies & scripts
│   ├── vite.config.ts               # Vite configuration with proxy to http://127.0.0.1:8080
│   ├── tsconfig.json                # TypeScript configuration
│   ├── tailwind.config.js           # Tailwind enterprise finance theme
│   ├── postcss.config.js            # PostCSS configuration
│   └── src/
│       ├── app/
│       │   ├── App.tsx              # Application root
│       │   ├── router.tsx           # Route definitions for all 25 modules + sub-routes
│       │   ├── providers.tsx        # React Query, Auth, and Theme providers
│       │   └── queryClient.ts       # TanStack Query client configuration
│       ├── components/
│       │   ├── ui/                  # Button, Input, Select, Modal, Badge, Toast, Tooltip, Tabs
│       │   ├── layout/              # AppLayout, Sidebar (auto-hover, pin, collapse), Topbar, Breadcrumbs
│       │   ├── data-display/        # DataTable (sort, search, pagination, CSV export), MetricCard
│       │   ├── charts/              # Reusable SVG & Recharts charts (Cash trajectory, P&L bar, etc.)
│       │   └── common/              # Global Command Palette (Ctrl+K), ConfirmDialog, ErrorBoundary
│       ├── pages/
│       │   ├── auth/                # LoginPage, UnauthorizedPage
│       │   ├── dashboard/           # DashboardPage (10 KPI cards, 4 visual charts, quick actions)
│       │   ├── banking/             # BankingCashHubPage
│       │   ├── statements/          # ThreeStatementFinancialsPage
│       │   ├── ledger/              # LedgerJournalsPage
│       │   ├── registers/           # FinanceRegistersPage (All 27 module registers with maker-checker)
│       │   ├── cfo/                 # CfoWorkspacePage (8 decision models)
│       │   ├── planning/            # PlanningCalculatorsPage (DCF, forecast, variance, recognition)
│       │   ├── captable/            # CapTableWaterfallPage
│       │   ├── investors/           # InvestorsStakeholdersPage
│       │   ├── aging/               # ArApAgingPage
│       │   ├── settlement/          # GatewaySettlementPage
│       │   ├── ai/                  # AiComputeEconomicsPage
│       │   ├── batch/               # BatchOperationsPage
│       │   ├── health/              # FinancialHealthRatiosPage
│       │   ├── tax/                 # TaxCompliancePage
│       │   ├── scenarios/           # ScenarioTestingPage
│       │   ├── security/            # SecurityGuardrailsPage
│       │   ├── reports/             # FinancialReportsPdfPage
│       │   ├── board/               # BoardReportPage
│       │   ├── controls/            # ControlsClosePage
│       │   ├── connectors/          # ConnectorsMcpPage
│       │   ├── business-tech/       # BusinessTechIntegrationPage (8 Pillars)
│       │   ├── architectures/       # ArchitecturesStrategiesPage
│       │   ├── cfa/                 # CfaMetricsHubPage
│       │   └── structure/           # EnterpriseStructurePage
│       ├── services/
│       │   ├── apiClient.ts         # Centralized Axios client with Bearer auth interceptors
│       │   ├── financeService.ts    # State, accounts, journals, and calculation engine calls
│       │   └── registerService.ts   # CRUD operations for 27 enterprise registers
│       ├── store/
│       │   ├── authStore.ts         # User, token, role, and persona state
│       │   └── uiStore.ts           # Sidebar pin state, active theme, date range filters
│       ├── types/
│       │   ├── finance.ts           # State, statements, journals, accounts, engines TypeScript interfaces
│       │   └── registers.ts         # Register item definitions
│       └── utils/
│           ├── formatters.ts        # Currency (₹ Lakhs, Crores, paise), dates, ratios
│           └── export.ts            # CSV and printable report generators
```

---

## 3. Server Integration & Delivery
Vite's development server will proxy `/api` requests directly to Python port `8080`.
For production packaging:
`npm run build` will output optimized bundles to `web/` (or `dist/`), allowing Python's loopback server to serve the React application directly.

