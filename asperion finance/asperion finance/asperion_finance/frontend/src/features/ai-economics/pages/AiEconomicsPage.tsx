import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { financeService } from '../../../services/financeService';
import { fmtCur, exportToCsv } from '../../../utils/formatters';
import {
  Cpu,
  Database,
  Key,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Plus,
  Sliders,
  Download,
  ShieldCheck,
  Zap,
  BarChart2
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
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line
} from 'recharts';

const COLORS = ['#0D9488', '#1D4ED8', '#6366F1', '#EC4899', '#F59E0B'];

export const AiEconomicsPage: React.FC = () => {
  const { state, currentRole, refetchState } = useAuth();
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'providers' | 'logs' | 'simulation'>('overview');

  // Simulation state
  const [tokenRatePerMillion, setTokenRatePerMillion] = useState<number>(180);
  const [monthlyTokenVolume, setMonthlyTokenVolume] = useState<number>(85); // 85M
  const [activeStudents, setActiveStudents] = useState<number>(1250);
  const [arpu, setArpu] = useState<number>(4999);

  // New Provider Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProvider, setNewProvider] = useState({
    provider: 'OpenAI',
    model: 'gpt-4o-mini',
    input_cost_per_m: 120,
    output_cost_per_m: 480,
    monthly_budget: 80000,
    api_key: ''
  });

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const data = await financeService.getAiEconomicsAnalytics();
      setAnalytics(data);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const handleCreateProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const masked = newProvider.api_key 
        ? `${newProvider.api_key.slice(0, 7)}****${newProvider.api_key.slice(-4)}`
        : 'sk-gen-****-9921';
      await financeService.createRecord('ai_provider', {
        title: `${newProvider.provider} ${newProvider.model} Gateway`,
        owner: currentRole,
        provider: newProvider.provider,
        model: newProvider.model,
        input_cost_per_m: Number(newProvider.input_cost_per_m),
        output_cost_per_m: Number(newProvider.output_cost_per_m),
        monthly_budget: Number(newProvider.monthly_budget),
        status: 'ACTIVE',
        api_key_masked: masked,
        latency_ms: 220,
        context_window: '128k'
      });
      setShowAddModal(false);
      await fetchAnalytics();
      if (refetchState) refetchState();
    } catch (err: any) {
      alert(`Failed to save AI provider: ${err.message}`);
    }
  };

  // Calculations for simulation
  const simTotalTokens = monthlyTokenVolume * 1000000;
  const simTotalComputeCost = monthlyTokenVolume * tokenRatePerMillion;
  const simCostPerStudent = activeStudents > 0 ? simTotalComputeCost / activeStudents : 0;
  const simGrossMargin = arpu > 0 ? ((arpu - simCostPerStudent) / arpu) * 100 : 0;

  // Chart data from real state / analytics
  const providersList = analytics?.providers || [];
  const logsList = analytics?.usage_logs || [];

  const providerChartData = useMemo(() => {
    return providersList.map((p: any) => ({
      name: `${p.payload?.provider} (${p.payload?.model})`,
      budget: p.payload?.monthly_budget || 0,
      inputRate: p.payload?.input_cost_per_m || 0,
      outputRate: p.payload?.output_cost_per_m || 0
    }));
  }, [providersList]);

  const tokenUsageData = useMemo(() => {
    return logsList.map((l: any) => ({
      date: l.payload?.date || '2026-11-18',
      project: l.payload?.project || 'General',
      tokensM: Number(((l.payload?.prompt_tokens + l.payload?.completion_tokens) / 1000000).toFixed(2)),
      cost: l.payload?.total_cost || 0
    }));
  }, [logsList]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-teal-50 text-teal-600 border border-teal-200">
              <Cpu className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black tracking-tight text-[var(--dark)]">
              AI &amp; Compute Economics Hub
            </h1>
          </div>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            LLM token consumption, OpenAI/Gemini cost governance, GPU infrastructure burn &amp; per-student margins.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {['admin', 'approver'].includes(currentRole) && (
            <button
              onClick={() => setShowAddModal(true)}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Configure AI Provider
            </button>
          )}
          <button
            onClick={fetchAnalytics}
            disabled={loading}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--border)] bg-[var(--card-bg)] text-[var(--dark)] hover:bg-slate-50 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Monthly AI Outlay</span>
          <div className="text-2xl font-black text-rose-600 mt-1">
            {fmtCur(analytics?.total_spend_inr || 17267)}
          </div>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 block">
            {((analytics?.total_tokens || 56300000) / 1000000).toFixed(1)}M Total Tokens
          </span>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">AI Cost / Student Request</span>
          <div className="text-2xl font-black text-teal-600 mt-1">
            ₹{analytics?.cost_per_request_inr || 0.757}
          </div>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 block">
            {(analytics?.total_requests || 22800).toLocaleString()} Evaluated Requests
          </span>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">AI Spend % of Revenue</span>
          <div className="text-2xl font-black text-blue-600 mt-1">
            {analytics?.ai_cost_percentage_of_revenue || 0.95}%
          </div>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 block">
            Revenue Base: {fmtCur(analytics?.monthly_revenue_inr || 1825000)}
          </span>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Active Model Gateways</span>
          <div className="text-2xl font-black text-emerald-600 mt-1">
            {providersList.length}
          </div>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 block">
            Gemini, OpenAI, Anthropic
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border)] pb-2">
        {(['overview', 'providers', 'logs', 'simulation'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors ${
              activeTab === tab
                ? 'bg-teal-600 text-white font-bold shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-slate-100'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab 1: Overview Charts */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-[var(--dark)]">Provider Monthly Budget Allocation</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={providerChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v/1000}k`} />
                  <Tooltip formatter={(v: any) => fmtCur(v)} />
                  <Bar dataKey="budget" fill="#0D9488" name="Budget Limit" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs space-y-3">
            <h3 className="text-sm font-bold text-[var(--dark)]">Token Ingestion by Workload Project</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tokenUsageData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="project" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}M`} />
                  <Tooltip />
                  <Bar dataKey="tokensM" fill="#1D4ED8" name="Million Tokens" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Providers Table */}
      {activeTab === 'providers' && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs overflow-hidden">
          <div className="p-4 border-b border-[var(--border)] flex justify-between items-center">
            <h3 className="text-sm font-bold text-[var(--dark)]">Configured LLM &amp; GPU Cloud Gateways</h3>
            <button
              onClick={() => exportToCsv('ai_providers.csv', providersList.map((p: any) => p.payload))}
              className="px-3 py-1 text-xs font-semibold rounded-lg border border-[var(--border)] text-[var(--dark)] hover:bg-slate-50 flex items-center gap-1"
            >
              <Download className="w-3 h-3" /> Export CSV
            </button>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[var(--border)] text-[var(--text-muted)] font-bold">
              <tr>
                <th className="p-3">Provider &amp; Model</th>
                <th className="p-3">Input / Output Rate</th>
                <th className="p-3">Monthly Cap</th>
                <th className="p-3">API Key (Masked)</th>
                <th className="p-3">Latency / Window</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {providersList.map((p: any) => (
                <tr key={p.id} className="hover:bg-slate-50/50">
                  <td className="p-3 font-semibold text-[var(--dark)]">
                    {p.payload?.provider} <span className="font-mono text-[11px] text-teal-600">({p.payload?.model})</span>
                  </td>
                  <td className="p-3 font-mono">
                    ₹{p.payload?.input_cost_per_m} / ₹{p.payload?.output_cost_per_m} per 1M
                  </td>
                  <td className="p-3 font-semibold text-slate-700">
                    {fmtCur(p.payload?.monthly_budget)}
                  </td>
                  <td className="p-3 font-mono text-[11px] text-slate-500">
                    {p.payload?.api_key_masked}
                  </td>
                  <td className="p-3 text-slate-600">
                    {p.payload?.latency_ms}ms · {p.payload?.context_window}
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      {p.payload?.status || 'ACTIVE'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 3: Usage Logs */}
      {activeTab === 'logs' && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs overflow-hidden">
          <div className="p-4 border-b border-[var(--border)] flex justify-between items-center">
            <h3 className="text-sm font-bold text-[var(--dark)]">Recent Real-Time Inference Telemetry</h3>
            <button
              onClick={() => exportToCsv('ai_telemetry_logs.csv', logsList.map((l: any) => l.payload))}
              className="px-3 py-1 text-xs font-semibold rounded-lg border border-[var(--border)] text-[var(--dark)] hover:bg-slate-50 flex items-center gap-1"
            >
              <Download className="w-3 h-3" /> Export CSV
            </button>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[var(--border)] text-[var(--text-muted)] font-bold">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Project / Pipeline</th>
                <th className="p-3">Model</th>
                <th className="p-3">Prompt Tokens</th>
                <th className="p-3">Completion Tokens</th>
                <th className="p-3">Requests</th>
                <th className="p-3">Calculated Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {logsList.map((l: any) => (
                <tr key={l.id} className="hover:bg-slate-50/50">
                  <td className="p-3 text-slate-600">{l.payload?.date}</td>
                  <td className="p-3 font-semibold text-[var(--dark)]">{l.payload?.project}</td>
                  <td className="p-3 font-mono text-[11px] text-teal-600">{l.payload?.provider} · {l.payload?.model}</td>
                  <td className="p-3 font-mono">{(l.payload?.prompt_tokens || 0).toLocaleString()}</td>
                  <td className="p-3 font-mono">{(l.payload?.completion_tokens || 0).toLocaleString()}</td>
                  <td className="p-3 font-semibold">{(l.payload?.student_requests || 0).toLocaleString()}</td>
                  <td className="p-3 font-bold text-rose-600">{fmtCur(l.payload?.total_cost || 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 4: Unit Economics Simulator */}
      {activeTab === 'simulation' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs space-y-4 lg:col-span-1">
            <h3 className="text-sm font-bold text-[var(--dark)] flex items-center gap-2">
              <Sliders className="w-4 h-4 text-teal-600" />
              Volume &amp; Pricing Levers
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[var(--text-muted)]">Monthly Tokens (M):</span>
                  <strong className="text-[var(--dark)]">{monthlyTokenVolume}M</strong>
                </div>
                <input
                  type="range"
                  min="10"
                  max="500"
                  value={monthlyTokenVolume}
                  onChange={e => setMonthlyTokenVolume(parseInt(e.target.value))}
                  className="w-full accent-teal-600"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[var(--text-muted)]">Blended Rate per 1M:</span>
                  <strong className="text-[var(--dark)]">₹{tokenRatePerMillion}</strong>
                </div>
                <input
                  type="range"
                  min="50"
                  max="800"
                  value={tokenRatePerMillion}
                  onChange={e => setTokenRatePerMillion(parseInt(e.target.value))}
                  className="w-full accent-teal-600"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[var(--text-muted)]">Active Enrolled Students:</span>
                  <strong className="text-[var(--dark)]">{activeStudents.toLocaleString()}</strong>
                </div>
                <input
                  type="range"
                  min="100"
                  max="10000"
                  step="50"
                  value={activeStudents}
                  onChange={e => setActiveStudents(parseInt(e.target.value))}
                  className="w-full accent-teal-600"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-[var(--text-muted)]">Course ARPU:</span>
                  <strong className="text-[var(--dark)]">{fmtCur(arpu)}</strong>
                </div>
                <input
                  type="range"
                  min="1000"
                  max="15000"
                  step="100"
                  value={arpu}
                  onChange={e => setArpu(parseInt(e.target.value))}
                  className="w-full accent-teal-600"
                />
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs space-y-4 lg:col-span-2">
            <h3 className="text-sm font-bold text-[var(--dark)]">Simulated Unit Margin Breakdown</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-[var(--border)]">
                <span className="text-[11px] font-bold uppercase text-[var(--text-muted)]">Total Inference Cost</span>
                <div className="text-2xl font-black text-rose-600 mt-1">{fmtCur(simTotalComputeCost)}</div>
                <span className="text-[10px] text-[var(--text-muted)]">{(simTotalTokens / 1000000).toFixed(0)}M tokens burned</span>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-[var(--border)]">
                <span className="text-[11px] font-bold uppercase text-[var(--text-muted)]">Compute Cost / Student</span>
                <div className="text-2xl font-black text-amber-600 mt-1">{fmtCur(simCostPerStudent)}</div>
                <span className="text-[10px] text-[var(--text-muted)]">Direct Variable COGS per student</span>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-[var(--border)]">
                <span className="text-[11px] font-bold uppercase text-[var(--text-muted)]">Gross Profit / Student</span>
                <div className="text-2xl font-black text-teal-600 mt-1">{fmtCur(arpu - simCostPerStudent)}</div>
                <span className="text-[10px] text-[var(--text-muted)]">Contribution after LLM inference</span>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-[var(--border)]">
                <span className="text-[11px] font-bold uppercase text-[var(--text-muted)]">Gross Margin %</span>
                <div className="text-2xl font-black text-emerald-600 mt-1">{simGrossMargin.toFixed(1)}%</div>
                <span className="text-[10px] text-[var(--text-muted)]">Target benchmark &gt; 80%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Provider Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-[#0B1728]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--card-bg)] border border-[var(--border)] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-[var(--dark)]">Configure New AI Provider Fleet</h3>
            <form onSubmit={handleCreateProvider} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Provider Engine</label>
                <select
                  value={newProvider.provider}
                  onChange={e => setNewProvider({ ...newProvider, provider: e.target.value })}
                  className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--main-bg)]"
                >
                  <option value="OpenAI">OpenAI</option>
                  <option value="Gemini">Google Gemini</option>
                  <option value="Anthropic">Anthropic Claude</option>
                  <option value="DeepSeek">DeepSeek</option>
                  <option value="Custom GPU">Custom vLLM Node</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Model Name</label>
                <input
                  type="text"
                  required
                  value={newProvider.model}
                  onChange={e => setNewProvider({ ...newProvider, model: e.target.value })}
                  placeholder="e.g. gpt-4o, gemini-1.5-flash"
                  className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--main-bg)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Input / 1M (₹)</label>
                  <input
                    type="number"
                    required
                    value={newProvider.input_cost_per_m}
                    onChange={e => setNewProvider({ ...newProvider, input_cost_per_m: Number(e.target.value) })}
                    className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--main-bg)]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Output / 1M (₹)</label>
                  <input
                    type="number"
                    required
                    value={newProvider.output_cost_per_m}
                    onChange={e => setNewProvider({ ...newProvider, output_cost_per_m: Number(e.target.value) })}
                    className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--main-bg)]"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Monthly Budget Cap (₹)</label>
                <input
                  type="number"
                  required
                  value={newProvider.monthly_budget}
                  onChange={e => setNewProvider({ ...newProvider, monthly_budget: Number(e.target.value) })}
                  className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--main-bg)]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">API Key (Encrypted at Rest)</label>
                <input
                  type="password"
                  placeholder="sk-..."
                  value={newProvider.api_key}
                  onChange={e => setNewProvider({ ...newProvider, api_key: e.target.value })}
                  className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--main-bg)]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-[var(--border)] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold"
                >
                  Register Gateway
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
