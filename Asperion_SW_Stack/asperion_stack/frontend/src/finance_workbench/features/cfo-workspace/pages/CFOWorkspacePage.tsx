import React, { useState, useEffect } from 'react';
import { useAuth } from '../../auth/context/AuthContext';
import { financeService } from '../../../services/financeService';
import { CFO_MODELS_REGISTRY } from '../types/cfo.types';
import { ModelSidebar } from '../components/ModelSidebar';
import { ModelHeader } from '../components/ModelHeader';
import { ThreeStatementModel } from '../models/ThreeStatementModel';
import { TreasuryModel } from '../models/TreasuryModel';
import { WorkforceModel } from '../models/WorkforceModel';
import { CohortsModel } from '../models/CohortsModel';
import { FundraiseModel } from '../models/FundraiseModel';
import { CovenantsModel } from '../models/CovenantsModel';
import { AllocationModel } from '../models/AllocationModel';
import { BoardScorecardModel } from '../models/BoardScorecardModel';
import { 
  FileText, Download, Printer, Plus, Trash2, Copy, 
  CheckCircle2, AlertTriangle, RefreshCw, Layers, Database, Sparkles
} from 'lucide-react';
import { exportToCsv } from '../../../utils/formatters';

interface SavedScenario {
  id: string | number;
  name: string;
  modelId: string;
  timestamp: string;
  inputs: any;
  result: any;
  persistedDb?: boolean;
}

