import React, { Suspense, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ModuleErrorBoundary from '../components/ModuleErrorBoundary';
import { UIProvider } from '../finance_workbench/store/UIContext';
import { AuthProvider, useAuth } from '../finance_workbench/features/auth/context/AuthContext';
import { resolveFinancePage } from '../finance_workbench/config/pageRegistry';
import { FinanceWorkbenchSidebar } from '../finance_workbench/components/layout/FinanceWorkbenchSidebar';

interface FinanceWorkbenchViewProps {
  persona?: string;
}

const FinanceWorkbenchShell: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser, currentRole, isLoading, error, state, refetchState } = useAuth();

  const activeSubPath = useMemo(() => {
    const parts = location.pathname.replace(/^\/+/, '').split('/');
    return parts[0] === 'finance-workbench' ? parts[1] || 'dashboard' : 'dashboard';
  }, [location.pathname]);

  const ActivePage = resolveFinancePage(activeSubPath);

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

      {/* Fixed 25-Menu Left Sidebar + Independent Scrollable Right Pane */}
      <div className="flex flex-col xl:flex-row gap-4 xl:h-[calc(100vh-225px)] xl:overflow-hidden">
        <FinanceWorkbenchSidebar
          activeSubPath={activeSubPath}
          onSelectPath={handleSelectMenu}
        />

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
            <ModuleErrorBoundary
              resetKey={activeSubPath}
              title="Finance Page Render Error"
              retryLabel="Retry Page"
            >
              <Suspense
                fallback={
                  <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
                    <i className="fa-solid fa-spinner fa-spin mr-2" />
                    Loading Finance module...
                  </div>
                }
              >
                <ActivePage />
              </Suspense>
            </ModuleErrorBoundary>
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
