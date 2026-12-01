import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import Header from './components/Header.tsx';
import Sidebar from './components/Sidebar.tsx';
import MainContentShell from './components/MainContentShell.tsx';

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

class ViewErrorBoundary extends React.Component<
  { moduleKey: string; children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { moduleKey: string; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected render error' };
  }

  componentDidUpdate(prevProps: { moduleKey: string }) {
    if (prevProps.moduleKey !== this.props.moduleKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-rose-900 space-y-3">
          <div className="font-bold text-sm flex items-center gap-2">
            <i className="fa-solid fa-triangle-exclamation text-rose-600" />
            Module Render Error
          </div>
          <div className="text-xs font-mono bg-white/80 p-3 rounded border border-rose-200">
            {this.state.message}
          </div>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold"
          >
            Retry Module
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();

  const pathModule = location.pathname.replace(/^\//, '').split('/')[0];
  const [activeModule, setActiveModule] = useState(pathModule || 'dashboard');
  const [isOpenMobile, setIsOpenMobile] = useState(false);
  const [persona, setPersona] = useState<string>(() => {
    try {
      return localStorage.getItem('asperion_active_persona') || 'director@asperion.in';
    } catch {
      return 'director@asperion.in';
    }
  });

  const handleSwitchPersona = (nextPersona: string) => {
    setPersona(nextPersona);
    try {
      localStorage.setItem('asperion_active_persona', nextPersona);
    } catch {
      // Ignore storage errors
    }
  };

  const PERSONA_META: Record<string, { name: string; role: string }> = {
    'director@asperion.in': { name: 'Director Varadi Vijay', role: 'Sole Member • OPC' },
    'finance@asperion.in': { name: 'Finance Head', role: 'Treasury & Approver' },
    'hr@asperion.in': { name: 'People Operations Lead', role: 'HR & CTC Admin' },
    'delivery@asperion.in': { name: 'PMO Delivery Lead', role: 'Delivery & Analyst' },
    'soc@asperion.in': { name: 'CISO / SOC Lead', role: 'Security & CERT-In' },
    'employee@asperion.in': { name: 'Arjun Sharma', role: 'Employee (ESS)' },
    'client@zenith.com': { name: 'Vikram Seth (Zenith)', role: 'Client SLA Portal' },
    'vendor@nexuscables.in': { name: 'Nexus Cables', role: 'Vendor Portal' },
  };
  const [cmdPaletteOpen, setCmdPaletteOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [shellToast, setShellToast] = useState<string | null>(null);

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
    if (pathModule && pathModule !== activeModule) {
      setActiveModule(pathModule);
    }
  }, [pathModule]);

  const handleSelectModule = (target: string) => {
    setActiveModule(target);
    navigate(`/${target === 'dashboard' ? '' : target}`);
  };

  const currentMeta = ALL_NAV_ITEMS.find((m) => m.target === activeModule) || ALL_NAV_ITEMS[0];

  const renderActiveView = () => {
    switch (activeModule) {
      // 24 Operating Modules
      case 'dashboard':
      case '':
        return <DashboardView onNavigate={(mod: string) => handleSelectModule(mod)} />;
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
        persona={persona}
        onSwitchPersona={handleSwitchPersona}
        onNavigate={handleSelectModule}
      />
      <div className="flex flex-1 overflow-hidden relative">
        <Sidebar
          navItems={ALL_NAV_ITEMS}
          activeModule={activeModule}
          onSelectModule={handleSelectModule}
          isOpenMobile={isOpenMobile}
          onCloseMobile={() => setIsOpenMobile(false)}
          user={PERSONA_META[persona] || { name: persona, role: 'Enterprise User' }}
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
          <ViewErrorBoundary moduleKey={activeModule}>
            {renderActiveView()}
          </ViewErrorBoundary>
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
              {ALL_NAV_ITEMS.filter((m) => m.label.toLowerCase().includes(cmdQuery.toLowerCase()) || m.target.toLowerCase().includes(cmdQuery.toLowerCase())).map((m) => (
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
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={() => {
            setActiveModule('agentic-ai');
            navigate('/agentic-ai?tab=chat');
          }}
          className="group flex items-center gap-2.5 px-4 py-3 bg-gradient-to-r from-purple-700 via-indigo-700 to-purple-800 hover:from-purple-600 hover:to-indigo-600 text-white font-bold rounded-full shadow-2xl transition-all transform hover:scale-105 border-2 border-purple-300/40"
        >
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <i className="fa-solid fa-robot text-base text-purple-200" />
          <span className="text-xs tracking-wide">Asperion Swarm Copilot</span>
          <span className="px-1.5 py-0.5 rounded text-[9px] bg-purple-950/60 font-mono text-purple-200 border border-purple-400/30">
            AI
          </span>
        </button>
      </div>
    </div>
  );
}
