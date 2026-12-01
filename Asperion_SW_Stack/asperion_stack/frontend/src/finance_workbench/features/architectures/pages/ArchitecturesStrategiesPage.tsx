import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../auth/context/AuthContext';
import { financeService } from '../../../services/financeService';
import { formatCurrency, exportToCsv } from '../../../utils/formatters';
import {
  Building,
  Target,
  Sliders,
  TrendingUp,
  ShieldCheck,
  AlertTriangle,
  RotateCw,
  Plus,
  Edit2,
  Trash2,
  Archive,
  Download,
  CheckCircle,
  Calendar,
  Layers,
  ArrowRight,
  Sparkles,
  Server,
  X,
  Compass,
  PieChart as PieChartIcon
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';

export const ArchitecturesStrategiesPage: React.FC = () => {
  const { currentRole, state, refetchState } = useAuth();

  const [activeTab, setActiveTab] = useState<'architecture' | 'strategies' | 'scenarios' | 'governance'>('architecture');
  const [archData, setArchData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Strategy Modal state
  const [showStrategyModal, setShowStrategyModal] = useState<boolean>(false);
  const [editingRecord, setEditingRecord] = useState<any | null>(null);
  const [stratTitle, setStratTitle] = useState<string>('');
  const [stratOwner, setStratOwner] = useState<string>('Founder & CEO');
  const [stratHorizon, setStratHorizon] = useState<string>('Horizon 1 (0-6 Months)');
  const [stratArr, setStratArr] = useState<number>(15000000);
  const [stratMargin, setStratMargin] = useState<number>(82.5);
  const [stratKpis, setStratKpis] = useState<string>('KR1: 1,000 Active Students; KR2: Unit Cost < ₹0.09');
  const [stratStatus, setStratStatus] = useState<string>('Active Execution (85% On-Track)');

  // Scenario Simulator interactive sliders
  const [scenarioMode, setScenarioMode] = useState<'base' | 'downside' | 'upside'>('base');
  const [revenueMultiplier, setRevenueMultiplier] = useState<number>(1.0);
  const [expenseMultiplier, setExpenseMultiplier] = useState<number>(1.0);
  const [headcountCount, setHeadcountCount] = useState<number>(8);
  const [capexPlan, setCapexPlan] = useState<number>(500000);

  const canManage = ['admin', 'approver', 'cfo', 'founder'].includes(currentRole || '');

  const showToast = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchArchitectures = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await financeService.getArchitecturesAndStrategies();
      setArchData(data);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to fetch architecture framework');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchArchitectures();
  }, []);

  const handleRefresh = async () => {
    await fetchArchitectures();
    await refetchState();
  };

  // Extract from state and backend
  const allRecords = useMemo(() => state?.records || [], [state]);
  const strategyRecords = useMemo(() => {
    return allRecords.filter((r: any) => r.module === 'strategic_objective');
  }, [allRecords]);

  const architectureSpecs = useMemo(() => {
    return allRecords.filter((r: any) => r.module === 'architecture_spec');
  }, [allRecords]);

  const implementationMechanisms = useMemo(() => {
    return allRecords.filter((r: any) => r.module === 'implementation_mechanism');
  }, [allRecords]);

  // Handle Strategy Save (Create/Update in SQLite)
  const handleSaveStrategy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stratTitle.trim()) return;

    try {
      const payload = {
        title: stratTitle.trim(),
        owner: stratOwner.trim(),
        horizon: stratHorizon,
        target_arr: Number(stratArr),
        gross_margin_target: Number(stratMargin),
        key_results: stratKpis.trim(),
        status_detail: stratStatus.trim(),
      };

      if (editingRecord) {
        await financeService.updateRecord(editingRecord.id, payload);
        showToast('success', 'Strategic initiative updated successfully');
      } else {
        await financeService.createRecord('strategic_objective', payload);
        showToast('success', 'New strategic planning objective registered');
      }

      setShowStrategyModal(false);
      setEditingRecord(null);
      setStratTitle('');
      await handleRefresh();
    } catch (err: any) {
      showToast('error', err.response?.data?.error || err.message || 'Operation failed');
    }
  };

  // Scenario Simulation Calculations
  const simulatedCash = useMemo(() => {
    const baseRevenue = 12000000;
    const baseExpenses = 9000000;
    const currentTreasury = 3245000;

    let rMult = revenueMultiplier;
    let eMult = expenseMultiplier;
    if (scenarioMode === 'downside') {
      rMult *= 0.75;
      eMult *= 1.15;
    } else if (scenarioMode === 'upside') {
      rMult *= 1.35;
      eMult *= 0.95;
    }

    const simRev = baseRevenue * rMult;
    const simOpex = (baseExpenses * eMult) + (headcountCount * 120000 * 12) + capexPlan;
    const simNetProfit = simRev - simOpex;
    const monthlyBurn = simOpex > simRev ? (simOpex - simRev) / 12 : 0;
    const runwayMonths = monthlyBurn > 0 ? currentTreasury / monthlyBurn : 999;

    return {
      simRev,
      simOpex,
      simNetProfit,
      runwayMonths,
      monthlyBurn,
    };
  }, [scenarioMode, revenueMultiplier, expenseMultiplier, headcountCount, capexPlan]);

  // Scenario Comparison Chart Data
  const scenarioChartData = useMemo(() => {
    return [
      { name: 'Downside Case (-25% Rev)', revenue: 9000000, expenses: 10350000, netProfit: -1350000 },
      { name: 'Base Model (Budget Target)', revenue: 12000000, expenses: 9000000, netProfit: 3000000 },
      { name: 'Upside Case (+35% Scale)', revenue: 16200000, expenses: 8550000, netProfit: 7650000 },
      { name: 'Your Live Simulation', revenue: Math.round(simulatedCash.simRev), expenses: Math.round(simulatedCash.simOpex), netProfit: Math.round(simulatedCash.simNetProfit) },
    ];
  }, [simulatedCash]);

  // Export CSV
  const handleExportCsv = () => {
    const rows = strategyRecords.map((r: any) => {
      const p = r.payload || {};
      return {
        ID: r.id,
        Title: p.title,
        Owner: p.owner,
        Horizon: p.horizon,
        Target_ARR: p.target_arr,
        Target_Margin: `${p.gross_margin_target}%`,
        Key_Results: p.key_results,
        Status: p.status_detail,
      };
    });
    exportToCsv('Strategic_Architecture_Plan.csv', rows);
  };

  return (
    <div className="w-full space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs font-bold border transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-950/90 text-emerald-200 border-emerald-500/50'
              : 'bg-rose-950/90 text-rose-200 border-rose-500/50'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-400" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#0b1c36] to-[#0c2445] border border-[#E2E8F0] shadow-2xl text-white">
        <div>
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-blue-400" />
              <span>Module 4 • Corporate Blueprint</span>
            </span>
            <span className="text-[10px] font-mono text-slate-300 bg-slate-900/80 px-2 py-0.5 rounded border border-[#E2E8F0]">
              5 Architecture Layers • Multi-Horizon
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-black tracking-tight text-white m-0">
            Architectures, Strategies &amp; Scenario Planning
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Enterprise structure blueprints, OKRs, capital allocation strategy, stress testing &amp; policy enforcement gates.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleRefresh}
            disabled={loading}
            className="h-10 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-[#E2E8F0] text-white text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-400' : 'text-slate-300'}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={handleExportCsv}
            className="h-10 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-[#E2E8F0] text-slate-200 text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-blue-400" />
            <span>Export CSV</span>
          </button>

          {canManage && (
            <button
              onClick={() => {
                setEditingRecord(null);
                setStratTitle('');
                setStratOwner('Founder & CEO');
                setShowStrategyModal(true);
              }}
              className="h-10 px-4 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-400 hover:to-cyan-400 text-slate-950 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-teal-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Strategy</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block mb-1">Architecture Readiness</span>
          <div className="text-3xl font-extrabold text-[#15803D] font-mono">96.8%</div>
          <span className="text-[11px] text-[#15803D] font-semibold mt-1 block">5 Enterprise Layers Certified</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block mb-1">Strategic ARR Target</span>
          <div className="text-3xl font-extrabold text-[#1D4ED8] font-mono">₹ 3.50 Cr</div>
          <span className="text-[11px] text-[#1D4ED8] font-semibold mt-1 block">Horizon 2 Scale Target</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block mb-1">Policy Gates Armed</span>
          <div className="text-3xl font-extrabold text-[#2563EB] font-mono">{implementationMechanisms.length} Gates</div>
          <span className="text-[11px] text-[#64748B] mt-1 block">Automated Circuit Breakers</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block mb-1">Target Gross Margin</span>
          <div className="text-3xl font-extrabold text-[#7E22CE] font-mono">82.5%</div>
          <span className="text-[11px] text-[#64748B] mt-1 block">SaaS Unit Economic Gate</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2 overflow-x-auto scrollbar-thin">
        <button
          onClick={() => setActiveTab('architecture')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
            activeTab === 'architecture'
              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
              : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:bg-[#E2E8F0] hover:text-[#0F172A]'
          }`}
        >
          Corporate &amp; Enterprise Architecture
        </button>
        <button
          onClick={() => setActiveTab('strategies')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
            activeTab === 'strategies'
              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
              : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:bg-[#E2E8F0] hover:text-[#0F172A]'
          }`}
        >
          Strategic Objectives &amp; Roadmaps (OKRs)
        </button>
        <button
          onClick={() => setActiveTab('scenarios')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
            activeTab === 'scenarios'
              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
              : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:bg-[#E2E8F0] hover:text-[#0F172A]'
          }`}
        >
          Scenario Stress-Testing Engine
        </button>
        <button
          onClick={() => setActiveTab('governance')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
            activeTab === 'governance'
              ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
              : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:bg-[#E2E8F0] hover:text-[#0F172A]'
          }`}
        >
          Policy Gates &amp; Enforcement Mechanisms
        </button>
      </div>

      {/* TAB 1: 5-Layer Corporate Architecture */}
      {activeTab === 'architecture' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] tracking-wide flex items-center gap-2">
                  <Building className="w-4 h-4 text-[#1D4ED8]" />
                  <span>5-Layer Enterprise Blueprint &amp; Responsibility Centers</span>
                </h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  Institutional hierarchy aligning legal entity, application delivery, AI compute cluster, data stream &amp; ICFR security.
                </p>
              </div>
              <span className="text-[11px] font-mono font-semibold text-[#15803D] bg-[#DCFCE7] px-2.5 py-1 rounded border border-[#86EFAC]">
                100% Invariant Compliant
              </span>
            </div>

            <div className="space-y-3">
              {[
                {
                  id: 'L1',
                  name: '1. Business & Financial Domain Layer',
                  components: 'Double-Entry Core Ledger, Chart of Accounts (Ind AS), Segment Allocator, Tax Engine (GST/TDS), Subscription Billing',
                  stack: 'Python Standard Library, SQLite WAL, Atomic Invariant Verifiers',
                  gate: 'Maker-Checker Segregation of Duties (>₹25k dual signoff)',
                  score: 98,
                },
                {
                  id: 'L2',
                  name: '2. Application & Product Architecture Layer',
                  components: 'YuktiPrep LMS, Adaptive Assessment Engine, Doubt-Resolution Copilot, Campus Enterprise Portal, SSO (SAML/OAuth2)',
                  stack: 'React 19 SPA, Tailwind CSS, REST API Gateway, WebSocket Event Stream',
                  gate: 'Approved Pricing Tier Matrix Enforcement at Checkout',
                  score: 94,
                },
                {
                  id: 'L3',
                  name: '3. AI Inference & GPU Infrastructure Layer',
                  components: 'Self-Hosted vLLM GPU Nodes (4x A100), KV Cache Optimization, Semantic Prompt Caching, OpenAI Fallback Gateway',
                  stack: 'vLLM, CoreWeave / RunPod Cluster, OpenAI API Platform Tier 4, Redis Semantic Cache',
                  gate: 'Unit Delivery Cost Cap (<25% of ARPU) & Automated Failover',
                  score: 96,
                },
                {
                  id: 'L4',
                  name: '4. Data, Storage & Event Stream Architecture',
                  components: 'SQLite WAL Mode, HMAC-SHA256 Hash-Chained Audit Ledger, Automated Daily S3 Backup, Tally/GSTN Export Bridges',
                  stack: 'SQLite WAL, HMAC SHA-256 Engine, JSON / XML Serializers, Encrypted S3 Bucket',
                  gate: 'Cryptographic Root Hash Integrity Verification',
                  score: 97,
                },
                {
                  id: 'L5',
                  name: '5. Zero-Trust Security & ICFR Governance',
                  components: 'Defense-in-depth, Token Vault with Constant-Time Digest Check, Rate Limiter (120 write/300 read), CSP & Replay Defense',
                  stack: 'HMAC-SHA256, Secure HTTP Headers (CSP/HSTS/X-Frame), IP Rate Limiting',
                  gate: 'Companies Act Sec 134(5)(e) ICFR Compliance Certification',
                  score: 99,
                },
              ].map(layer => (
                <div key={layer.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A] flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#1D4ED8]" />
                      <span>{layer.name}</span>
                    </span>
                    <span className="text-[11px] font-mono font-bold text-[#15803D] bg-[#DCFCE7] px-2 py-0.5 rounded border border-[#86EFAC]">{layer.score}% Certified</span>
                  </div>
                  <div className="text-xs text-[#334155]">
                    <strong className="text-[#0F172A]">Core Subsystems:</strong> {layer.components}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div className="text-[#475569]">
                      <strong className="text-[#0F172A]">Stack:</strong> <span className="font-mono text-[#334155]">{layer.stack}</span>
                    </div>
                    <div className="text-[#475569]">
                      <strong className="text-[#0F172A]">Policy Gate:</strong> <span className="text-[#1D4ED8] font-medium">{layer.gate}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Strategic Objectives (OKRs) */}
      {activeTab === 'strategies' && (
        <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] tracking-wide flex items-center gap-2">
                <Target className="w-4 h-4 text-[#1D4ED8]" />
                <span>Multi-Horizon Strategic Roadmaps &amp; Execution Targets</span>
              </h3>
              <p className="text-xs text-[#475569] mt-0.5">
                Strategic objectives tracked in SQLite with assigned owners, ARR benchmarks and progress milestones.
              </p>
            </div>
            {canManage && (
              <button
                onClick={() => {
                  setEditingRecord(null);
                  setStratTitle('');
                  setShowStrategyModal(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Objective</span>
              </button>
            )}
          </div>

          <div className="space-y-4">
            {strategyRecords.map((r: any) => {
              const p = r.payload || {};
              return (
                <div key={r.id} className="p-5 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E2E8F0] pb-2.5">
                    <div>
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1E40AF] border border-[#99F6E4]">
                        {p.horizon || 'Current Horizon'}
                      </span>
                      <h4 className="text-base font-bold text-[#0F172A] mt-1.5">{p.title}</h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                        {p.status_detail || 'Active'}
                      </span>
                      {canManage && (
                        <button
                          onClick={() => {
                            setEditingRecord(r);
                            setStratTitle(p.title);
                            setStratOwner(p.owner);
                            setStratHorizon(p.horizon);
                            setStratArr(p.target_arr);
                            setStratMargin(p.gross_margin_target);
                            setStratKpis(p.key_results);
                            setStratStatus(p.status_detail);
                            setShowStrategyModal(true);
                          }}
                          className="p-1.5 rounded-lg bg-white hover:bg-[#E2E8F0] text-[#334155] border border-[#CBD5E1] cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-[10px] uppercase text-[#64748B] block font-semibold">Responsible Owner</span>
                      <span className="font-bold text-[#0F172A]">{p.owner}</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-[#64748B] block font-semibold">Target ARR</span>
                      <span className="font-mono font-bold text-[#1D4ED8]">{formatCurrency(p.target_arr || 0)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-[#64748B] block font-semibold">Gross Margin Target</span>
                      <span className="font-mono font-bold text-[#15803D]">{p.gross_margin_target || 82.5}%</span>
                    </div>
                  </div>

                  <div className="pt-2 text-xs bg-white p-3 rounded-xl border border-[#E2E8F0]">
                    <strong className="text-[#475569] block mb-1">Key Measurable Results (KRs):</strong>
                    <span className="text-[#334155]">{p.key_results}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Scenario Stress-Testing Engine */}
      {activeTab === 'scenarios' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div>
                <h3 className="text-sm font-bold text-[#0F172A] tracking-wide flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#1D4ED8]" />
                  <span>Macroeconomic Stress Testing &amp; Sensitivity Simulator</span>
                </h3>
                <p className="text-xs text-[#475569] mt-0.5">
                  Evaluate operational resilience against churn surges, revenue shocks, cloud expense spikes and hiring speed.
                </p>
              </div>

              {/* Mode Buttons */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    setScenarioMode('downside');
                    setRevenueMultiplier(0.75);
                    setExpenseMultiplier(1.15);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                    scenarioMode === 'downside'
                      ? 'bg-[#DC2626] text-slate-950 border-[#DC2626] shadow-xs'
                      : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:bg-[#E2E8F0]'
                  }`}
                >
                  Downside Case (-25%)
                </button>
                <button
                  onClick={() => {
                    setScenarioMode('base');
                    setRevenueMultiplier(1.0);
                    setExpenseMultiplier(1.0);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                    scenarioMode === 'base'
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
                      : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:bg-[#E2E8F0]'
                  }`}
                >
                  Base Model
                </button>
                <button
                  onClick={() => {
                    setScenarioMode('upside');
                    setRevenueMultiplier(1.35);
                    setExpenseMultiplier(0.95);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                    scenarioMode === 'upside'
                      ? 'bg-[#15803D] text-slate-950 border-[#15803D] shadow-xs'
                      : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:bg-[#E2E8F0]'
                  }`}
                >
                  Upside Case (+35%)
                </button>
              </div>
            </div>

            {/* Interactive Sliders */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#475569] font-semibold">Revenue Factor</span>
                  <span className="font-mono font-bold text-[#1D4ED8]">{Math.round(revenueMultiplier * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="1.5"
                  step="0.05"
                  value={revenueMultiplier}
                  onChange={e => {
                    setRevenueMultiplier(Number(e.target.value));
                    setScenarioMode('base');
                  }}
                  className="w-full accent-teal-600"
                />
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#475569] font-semibold">Expense Inflation</span>
                  <span className="font-mono font-bold text-[#DC2626]">{Math.round(expenseMultiplier * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.7"
                  max="1.5"
                  step="0.05"
                  value={expenseMultiplier}
                  onChange={e => {
                    setExpenseMultiplier(Number(e.target.value));
                    setScenarioMode('base');
                  }}
                  className="w-full accent-rose-600"
                />
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#475569] font-semibold">Engineering Headcount</span>
                  <span className="font-mono font-bold text-[#0F172A]">{headcountCount} Staff</span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="20"
                  step="1"
                  value={headcountCount}
                  onChange={e => setHeadcountCount(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </div>

              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#475569] font-semibold">Annual CapEx Budget</span>
                  <span className="font-mono font-bold text-[#15803D]">{formatCurrency(capexPlan)}</span>
                </div>
                <input
                  type="range"
                  min="100000"
                  max="2000000"
                  step="50000"
                  value={capexPlan}
                  onChange={e => setCapexPlan(Number(e.target.value))}
                  className="w-full accent-emerald-600"
                />
              </div>
            </div>

            {/* Simulation Results Gauge */}
            <div className="p-5 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
              <div>
                <span className="text-[11px] font-bold uppercase text-[#475569] block">Simulated Annual ARR</span>
                <div className="text-2xl font-black text-[#1D4ED8] font-mono mt-1">{formatCurrency(simulatedCash.simRev)}</div>
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase text-[#475569] block">Projected Net Surplus / (Deficit)</span>
                <div className={`text-2xl font-black font-mono mt-1 ${simulatedCash.simNetProfit >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'}`}>
                  {formatCurrency(simulatedCash.simNetProfit)}
                </div>
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase text-[#475569] block">Runway Cushion Under Shock</span>
                <div className="text-2xl font-black text-[#2563EB] font-mono mt-1">
                  {simulatedCash.runwayMonths > 60 ? 'Infinite / Cash Positive' : `${simulatedCash.runwayMonths.toFixed(1)} Months`}
                </div>
              </div>
            </div>

            {/* Comparison Bar Chart */}
            <div className="h-64 w-full pt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scenarioChartData} margin={{ top: 10, right: 10, left: 10, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748B" tick={{ fontSize: 10 }} interval={0} />
                  <YAxis stroke="#64748B" tick={{ fontSize: 10 }} tickFormatter={v => `₹${v / 100000}L`} />
                  <Tooltip
                    formatter={(val: any) => formatCurrency(Number(val))}
                    contentStyle={{ backgroundColor: '#0F172A', borderColor: '#243B53', borderRadius: '8px', color: '#FFFFFF' }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="revenue" name="Revenue" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#DC2626" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="netProfit" name="Net Margin" fill="#15803D" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Policy Gates & Enforcement Mechanisms */}
      {activeTab === 'governance' && (
        <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] tracking-wide flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#15803D]" />
                <span>Automated ICFR Governance &amp; Treasury Circuit Breakers</span>
              </h3>
              <p className="text-xs text-[#475569] mt-0.5">
                Automated programmatic rules enforced at backend to prevent unauthorized cash drainage or margin decay.
              </p>
            </div>
            <span className="text-[11px] font-mono font-semibold text-[#15803D] bg-[#DCFCE7] px-2.5 py-1 rounded border border-[#86EFAC]">
              Active Guardrails
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {implementationMechanisms.map((r: any) => {
              const p = r.payload || {};
              return (
                <div key={r.id} className="p-5 rounded-2xl bg-[#F8FAFC] border border-[#CBD5E1] space-y-2.5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                        {p.safety_tier || 'ICFR Level 1'}
                      </span>
                      <span className="text-[10px] text-[#1D4ED8] font-mono font-semibold">{p.active_status || 'Armed'}</span>
                    </div>
                    <h4 className="text-sm font-bold text-[#0F172A] mt-2 leading-snug">{p.title}</h4>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="p-2.5 rounded-lg bg-white border border-[#E2E8F0]">
                      <strong className="text-[#D97706] block text-[10px] uppercase">Trigger Condition:</strong>
                      <span className="text-slate-300 font-mono text-[11px]">{p.trigger_condition}</span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-950/80 border border-[#E2E8F0]/80">
                      <strong className="text-emerald-400 block text-[10px] uppercase">Programmatic Enforcement:</strong>
                      <span className="text-slate-300 text-[11px] leading-relaxed">{p.enforcement_action}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* STRATEGY MODAL */}
      {showStrategyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl max-w-md w-full space-y-4 text-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-950">
                {editingRecord ? 'Edit Strategic Objective' : 'Create Strategic Objective'}
              </h3>
              <button
                onClick={() => setShowStrategyModal(false)}
                className="text-slate-400 hover:text-slate-950 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveStrategy} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Objective Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Expand Higher-Ed Enterprise Integrations"
                  value={stratTitle}
                  onChange={e => setStratTitle(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Owner</label>
                  <input
                    type="text"
                    required
                    value={stratOwner}
                    onChange={e => setStratOwner(e.target.value)}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Horizon</label>
                  <select
                    value={stratHorizon}
                    onChange={e => setStratHorizon(e.target.value)}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                  >
                    <option value="Horizon 1 (0-6 Months)">Horizon 1 (0-6 Months)</option>
                    <option value="Horizon 2 (6-18 Months)">Horizon 2 (6-18 Months)</option>
                    <option value="Horizon 3 (18-36 Months)">Horizon 3 (18-36 Months)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Target ARR (INR)</label>
                  <input
                    type="number"
                    required
                    value={stratArr}
                    onChange={e => setStratArr(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Gross Margin (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={stratMargin}
                    onChange={e => setStratMargin(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Key Results (KRs)</label>
                <textarea
                  rows={2}
                  required
                  value={stratKpis}
                  onChange={e => setStratKpis(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Execution Status</label>
                <input
                  type="text"
                  required
                  value={stratStatus}
                  onChange={e => setStratStatus(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowStrategyModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold"
                >
                  {editingRecord ? 'Update Strategy' : 'Save Strategy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
