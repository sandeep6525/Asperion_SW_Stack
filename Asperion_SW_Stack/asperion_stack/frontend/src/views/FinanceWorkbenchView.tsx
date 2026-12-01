import React, { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { UIProvider } from '../finance_workbench/store/UIContext';
import { AuthProvider, useAuth } from '../finance_workbench/features/auth/context/AuthContext';
import { NAV_CATEGORIES } from '../finance_workbench/config/navigation';

// All 25 Finance Workbench Pages imported directly from asperion_finance
import { DashboardPage } from '../finance_workbench/pages/dashboard/DashboardPage';
import { FinanceRegistersPage } from '../finance_workbench/pages/registers/FinanceRegistersPage';
import { LedgerJournalsPage } from '../finance_workbench/pages/ledger/LedgerJournalsPage';
import { ThreeStatementFinancialsPage } from '../finance_workbench/pages/statements/ThreeStatementFinancialsPage';
import { CfoWorkspacePage } from '../finance_workbench/pages/cfo/CfoWorkspacePage';
import { EnterpriseStructurePage } from '../finance_workbench/pages/modules/AllModulePages';

import { BusinessTechIntegrationPage } from '../finance_workbench/features/business-tech';
import { ArchitecturesStrategiesPage } from '../finance_workbench/features/architectures';
import { BankingDashboardPage } from '../finance_workbench/features/banking';
import { ArApAgingPage } from '../finance_workbench/features/receivables-payables';
import { TaxCompliancePage } from '../finance_workbench/features/tax-compliance';
import { GatewaySettlementPage } from '../finance_workbench/features/gateway-settlement';
import { CapTablePage } from '../finance_workbench/features/cap-table';
import { AiEconomicsPage } from '../finance_workbench/features/ai-economics';
import { BatchOperationsPage } from '../finance_workbench/features/batch-operations';
import { InvestorsPage } from '../finance_workbench/features/investors';
import { CfaMetricsPage } from '../finance_workbench/features/financial-health';
import { PlanningPage } from '../finance_workbench/features/planning';
import { BoardReportPage } from '../finance_workbench/features/board-reports';
import { ControlsClosePage } from '../finance_workbench/features/controls-close';
import { ConnectorsPage } from '../finance_workbench/features/administration';
import { SecurityGuardrailsPage } from '../finance_workbench/features/audit';
import { FinancialHealthRatiosPage } from '../finance_workbench/features/financial-health/pages/FinancialHealthRatiosPage';
import { ScenarioTestingPage } from '../finance_workbench/features/scenario-testing/pages/ScenarioTestingPage';
import { FinancialReportsPdfPage } from '../finance_workbench/features/board-reports/pages/FinancialReportsPdfPage';

interface FinanceWorkbenchViewProps {
  persona?: string;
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
              <p className="text-xs text-rose-700">
                If <code>run_server.py</code> was already running before this update, restart it so the new Finance Workbench API routes and migrated <code>finance.db</code> are loaded.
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
            renderFinancePage(activeSubPath)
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
