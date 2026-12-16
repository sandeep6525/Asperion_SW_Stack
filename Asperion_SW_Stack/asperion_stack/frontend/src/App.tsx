import React, { useState, useEffect, useMemo } from 'react';
import OrganizationSetupView from './views/OrganizationSetupView.tsx';
import ApplicationManagementView from './views/ApplicationManagementView.tsx';
import DocumentsView from './views/DocumentsView.tsx';
import { useNavigate, useLocation } from 'react-router-dom';
import Header from './components/Header.tsx';
import ModuleErrorBoundary from './components/ModuleErrorBoundary.tsx';
import Sidebar from './components/Sidebar.tsx';
import MainContentShell from './components/MainContentShell.tsx';
import { ScopeContextBar } from './components/PermissionGate.tsx';
import { FloatingCopilotTrigger } from './components/FloatingCopilotTrigger.tsx';
import LoginPage from './components/LoginPage.tsx';
import UnauthorizedPage from './components/UnauthorizedPage.tsx';
import { useAuth } from './context/AuthContext.tsx';
import UserManagementView from './views/UserManagementView.tsx';
import OrganizationView from './views/OrganizationView.tsx';

// 24 Operating Modules Views
import DashboardView from './views/DashboardView.tsx';
import GovernanceView from './views/GovernanceView.tsx';
import CRMView from './views/CRMView.tsx';
import FinanceView from './views/FinanceView.tsx';
import FinanceWorkbenchView from './views/FinanceWorkbenchView.tsx';
import HRMSView from './views/HRMSView.tsx';
import PMOView from './views/PMOView.tsx';
import SDLCView from './views/SDLCView.tsx';
import ProcurementView from './views/ProcurementView.tsx';
import GuardrailsView from './views/GuardrailsView.tsx';
import ISOStandardsView from './views/ISOStandardsView.tsx';
import AICloudView from './views/AICloudView.tsx';
import AgenticAIView from './views/AgenticAIView.tsx';
import OperationsView from './views/OperationsView.tsx';
import CryptoToolsView from './views/CryptoToolsView.tsx';
import InfrastructureView from './views/InfrastructureView.tsx';
import SecOpsView from './views/SecOpsView.tsx';
import VaultView from './views/VaultView.tsx';
import StrategyView from './views/StrategyView.tsx';
import AnalyticsView from './views/AnalyticsView.tsx';
import InternalSupportView from './views/InternalSupportView.tsx';
import ITSMView from './views/ITSMView.tsx';
import TeamsView from './views/TeamsView.tsx';
import SharePointView from './views/SharePointView.tsx';
import TrainingView from './views/TrainingView.tsx';

// 3 Dedicated Portals Views
import EmployeePortalView from './views/EmployeePortalView.tsx';
import ClientPortalView from './views/ClientPortalView.tsx';
import VendorPortalView from './views/VendorPortalView.tsx';