export const CFOWorkspacePage: React.FC = () => {
  const { state, currentRole, refetchState } = useAuth();
  const [activeModelId, setActiveModelId] = useState<string>('cfo-three-statement');
  const [viewMode, setViewMode] = useState<'form' | 'json'>('form');
  const [inputData, setInputData] = useState<any>({});
  const [rawJson, setRawJson] = useState<string>('{}');
  const [result, setResult] = useState<any>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Saved scenarios state - local + DB sync
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>(() => {
    try {
      const stored = localStorage.getItem('asperion_cfo_scenarios');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [scenarioName, setScenarioName] = useState<string>('');

  const activeMeta = CFO_MODELS_REGISTRY.find(m => m.id === activeModelId) || CFO_MODELS_REGISTRY[0];

  const handleLoadExample = () => {
    if (state?.cfo_examples && state.cfo_examples[activeModelId]) {
      const ex = state.cfo_examples[activeModelId];
      setInputData(ex);
      setRawJson(JSON.stringify(ex, null, 2));
      setErrorMsg(null);
    }
  };

  useEffect(() => {
    setResult(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    handleLoadExample();
  }, [activeModelId, state]);

  // Load database saved scenarios from state.records
  useEffect(() => {
    if (state?.records && Array.isArray(state.records)) {
      const scenarioRecords = state.records.filter((r: any) => r.module === 'financial_scenario');
      const dbScenarios: SavedScenario[] = scenarioRecords.map((r: any) => ({
        id: r.id,
        name: r.payload?.name || r.payload?.title || `Scenario #${r.id}`,
        modelId: r.payload?.model_id || 'cfo-three-statement',
        timestamp: r.payload?.created_at || new Date().toISOString(),
        inputs: r.payload?.inputs || {},
        result: r.payload?.result || null,
        persistedDb: true,
      }));
      setSavedScenarios(prev => {
        const localOnly = prev.filter(p => !p.persistedDb);
        return [...dbScenarios, ...localOnly];
      });
    }
  }, [state?.records]);

  const handleExecute = async () => {
    try {
      setIsExecuting(true);
      setErrorMsg(null);
      let payload = inputData;
      if (viewMode === 'json') {
        payload = JSON.parse(rawJson);
        setInputData(payload);
      }
      const res = await financeService.calculateEngine(activeModelId, payload);
      setResult(res);
      setSuccessMsg('Calculation completed successfully with verified backend engine.');
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message || 'Calculation failed';
      setErrorMsg(msg);
    } finally {
      setIsExecuting(false);
    }
  };

  const handleSaveScenario = async () => {
    if (!result) {
      setErrorMsg('Please run the calculation model before saving scenario.');
      return;
    }
    const name = scenarioName.trim() || `${activeMeta.name} - ${new Date().toLocaleTimeString()}`;
    const payload = {
      title: name,
      name,
      owner: currentRole,
      model_id: activeModelId,
      created_by: currentRole,
      created_at: new Date().toISOString(),
      inputs: inputData,
      result: result,
      notes: `Saved from CFO Workspace (${activeMeta.name})`
    };

    try {
      // Persist directly into SQLite records table
      const dbRes = await financeService.createRecord('financial_scenario', payload);
      const newScen: SavedScenario = {
        id: dbRes.id || 'scen-' + Date.now(),
        name,
        modelId: activeModelId,
        timestamp: new Date().toISOString(),
        inputs: inputData,
        result: result,
        persistedDb: true
      };
      const updated = [newScen, ...savedScenarios.filter(s => s.id !== newScen.id)];
      setSavedScenarios(updated);
      localStorage.setItem('asperion_cfo_scenarios', JSON.stringify(updated.filter(s => !s.persistedDb)));
      setScenarioName('');
      setSuccessMsg(`Scenario "${name}" securely saved and persisted to database.`);
      if (refetchState) refetchState();
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (e: any) {
      // Fallback local persistence if offline
      const newScen: SavedScenario = {
        id: 'scen-' + Date.now(),
        name,
        modelId: activeModelId,
        timestamp: new Date().toISOString(),
        inputs: inputData,
        result: result,
        persistedDb: false
      };
      const updated = [newScen, ...savedScenarios];
      setSavedScenarios(updated);
      localStorage.setItem('asperion_cfo_scenarios', JSON.stringify(updated));
      setScenarioName('');
      setSuccessMsg(`Scenario "${name}" saved to local repository.`);
      setTimeout(() => setSuccessMsg(null), 4000);
    }
  };

  const handleDuplicateScenario = async (scen: SavedScenario) => {
    const dupName = `${scen.name} (Copy)`;
    const payload = {
      title: dupName,
      name: dupName,
      owner: currentRole,
      model_id: scen.modelId,
      created_by: currentRole,
      created_at: new Date().toISOString(),
      inputs: scen.inputs,
      result: scen.result,
      notes: `Duplicated scenario from #${scen.id}`
    };
    try {
      const dbRes = await financeService.createRecord('financial_scenario', payload);
      const dup: SavedScenario = {
        ...scen,
        id: dbRes.id || 'scen-' + Date.now(),
        name: dupName,
        timestamp: new Date().toISOString(),
        persistedDb: true
      };
      setSavedScenarios([dup, ...savedScenarios]);
      if (refetchState) refetchState();
    } catch {
      const dup: SavedScenario = {
        ...scen,
        id: 'scen-' + Date.now(),
        name: dupName,
        timestamp: new Date().toISOString(),
        persistedDb: false
      };
      const updated = [dup, ...savedScenarios];
      setSavedScenarios(updated);
      localStorage.setItem('asperion_cfo_scenarios', JSON.stringify(updated));
    }
  };

  const handleDeleteScenario = async (id: string | number) => {
    if (typeof id === 'number' || (typeof id === 'string' && !id.startsWith('scen-'))) {
      try {
        await financeService.deleteRecord(Number(id));
        if (refetchState) refetchState();
      } catch (err: any) {
        console.error('Failed to delete DB scenario', err);
      }
    }
    const updated = savedScenarios.filter(s => s.id !== id);
    setSavedScenarios(updated);
    localStorage.setItem('asperion_cfo_scenarios', JSON.stringify(updated.filter(s => !s.persistedDb)));
  };

  const handleExportCsv = () => {
    if (!result) return;
    const exportRows: any[] = [];
    if (Array.isArray(result.rows)) {
      result.rows.forEach((r: any, idx: number) => {
        exportRows.push({ Index: idx + 1, ...r });
      });
    } else if (Array.isArray(result.cohorts)) {
      result.cohorts.forEach((c: any, idx: number) => {
        exportRows.push({ Index: idx + 1, ...c });
      });
    } else {
      exportRows.push({ Model: activeMeta.name, ...result });
    }
    exportToCsv(`${activeModelId}_results.csv`, exportRows);
  };

  const renderModelForm = () => {
    switch (activeModelId) {
      case 'cfo-three-statement':
        return <ThreeStatementModel inputData={inputData} onChange={setInputData} result={result} />;
      case 'cfo-treasury':
        return <TreasuryModel inputData={inputData} onChange={setInputData} result={result} />;
      case 'cfo-workforce':
        return <WorkforceModel inputData={inputData} onChange={setInputData} result={result} />;
      case 'cfo-cohorts':
        return <CohortsModel inputData={inputData} onChange={setInputData} result={result} />;
      case 'cfo-fundraise':
        return <FundraiseModel inputData={inputData} onChange={setInputData} result={result} />;
      case 'cfo-covenants':
        return <CovenantsModel inputData={inputData} onChange={setInputData} result={result} />;
      case 'cfo-allocation':
        return <AllocationModel inputData={inputData} onChange={setInputData} result={result} />;
      case 'cfo-board':
        return <BoardScorecardModel inputData={inputData} onChange={setInputData} result={result} />;
      default:
        return null;
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
              <Layers className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black tracking-tight text-[#0F172A]">
              CFO Workspace &amp; Decision Models
            </h1>
          </div>
          <p className="text-sm text-[#475569] mt-1">
            Institutional corporate finance models, 3-statement forecasts, 13-week cash runway, and covenant monitoring.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] text-[#0F172A] hover:bg-[#F8FAFC] flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Report
          </button>
          <button
            onClick={handleExportCsv}
            disabled={!result}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#1D4ED8] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D] text-xs flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] text-[#DC2626] text-xs flex items-center gap-2 font-medium">
          <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <ModelSidebar
            activeModelId={activeModelId}
            onSelectModel={(id) => {
              setActiveModelId(id);
              setResult(null);
            }}
          />

          {/* Saved Scenarios Card */}
          <div className="p-4 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-[#1D4ED8]" />
                Scenarios ({savedScenarios.length})
              </h4>
              <span className="text-[10px] text-[#15803D] bg-[#DCFCE7] px-1.5 py-0.5 rounded font-mono font-bold">
                SQLite Synced
              </span>
            </div>
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                placeholder="Scenario label..."
                value={scenarioName}
                onChange={e => setScenarioName(e.target.value)}
                className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] focus:outline-[#1D4ED8]"
              />
              <button
                onClick={handleSaveScenario}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white shrink-0 cursor-pointer shadow-xs"
              >
                Save
              </button>
            </div>
            {savedScenarios.length === 0 ? (
              <p className="text-[11px] text-[#64748B] italic">No scenarios saved yet.</p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {savedScenarios.map(s => (
                  <div key={s.id} className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs hover:border-[#CBD5E1] transition-all">
                    <div className="overflow-hidden mr-2">
                      <div className="font-semibold text-[#0F172A] truncate">{s.name}</div>
                      <div className="text-[10px] text-[#64748B] flex items-center gap-1">
                        <span>{new Date(s.timestamp).toLocaleDateString()}</span>
                        {s.persistedDb && (
                          <span className="text-[9px] text-[#1D4ED8] font-mono font-bold">#DB</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => {
                          setInputData(s.inputs);
                          setResult(s.result);
                          setActiveModelId(s.modelId);
                        }}
                        title="Load"
                        className="p-1 rounded text-[#1D4ED8] hover:bg-[#DBEAFE] cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDuplicateScenario(s)}
                        title="Duplicate"
                        className="p-1 rounded text-[#475569] hover:bg-[#E2E8F0] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteScenario(s.id)}
                        title="Delete"
                        className="p-1 rounded text-[#DC2626] hover:bg-[#FEE2E2] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-3 space-y-4">
          <ModelHeader
            activeModel={activeMeta}
            viewMode={viewMode}
            onToggleViewMode={setViewMode}
            onExecute={handleExecute}
            onLoadExample={handleLoadExample}
            onReset={handleLoadExample}
            isExecuting={isExecuting}
          />

          <div className="p-5 rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs">
            {viewMode === 'form' ? (
              renderModelForm()
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#475569]">JSON Model Input Definition</label>
                  <span className="text-[11px] text-[#1D4ED8] font-mono">Dynamic Parametric Engine</span>
                </div>
                <textarea
                  rows={14}
                  value={rawJson}
                  onChange={e => setRawJson(e.target.value)}
                  className="w-full font-mono text-xs p-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A] focus:outline-[#1D4ED8]"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
