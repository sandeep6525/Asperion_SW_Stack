import React, { lazy } from 'react';

type LazyPage = React.LazyExoticComponent<React.ComponentType<any>>;

const DashboardPage = lazy(() =>
  import('../pages/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const FinanceRegistersPage = lazy(() =>
  import('../pages/registers/FinanceRegistersPage').then((m) => ({ default: m.FinanceRegistersPage }))
);
const LedgerJournalsPage = lazy(() =>
  import('../pages/ledger/LedgerJournalsPage').then((m) => ({ default: m.LedgerJournalsPage }))
);
const ThreeStatementFinancialsPage = lazy(() =>
  import('../pages/statements/ThreeStatementFinancialsPage').then((m) => ({
    default: m.ThreeStatementFinancialsPage,
  }))
);
const CfoWorkspacePage = lazy(() =>
  import('../pages/cfo/CfoWorkspacePage').then((m) => ({ default: m.CfoWorkspacePage }))
);
const EnterpriseStructurePage = lazy(() =>
  import('../pages/modules/AllModulePages').then((m) => ({ default: m.EnterpriseStructurePage }))
);

const BusinessTechIntegrationPage = lazy(() =>
  import('../features/business-tech').then((m) => ({ default: m.BusinessTechIntegrationPage }))
);
const ArchitecturesStrategiesPage = lazy(() =>
  import('../features/architectures').then((m) => ({ default: m.ArchitecturesStrategiesPage }))
);
const BankingDashboardPage = lazy(() =>
  import('../features/banking').then((m) => ({ default: m.BankingDashboardPage }))
);
const ArApAgingPage = lazy(() =>
  import('../features/receivables-payables').then((m) => ({ default: m.ArApAgingPage }))
);
const TaxCompliancePage = lazy(() =>
  import('../features/tax-compliance').then((m) => ({ default: m.TaxCompliancePage }))
);
const GatewaySettlementPage = lazy(() =>
  import('../features/gateway-settlement').then((m) => ({ default: m.GatewaySettlementPage }))
);
const CapTablePage = lazy(() =>
  import('../features/cap-table').then((m) => ({ default: m.CapTablePage }))
);
const AiEconomicsPage = lazy(() =>
  import('../features/ai-economics').then((m) => ({ default: m.AiEconomicsPage }))
);
const BatchOperationsPage = lazy(() =>
  import('../features/batch-operations').then((m) => ({ default: m.BatchOperationsPage }))
);
const InvestorsPage = lazy(() =>
  import('../features/investors').then((m) => ({ default: m.InvestorsPage }))
);
const CfaMetricsPage = lazy(() =>
  import('../features/financial-health').then((m) => ({ default: m.CfaMetricsPage }))
);
const PlanningPage = lazy(() =>
  import('../features/planning').then((m) => ({ default: m.PlanningPage }))
);
const BoardReportPage = lazy(() =>
  import('../features/board-reports').then((m) => ({ default: m.BoardReportPage }))
);
const ControlsClosePage = lazy(() =>
  import('../features/controls-close').then((m) => ({ default: m.ControlsClosePage }))
);
const ConnectorsPage = lazy(() =>
  import('../features/administration').then((m) => ({ default: m.ConnectorsPage }))
);
const SecurityGuardrailsPage = lazy(() =>
  import('../features/audit').then((m) => ({ default: m.SecurityGuardrailsPage }))
);
const FinancialHealthRatiosPage = lazy(() =>
  import('../features/financial-health/pages/FinancialHealthRatiosPage').then((m) => ({
    default: m.FinancialHealthRatiosPage,
  }))
);
const ScenarioTestingPage = lazy(() =>
  import('../features/scenario-testing/pages/ScenarioTestingPage').then((m) => ({
    default: m.ScenarioTestingPage,
  }))
);
const FinancialReportsPdfPage = lazy(() =>
  import('../features/board-reports/pages/FinancialReportsPdfPage').then((m) => ({
    default: m.FinancialReportsPdfPage,
  }))
);

export const FINANCE_PAGE_REGISTRY: Record<string, LazyPage> = {
  '': DashboardPage,
  dashboard: DashboardPage,
  overview: DashboardPage,
  'business-tech': BusinessTechIntegrationPage,
  'business-tech-integration': BusinessTechIntegrationPage,
  'cfa-metrics': CfaMetricsPage,
  architectures: ArchitecturesStrategiesPage,
  'architectures-strategies': ArchitecturesStrategiesPage,
  'board-report': BoardReportPage,
  statements: ThreeStatementFinancialsPage,
  'enterprise-structure': EnterpriseStructurePage,
  ledger: LedgerJournalsPage,
  'finance-registers': FinanceRegistersPage,
  'ar-ap-aging': ArApAgingPage,
  banking: BankingDashboardPage,
  'banking-cash': BankingDashboardPage,
  'gateway-settlement': GatewaySettlementPage,
  'cap-table': CapTablePage,
  'cap-table-waterfall': CapTablePage,
  investors: InvestorsPage,
  'investors-stakeholders': InvestorsPage,
  'cfo-workspace': CfoWorkspacePage,
  'ai-economics': AiEconomicsPage,
  'ai-compute': AiEconomicsPage,
  'batch-operations': BatchOperationsPage,
  planning: PlanningPage,
  'planning-calculators': PlanningPage,
  'financial-health': FinancialHealthRatiosPage,
  'security-guardrails': SecurityGuardrailsPage,
  security: SecurityGuardrailsPage,
  reports: FinancialReportsPdfPage,
  'financial-reports': FinancialReportsPdfPage,
  'tax-compliance': TaxCompliancePage,
  'controls-close': ControlsClosePage,
  connectors: ConnectorsPage,
  scenarios: ScenarioTestingPage,
  'scenario-stress-testing': ScenarioTestingPage,
};

export function resolveFinancePage(subPath: string): LazyPage {
  return FINANCE_PAGE_REGISTRY[subPath] || DashboardPage;
}