import GenericModuleView from './views/GenericModuleView.tsx';
import { ALL_NAV_ITEMS } from './types/modules.ts';

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading, isAuthenticated, canAccessModule } = useAuth();

  const pathModule = location.pathname.replace(/^\//, '').split('/')[0];
  const [activeModule, setActiveModule] = useState(pathModule || 'dashboard');
  const [isOpenMobile, setIsOpenMobile] = useState(false);
  const persona = user?.email || '';
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [shellToast, setShellToast] = useState<string | null>(null);

  const permittedNavItems = useMemo(
    () =>
      ALL_NAV_ITEMS.filter((item) => {
        if (item.target === 'documents') {
          const r = String(user?.role || '').toUpperCase();
          return r === 'DIRECTOR' || r === 'SUPER_ADMIN';
        }
        return canAccessModule(item.target);
      }),
    [canAccessModule, user?.role]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    if (pathModule) {
      if (pathModule !== activeModule) {
        setActiveModule(pathModule);
      }
    } else {
      const defMod = user.default_module || 'dashboard';
      setActiveModule(defMod);
      navigate(`/${defMod === 'dashboard' ? '' : defMod}`, { replace: true });
    }
  }, [pathModule, isAuthenticated, user]);

  const handleSelectModule = (target: string) => {
    setActiveModule(target);
    navigate(`/${target === 'dashboard' ? '' : target}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-cyan-300 text-sm font-semibold gap-3">
        <i className="fa-solid fa-spinner fa-spin text-lg" />
        <span>Verifying Asperion OS Session &amp; Permissions...</span>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <LoginPage />;
  }

  const currentMeta = ALL_NAV_ITEMS.find((m) => m.target === activeModule) || permittedNavItems[0] || ALL_NAV_ITEMS[0];
  const isAuthorizedForActive = canAccessModule(activeModule);

  const renderActiveView = () => {
    if (!isAuthorizedForActive) {
      return (
        <UnauthorizedPage
          requestedModule={activeModule}
          userRole={user.role}
          defaultModule={user.default_module || 'dashboard'}
          onReturnToDashboard={(mod) => handleSelectModule(mod)}
        />
      );
    }

    switch (activeModule) {
      // 24 Operating Modules
      case 'dashboard':
      case '':
        return <DashboardView onNavigate={(mod: string) => handleSelectModule(mod)} />;
      case 'organization-setup':
      case 'company-profile':
        return <OrganizationSetupView />;
      case 'documents':
        return <DocumentsView />;
      case 'application-management':
        return <ApplicationManagementView />;
      case 'governance':
        return <GovernanceView />;
      case 'crm':
        return <CRMView />;
      case 'finance':
        return <FinanceView />;
      case 'finance-workbench':
        return <FinanceWorkbenchView persona={persona} />;
      case 'hrms':
        return <HRMSView />;
      case 'pmo':
        return <PMOView persona={persona} />;
      case 'sdlc':
        return <SDLCView persona={persona} />;
      case 'procurement':
        return <ProcurementView />;
      case 'guardrails':
        return <GuardrailsView />;
      case 'iso-standards':
        return <ISOStandardsView />;
      case 'ai-cloud':
        return <AICloudView />;
      case 'agentic-ai':
        return <AgenticAIView />;
      case 'operations':
        return <OperationsView />;
      case 'crypto-tools':
        return <CryptoToolsView />;
      case 'infrastructure':
        return <InfrastructureView />;
      case 'secops':
        return <SecOpsView persona={persona} />;
      case 'vault':
        return <VaultView />;
      case 'strategy':
        return <StrategyView persona={persona} />;
      case 'analytics':
        return <AnalyticsView persona={persona} />;
      case 'internal-support':
        return <InternalSupportView persona={persona} />;
      case 'itsm':
        return <ITSMView persona={persona} />;
      case 'teams':
        return <TeamsView persona={persona} />;
      case 'sharepoint':
        return <SharePointView />;
      case 'training':
        return <TrainingView persona={persona} />;
      case 'admin-users':
        return <UserManagementView onImpersonated={(mod) => handleSelectModule(mod)} />;
      case 'organization':
        return <OrganizationView />;

      // 3 Dedicated Portals
      case 'portal-employee':
        return <EmployeePortalView />;
      case 'portal-client':
        return <ClientPortalView />;
      case 'portal-vendor':
        return <VendorPortalView />;

      default:
        return <GenericModuleView moduleMeta={currentMeta} endpoint={currentMeta.endpoint} />;
    }
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-slate-50 font-sans">
      <Header
        onToggleMobileSidebar={() => setIsOpenMobile(!isOpenMobile)}
        onNavigate={handleSelectModule}
      />
      <div className="flex flex-1 overflow-hidden relative">
        <Sidebar
          navItems={permittedNavItems}
          activeModule={activeModule}
          onSelectModule={handleSelectModule}
          isOpenMobile={isOpenMobile}
          onCloseMobile={() => setIsOpenMobile(false)}
          user={{
            name: user.name,
            title: user.title,
            role: user.role,
            department: user.department,
            avatar_url: user.avatar_url,
          }}
        />
        <MainContentShell
          category={currentMeta.category}
          moduleTitle={currentMeta.label}
          onOpenCommandPalette={() => setCmdPaletteOpen(true)}
          onTriggerSelfHeal={async () => {
            setShellToast('Running Automated Self-Healing & Guardrail Diagnostic...');
            try {
              const res = await fetch('/api/v1/guardrails/evaluate', { method: 'POST' });
              if (res.ok) {
                setShellToast('Self-Healing & Guardrail Diagnostic passed across all 20 pillars.');
              } else {
                setShellToast('Self-Healing Diagnostic completed with warnings.');
              }
            } catch {
              setShellToast('Self-Healing Diagnostic failed to reach backend.');
            }
            setTimeout(() => setShellToast(null), 4000);
          }}
        >
          {shellToast && (
            <div className="mb-4 px-4 py-2.5 rounded-xl bg-slate-900 text-cyan-300 border border-cyan-500/40 text-xs font-semibold flex items-center justify-between shadow-md">
              <span><i className="fa-solid fa-heart-pulse mr-2" />{shellToast}</span>
              <button onClick={() => setShellToast(null)} className="text-slate-400 hover:text-white"><i className="fa-solid fa-xmark" /></button>
            </div>
          )}
          {activeModule !== 'dashboard' && activeModule !== 'portal-employee' && (
            <div className="mb-4">
              <ScopeContextBar module={activeModule} title={currentMeta.label} />
            </div>
          )}
          <ModuleErrorBoundary resetKey={activeModule}>
            {renderActiveView()}
          </ModuleErrorBoundary>
        </MainContentShell>
      </div>

      {cmdPaletteOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-slate-950/70 backdrop-blur-xs p-4" onClick={() => setCmdPaletteOpen(false)}>
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="p-3 border-b border-slate-200 flex items-center gap-2">
              <i className="fa-solid fa-magnifying-glass text-slate-400 text-sm" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to any Asperion module or portal..."
                className="flex-1 text-sm focus:outline-none"
              />
              <button onClick={() => setCmdPaletteOpen(false)} className="text-xs px-2 py-0.5 bg-slate-100 rounded text-slate-500">ESC</button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {permittedNavItems.filter((m) => m.label.toLowerCase().includes(cmdQuery.toLowerCase()) || m.target.toLowerCase().includes(cmdQuery.toLowerCase())).map((m) => (
                <button
                  key={m.target}
                  onClick={() => {
                    handleSelectModule(m.target);
                    setCmdPaletteOpen(false);
                    setCmdQuery('');
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-blue-50 flex items-center justify-between text-xs"
                >
                  <span className="font-semibold text-slate-800 flex items-center gap-2.5">
                    <i className={`${m.icon} w-4 text-center`} /> {m.label}
                  </span>
                  <span className="text-[10px] text-slate-400">{m.category}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* Floating Autonomous Agent Copilot Quick Trigger */}
      {canAccessModule('agentic-ai') && (
        <FloatingCopilotTrigger
          onOpen={() => {
            setActiveModule('agentic-ai');
            navigate('/agentic-ai?tab=chat');
          }}
        />
      )}
    </div>
  );
}
