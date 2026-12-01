import React, { Suspense, lazy, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { UIProvider } from '../finance_workbench/store/UIContext';
import { AuthProvider, useAuth } from '../finance_workbench/features/auth/context/AuthContext';
import { NAV_CATEGORIES } from '../finance_workbench/config/navigation';

// Lazy-loaded Finance Workbench pages (migrated from asperion_finance/frontend)
const DashboardPage = lazy(() =>
  import('../finance_workbench/pages/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const FinanceRegistersPage = lazy(() =>
  import('../finance_workbench/pages/registers/FinanceRegistersPage').then((m) => ({ default: m.FinanceRegistersPage }))
);
const LedgerJournalsPage = lazy(() =>
  import('../finance_workbench/pages/ledger/LedgerJournalsPage').then((m) => ({ default: m.LedgerJournalsPage }))
);
const ThreeStatementFinancialsPage = lazy(() =>
  import('../finance_workbench/pages/statements/ThreeStatementFinancialsPage').then((m) => ({
    default: m.ThreeStatementFinancialsPage,
  }))
);
const CfoWorkspacePage = lazy(() =>
  import('../finance_workbench/pages/cfo/CfoWorkspacePage').then((m) => ({ default: m.CfoWorkspacePage }))
);
const EnterpriseStructurePage = lazy(() =>
  import('../finance_workbench/pages/modules/AllModulePages').then((m) => ({ default: m.EnterpriseStructurePage }))
);

const BusinessTechIntegrationPage = lazy(() =>
  import('../finance_workbench/features/business-tech').then((m) => ({ default: m.BusinessTechIntegrationPage }))
);
const ArchitecturesStrategiesPage = lazy(() =>
  import('../finance_workbench/features/architectures').then((m) => ({ default: m.ArchitecturesStrategiesPage }))
);
const BankingDashboardPage = lazy(() =>
  import('../finance_workbench/features/banking').then((m) => ({ default: m.BankingDashboardPage }))
);
const ArApAgingPage = lazy(() =>
  import('../finance_workbench/features/receivables-payables').then((m) => ({ default: m.ArApAgingPage }))
);
const TaxCompliancePage = lazy(() =>
  import('../finance_workbench/features/tax-compliance').then((m) => ({ default: m.TaxCompliancePage }))
);
const GatewaySettlementPage = lazy(() =>
  import('../finance_workbench/features/gateway-settlement').then((m) => ({ default: m.GatewaySettlementPage }))
);
const CapTablePage = lazy(() =>
  import('../finance_workbench/features/cap-table').then((m) => ({ default: m.CapTablePage }))
);
const AiEconomicsPage = lazy(() =>
  import('../finance_workbench/features/ai-economics').then((m) => ({ default: m.AiEconomicsPage }))
);
const BatchOperationsPage = lazy(() =>
  import('../finance_workbench/features/batch-operations').then((m) => ({ default: m.BatchOperationsPage }))
);
const InvestorsPage = lazy(() =>
  import('../finance_workbench/features/investors').then((m) => ({ default: m.InvestorsPage }))
);
const CfaMetricsPage = lazy(() =>
  import('../finance_workbench/features/financial-health').then((m) => ({ default: m.CfaMetricsPage }))
);
const PlanningPage = lazy(() =>
  import('../finance_workbench/features/planning').then((m) => ({ default: m.PlanningPage }))
);
const BoardReportPage = lazy(() =>
  import('../finance_workbench/features/board-reports').then((m) => ({ default: m.BoardReportPage }))
);
const ControlsClosePage = lazy(() =>
  import('../finance_workbench/features/controls-close').then((m) => ({ default: m.ControlsClosePage }))
);
const ConnectorsPage = lazy(() =>
  import('../finance_workbench/features/administration').then((m) => ({ default: m.ConnectorsPage }))
);
const SecurityGuardrailsPage = lazy(() =>
  import('../finance_workbench/features/audit').then((m) => ({ default: m.SecurityGuardrailsPage }))
);
const FinancialHealthRatiosPage = lazy(() =>
  import('../finance_workbench/features/financial-health/pages/FinancialHealthRatiosPage').then((m) => ({
    default: m.FinancialHealthRatiosPage,
  }))
);
const ScenarioTestingPage = lazy(() =>
  import('../finance_workbench/features/scenario-testing/pages/ScenarioTestingPage').then((m) => ({
    default: m.ScenarioTestingPage,
  }))
);
const FinancialReportsPdfPage = lazy(() =>
  import('../finance_workbench/features/board-reports/pages/FinancialReportsPdfPage').then((m) => ({
    default: m.FinancialReportsPdfPage,
  }))
);

interface FinanceWorkbenchViewProps {
  persona?: string;
}

class FinancePageErrorBoundary extends React.Component<
  { subPath: string; children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { subPath: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected render error' };
  }

  componentDidUpdate(prevProps: { subPath: string }) {
    if (prevProps.subPath !== this.props.subPath && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-rose-900 space-y-3">
          <div className="font-bold text-sm flex items-center gap-2">
            <i className="fa-solid fa-triangle-exclamation text-rose-600" />
            Finance Page Render Error
          </div>
          <div className="text-xs font-mono bg-white p-3 rounded-lg border border-rose-200">
            {this.state.message}
          </div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-3.5 py-2 bg-rose-700 hover:bg-rose-600 text-white rounded-lg text-xs font-semibold"
          >
            Retry Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function renderFinancePage(subPath: string): React.ReactNode {
  switch (subPath) {
    case 'dashboard':
    case 'overview':
    case '':
      return <DashboardPage />;
    case 'business-tech':
    case 'business-tech-integration':
      return <BusinessTechIntegrationPage />;
    case 'cfa-metrics':
      return <CfaMetricsPage />;
    case 'architectures':
    case 'architectures-strategies':
      return <ArchitecturesStrategiesPage />;
    case 'board-report':
      return <BoardReportPage />;
    case 'statements':
      return <ThreeStatementFinancialsPage />;
    case 'enterprise-structure':
      return <EnterpriseStructurePage />;
    case 'ledger':
      return <LedgerJournalsPage />;
    case 'finance-registers':
      return <FinanceRegistersPage />;
    case 'ar-ap-aging':
      return <ArApAgingPage />;
    case 'banking':
    case 'banking-cash':
      return <BankingDashboardPage />;
    case 'gateway-settlement':
      return <GatewaySettlementPage />;
    case 'cap-table':
    case 'cap-table-waterfall':
      return <CapTablePage />;
    case 'investors':
    case 'investors-stakeholders':
      return <InvestorsPage />;
    case 'cfo-workspace':
      return <CfoWorkspacePage />;
    case 'ai-economics':
    case 'ai-compute':
      return <AiEconomicsPage />;
    case 'batch-operations':
      return <BatchOperationsPage />;
    case 'planning':
    case 'planning-calculators':
      return <PlanningPage />;
    case 'financial-health':
      return <FinancialHealthRatiosPage />;
    case 'security-guardrails':
    case 'security':
      return <SecurityGuardrailsPage />;
    case 'reports':
    case 'financial-reports':
      return <FinancialReportsPdfPage />;
    case 'tax-compliance':
      return <TaxCompliancePage />;
    case 'controls-close':
      return <ControlsClosePage />;
    case 'connectors':
      return <ConnectorsPage />;
    case 'scenarios':
    case 'scenario-stress-testing':
      return <ScenarioTestingPage />;
    default:
      return <DashboardPage />;
  }
}

const FinanceWorkbenchShell: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser, currentRole, isLoading, error, state, refetchState } = useAuth();

  const activeSubPath = useMemo(() => {
    const parts = location.pathname.replace(/^\/+/, '').split('/');
    if (parts[0] === 'finance-workbench') {
      return parts[1] || 'dashboard';
    }
    return 'dashboard';
  }, [location.pathname]);

  const handleSelectMenu = (itemPath: string) => {
    const clean = itemPath.replace(/^\/+/, '');
    navigate(`/finance-workbench/${clean}`);
  };

  return (
    <div className="space-y-4">
      {/* Top Status Strip (Asperion Enterprise OS Slate/Blue Theme) */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white rounded-2xl px-5 py-4 shadow-lg border border-slate-800 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-400/30 flex items-center justify-center text-blue-300">
            <i className="fa-solid fa-landmark" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              Asperion Finance Workbench • CFO Edition v1.1
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              Actor: <span className="font-semibold text-white">{currentUser}</span> • Finance Role:{' '}
              <span className="uppercase font-bold text-emerald-300">{currentRole}</span> •{' '}
              {state?.journals?.length ?? 0} Journals • {state?.records?.length ?? 0} Register Records
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refetchState}
            className="px-3.5 py-2 rounded-xl bg-blue-800 hover:bg-blue-700 text-xs font-semibold border border-blue-600/50 transition"
          >
            <i className={`fa-solid fa-rotate mr-1.5 ${isLoading ? 'fa-spin' : ''}`} />
            Sync Ledger
          </button>
        </div>
      </div>

      {/* Full 5-Category, 25-Menu Fixed Left Sidebar + Independent Scrollable Right Pane */}
      <div className="flex flex-col xl:flex-row gap-4 xl:h-[calc(100vh-225px)] xl:overflow-hidden">
        <aside className="w-full xl:w-72 shrink-0 bg-slate-900 text-slate-300 rounded-2xl border border-slate-800 shadow-lg p-3 space-y-4 xl:h-full xl:overflow-y-auto">
          {NAV_CATEGORIES.map((category) => (
            <div key={category.name} className="space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {category.name}
              </div>
              {category.items.map((item) => {
                const Icon = item.icon;
                const cleanPath = item.path.replace(/^\/+/, '');
                const isActive = activeSubPath === cleanPath;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectMenu(item.path)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-xs font-medium transition ${
                      isActive
                        ? 'bg-blue-800 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.name}</span>
                    </span>
                    {item.badge && (
                      <span
                        className={`ml-2 px-1.5 py-0.5 rounded-full text-[9px] font-bold font-mono border shrink-0 ${
                          isActive
                            ? 'bg-blue-500/30 text-blue-100 border-blue-400/40'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        <section className="asperion-finance-surface flex-1 min-w-0 xl:h-full xl:overflow-y-auto pr-1">
          {isLoading && !state ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
              <i className="fa-solid fa-spinner fa-spin mr-2" />
              Loading Asperion Finance Workbench...
            </div>
          ) : !state ? (
            <div className="bg-rose-50 rounded-2xl border border-rose-200 p-6 text-rose-900 space-y-3">
              <div className="font-bold text-sm flex items-center gap-2">
                <i className="fa-solid fa-triangle-exclamation text-rose-600" />
                Finance Workbench Backend Unavailable
              </div>
              <p className="text-xs text-rose-800">
                {error || 'Could not connect to /api/v1/finance-workbench/state.'}
              </p>
              <button
                type="button"
                onClick={refetchState}
                className="px-3.5 py-2 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-xs font-semibold"
              >
                <i className="fa-solid fa-rotate mr-1.5" />
                Retry Connection
              </button>
            </div>
          ) : (
            <FinancePageErrorBoundary subPath={activeSubPath}>
              <Suspense
                fallback={
                  <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
                    <i className="fa-solid fa-spinner fa-spin mr-2" />
                    Loading Finance module...
                  </div>
                }
              >
                {renderFinancePage(activeSubPath)}
              </Suspense>
            </FinancePageErrorBoundary>
          )}
        </section>
      </div>
    </div>
  );
};

export const FinanceWorkbenchView: React.FC<FinanceWorkbenchViewProps> = ({
  persona = 'director@asperion.in',
}) => {
  return (
    <UIProvider>
      <AuthProvider persona={persona}>
        <FinanceWorkbenchShell />
      </AuthProvider>
    </UIProvider>
  );
};

export default FinanceWorkbenchView;
