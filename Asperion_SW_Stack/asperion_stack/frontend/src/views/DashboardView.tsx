import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import { formatINR } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { ScopeContextBar } from '../components/PermissionGate';

interface DashboardViewProps {
  onNavigate?: (module: string) => void;
}

const COST_COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#64748b'];

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { canAccessModule } = useAuth();
  const [overview, setOverview] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [chartsData, setChartsData] = useState<any>(null);
  const [bscData, setBscData] = useState<any>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const allowAnalytics = canAccessModule('analytics') || canAccessModule('dashboard');
      const allowFinCharts = canAccessModule('finance') || canAccessModule('analytics');
      const [ovRes, anRes, chRes, bscRes] = await Promise.all([
        axios.get('/api/v1/dashboard/overview'),
        allowAnalytics ? axios.get('/api/v1/analytics/overview').catch(() => ({ data: null })) : Promise.resolve({ data: null }),
        allowFinCharts ? axios.get('/api/v1/analytics/financial-charts').catch(() => ({ data: null })) : Promise.resolve({ data: null }),
        allowAnalytics ? axios.get('/api/v1/analytics/balanced-scorecard').catch(() => ({ data: null })) : Promise.resolve({ data: null }),
      ]);

      setOverview(ovRes.data || null);
      setAnalytics(anRes.data || null);
      setChartsData(chRes.data || null);
      setBscData(bscRes.data || null);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load Executive MIS data from backend.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const kpis = overview?.kpis || {};
  const fin = kpis.financials || {};
  const hrms = kpis.people_hrms || {};
  const pmo = kpis.delivery_pmo || {};
  const gov = kpis.governance_compliance || {};
  const sec = kpis.secops || {};
  const infra = kpis.infrastructure || {};

  const finSummary = analytics?.financial_summary;
  const govSummary = analytics?.governance_and_compliance;

  // Build 13-week Cash Flow chart rows from /api/v1/analytics/financial-charts
  const cashflowSeries = (() => {
    const cf = chartsData?.cashflow_time_series;
    if (!cf?.labels || !Array.isArray(cf.labels)) return [];
    return cf.labels.map((label: string, idx: number) => ({
      week: label,
      closingCash: Number(cf.closing_cash?.[idx] ?? 0),
      inflows: Number(cf.inflows?.[idx] ?? 0),
      outflows: Number(cf.outflows?.[idx] ?? 0),
    }));
  })();

  // Build Cost Allocation doughnut rows from /api/v1/analytics/financial-charts
  const costAllocation = (() => {
    const cost = chartsData?.cost_allocation;
    if (!cost?.labels || !Array.isArray(cost.labels)) return [];
    return cost.labels.map((name: string, idx: number) => ({
      name,
      value: Number(cost.values?.[idx] ?? 0),
    }));
  })();

  // Build Balanced Scorecard 4 quadrants from /api/v1/analytics/balanced-scorecard
  const scorecard = bscData?.scorecard;
  const bscQuadrants = scorecard
    ? [
        {
          title: '1. Financial Health & Liquidity',
          icon: 'fa-wallet',
          badgeClass: 'text-emerald-700 bg-emerald-100 border-emerald-200',
          iconClass: 'text-emerald-600',
          barClass: 'bg-emerald-600',
          data: scorecard.financial_perspective,
        },
        {
          title: '2. Client & Commercial Growth',
          icon: 'fa-handshake',
          badgeClass: 'text-blue-700 bg-blue-100 border-blue-200',
          iconClass: 'text-blue-600',
          barClass: 'bg-blue-600',
          data: scorecard.customer_commercial_perspective,
        },
        {
          title: '3. Internal Process & Security (ISO)',
          icon: 'fa-shield-halved',
          badgeClass: 'text-purple-700 bg-purple-100 border-purple-200',
          iconClass: 'text-purple-600',
          barClass: 'bg-purple-600',
          data: scorecard.internal_process_perspective,
        },
        {
          title: '4. People, Learning & Academy',
          icon: 'fa-graduation-cap',
          badgeClass: 'text-amber-700 bg-amber-100 border-amber-200',
          iconClass: 'text-amber-600',
          barClass: 'bg-amber-600',
          data: scorecard.learning_people_perspective,
        },
      ].filter((q) => q.data)
    : [];

  const statutoryRadar: any[] = Array.isArray(bscData?.statutory_countdown_radar)
    ? bscData.statutory_countdown_radar
    : [];

  return (
    <section id="view-dashboard" className="module-view space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Executive Management Information System (MIS)
          </h2>
          <p className="text-sm text-slate-500">
            Consolidated operational health across corporate governance, finance, people, delivery, and security.
          </p>
        </div>
        <button
          onClick={loadDashboard}
          disabled={loading}
          className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-xs font-bold shadow-xs transition flex items-center gap-1.5 disabled:opacity-50"
        >
          <i className={`fa-solid fa-rotate ${loading ? 'fa-spin' : ''}`} /> Refresh Live MIS
        </button>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
          <span>
            <i className="fa-solid fa-triangle-exclamation mr-2" />
            {error}
          </span>
          <button
            onClick={loadDashboard}
            className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold"
          >
            Retry
          </button>
        </div>
      )}

      <ScopeContextBar module="dashboard" title="Executive MIS & Role Dashboard" />

      {/* Top Authorized Financial / Cloud Stat Cards */}
      {(kpis.financials || kpis.infrastructure) && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {kpis.financials && (
            <>
              <button
                type="button"
                onClick={() => onNavigate?.('finance')}
                className="text-left stat-card bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:border-blue-300 transition"
              >
                <div className="text-xs font-semibold uppercase text-slate-400 mb-1">Total Revenue Invoiced</div>
                <div className="text-2xl font-bold text-slate-900">
                  {loading ? '...' : formatINR(fin.total_invoiced_inr ?? 0)}
                </div>
                <div className="text-xs text-emerald-600 mt-2 font-medium">
                  <i className="fa-solid fa-arrow-trend-up" /> Client Billing Active
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate?.('finance')}
                className="text-left stat-card bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:border-emerald-300 transition"
              >
                <div className="text-xs font-semibold uppercase text-slate-400 mb-1">Collections Received</div>
                <div className="text-2xl font-bold text-emerald-700">
                  {loading ? '...' : formatINR(fin.collections_received_inr ?? 0)}
                </div>
                <div className="text-xs text-slate-500 mt-2">Treasury Bank Inflows</div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate?.('finance')}
                className="text-left stat-card bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:border-amber-300 transition"
              >
                <div className="text-xs font-semibold uppercase text-slate-400 mb-1">Accounts Receivable (AR)</div>
                <div className="text-2xl font-bold text-amber-600">
                  {loading ? '...' : formatINR(fin.accounts_receivable_outstanding_inr ?? 0)}
                </div>
                <div className="text-xs text-slate-500 mt-2">Due under Net 30 Terms</div>
              </button>
            </>
          )}

          {kpis.infrastructure && (
            <button
              type="button"
              onClick={() => onNavigate?.('infrastructure')}
              className="text-left stat-card bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:border-blue-300 transition"
            >
              <div className="text-xs font-semibold uppercase text-slate-400 mb-1">Monthly Cloud Spend</div>
              <div className="text-2xl font-bold text-blue-700">
                {loading ? '...' : formatINR(infra.monthly_cloud_spend_inr ?? 0)}
              </div>
              <div className="text-xs text-emerald-600 mt-2 font-medium">
                {infra.cloud_accounts ? `${infra.cloud_accounts} Active Cloud Accounts` : 'Cloud FinOps Monitored'}
              </div>
            </button>
          )}
        </div>
      )}

      {/* Second Row of Authorized Operational Stat Cards */}
      {(kpis.people_hrms || kpis.delivery_pmo || kpis.governance_compliance || kpis.secops) && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {kpis.people_hrms && (
            <button
              type="button"
              onClick={() => onNavigate?.('hrms')}
              className="text-left stat-card bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-blue-300 transition flex items-center justify-between"
            >
              <div>
                <div className="text-xs text-slate-400 font-semibold uppercase">Active Employees</div>
                <div className="text-xl font-bold text-slate-800">{loading ? '...' : hrms.active_headcount ?? 0}</div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-lg">
                <i className="fa-solid fa-user-group" />
              </div>
            </button>
          )}

          {kpis.delivery_pmo && (
            <button
              type="button"
              onClick={() => onNavigate?.('pmo')}
              className="text-left stat-card bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-purple-300 transition flex items-center justify-between"
            >
              <div>
                <div className="text-xs text-slate-400 font-semibold uppercase">Active Projects</div>
                <div className="text-xl font-bold text-slate-800">{loading ? '...' : pmo.active_projects ?? 0}</div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center text-lg">
                <i className="fa-solid fa-folder-open" />
              </div>
            </button>
          )}

          {kpis.governance_compliance && (
            <button
              type="button"
              onClick={() => onNavigate?.('governance')}
              className="text-left stat-card bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-amber-300 transition flex items-center justify-between"
            >
              <div>
                <div className="text-xs text-slate-400 font-semibold uppercase">Upcoming Filings</div>
                <div className="text-xl font-bold text-amber-600">
                  {loading ? '...' : gov.upcoming_statutory_filings ?? 0}
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center text-lg">
                <i className="fa-solid fa-calendar-check" />
              </div>
            </button>
          )}

          {kpis.secops && (
            <button
              type="button"
              onClick={() => onNavigate?.('secops')}
              className="text-left stat-card bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-rose-300 transition flex items-center justify-between"
            >
              <div>
                <div className="text-xs text-slate-400 font-semibold uppercase">Security Incidents</div>
                <div className="text-xl font-bold text-rose-600">
                  {loading ? '...' : sec.active_security_incidents ?? 0}
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center text-lg">
                <i className="fa-solid fa-shield-virus" />
              </div>
            </button>
          )}
        </div>
      )}

      {/* Dynamic Calculated Executive Ratios & Key Indicators */}
      <div className="bg-gradient-to-r from-slate-900 to-blue-950 text-white rounded-xl p-5 shadow-md border border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3 border-b border-slate-800 pb-2">
          <div className="text-xs font-bold uppercase tracking-wider text-blue-400 flex items-center gap-2">
            <i className="fa-solid fa-microchip" /> Dynamic Operational Ratios &amp; Real-Time Calculated Metrics
          </div>
          <span className="text-xs text-slate-400 font-mono">Live Computed via /api/v1/analytics/overview</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-center">
          <div className="bg-slate-800/60 p-3 rounded-lg border border-slate-700/50">
            <div className="text-xs text-slate-400 font-medium">Net Operating Margin</div>
            <div className="text-xl font-bold text-emerald-400 mt-1">
              {loading ? '...' : finSummary ? `${finSummary.net_operating_margin_pct}%` : '--%'}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">(Collections - Burn) / Inflows</div>
          </div>
          <div className="bg-slate-800/60 p-3 rounded-lg border border-slate-700/50">
            <div className="text-xs text-slate-400 font-medium">Treasury Cash Runway</div>
            <div className="text-xl font-bold text-cyan-400 mt-1">
              {loading ? '...' : finSummary ? `${finSummary.cash_runway_months} Months` : '-- Months'}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">Closing Cash / Monthly Burn</div>
          </div>
          <div className="bg-slate-800/60 p-3 rounded-lg border border-slate-700/50">
            <div className="text-xs text-slate-400 font-medium">DSO (Sales Outstanding)</div>
            <div className="text-xl font-bold text-amber-400 mt-1">
              {loading ? '...' : finSummary ? `${finSummary.dso_days} Days` : '-- Days'}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">Collection Velocity Metric</div>
          </div>
          <div className="bg-slate-800/60 p-3 rounded-lg border border-slate-700/50">
            <div className="text-xs text-slate-400 font-medium">Statutory Compliance Index</div>
            <div className="text-xl font-bold text-emerald-400 mt-1">
              {loading ? '...' : govSummary ? `${govSummary.statutory_compliance_index_pct}%` : '--%'}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">MCA / GST / TDS / PT On-Track</div>
          </div>
          <div className="bg-slate-800/60 p-3 rounded-lg border border-slate-700/50 col-span-2 md:col-span-1">
            <div className="text-xs text-slate-400 font-medium">CERT-In Statutory SLA</div>
            <div className="text-xl font-bold text-purple-400 mt-1">
              {loading ? '...' : govSummary ? `${govSummary.certin_sla_compliance_pct}%` : '--%'}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">6-Hour Regulatory Compliance</div>
          </div>
        </div>
      </div>

      {/* Executive Interactive Visual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <i className="fa-solid fa-chart-area text-blue-600" /> 13-Week Cash Flow &amp; Runway Trajectory
              </h3>
              <p className="text-xs text-slate-500">
                Scheduled Customer Collections vs Operational Disbursements vs Closing Balance
              </p>
            </div>
            <button
              onClick={() => onNavigate?.('analytics')}
              className="text-xs text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1"
            >
              Full Analytics <i className="fa-solid fa-arrow-right" />
            </button>
          </div>
          <div className="h-64">
            {loading ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading 13-week trajectory...
              </div>
            ) : cashflowSeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No cash flow forecast data available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={cashflowSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="week" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `₹${(v / 100000).toFixed(1)}L`} />
                  <Tooltip formatter={(val: any) => formatINR(Number(val))} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="inflows" name="Weekly Customer Collections" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Area
                    type="monotone"
                    dataKey="closingCash"
                    name="Closing Cash Position (INR)"
                    stroke="#0284c7"
                    fill="#bae6fd"
                    fillOpacity={0.35}
                    strokeWidth={2}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <i className="fa-solid fa-chart-pie text-purple-600" /> Cost Allocation
              </h3>
              <p className="text-xs text-slate-500">Expenditure breakdown by category</p>
            </div>
          </div>
          <div className="h-64">
            {loading ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading cost allocation...
              </div>
            ) : costAllocation.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No cost allocation data available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={costAllocation}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={45}
                    outerRadius={78}
                    paddingAngle={2}
                  >
                    {costAllocation.map((_: any, idx: number) => (
                      <Cell key={idx} fill={COST_COLORS[idx % COST_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: any) => formatINR(Number(val))} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Executive Balanced Scorecard (BSC) */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 mb-5 pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                ISO 9001:2015 CLAUSE 9.1
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                OPC STRATEGIC GOVERNANCE
              </span>
            </div>
            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <i className="fa-solid fa-compass text-indigo-600" /> Executive Balanced Scorecard (BSC) &amp; Strategic Performance
            </h3>
            <p className="text-xs text-slate-500">
              Cross-pillar alignment across Capital Liquidity, Commercial Contracts, Operational Quality, and Human Capital.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-400">
            Sole Director Oversight: <strong className="text-slate-700">Varadi Vijay</strong>
          </span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">
            <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading Balanced Scorecard...
          </div>
        ) : bscQuadrants.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            Balanced Scorecard data unavailable.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {bscQuadrants.map((q, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <i className={`fa-solid ${q.icon} ${q.iconClass}`} /> {q.title}
                    </span>
                    <span className={`text-xs font-black px-2 py-0.5 rounded-full border ${q.badgeClass}`}>
                      {q.data.score_pct}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 rounded-full h-1.5 mb-3 overflow-hidden">
                    <div className={`${q.barClass} h-1.5 rounded-full`} style={{ width: `${q.data.score_pct}%` }} />
                  </div>
                  <div className="space-y-1.5 text-[11px]">
                    {(q.data.metrics || []).map((m: any, i: number) => (
                      <div key={i} className="flex items-center justify-between text-slate-600">
                        <span className="truncate pr-1">{m.label}:</span>
                        <strong className="text-slate-900 font-mono shrink-0">{m.value}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Statutory Filings Countdown Calendar & Regulatory Radar */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900 p-6 rounded-2xl border border-slate-800 text-white shadow-xl">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2 mb-5 pb-3 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                MCA &amp; STATUTORY COMPLIANCE
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                ZERO PENALTY POSTURE
              </span>
            </div>
            <h3 className="font-bold text-white text-base flex items-center gap-2">
              <i className="fa-solid fa-calendar-check text-amber-400" /> Statutory Filings Countdown Calendar &amp; Regulatory Radar
            </h3>
            <p className="text-xs text-slate-400">
              Live statutory remittance deadlines, regulatory authorities, and zero-default compliance countdowns for CIN{' '}
              <span className="font-mono text-amber-300">U85500KA2026OPC222069</span>.
            </p>
          </div>
          <button
            onClick={() => onNavigate?.('governance')}
            className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1.5 bg-emerald-950/60 px-3 py-1.5 rounded-lg border border-emerald-500/30"
          >
            <i className="fa-solid fa-circle-check" /> View Compliance Calendar
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-400">
            <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading statutory compliance radar...
          </div>
        ) : statutoryRadar.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No upcoming statutory filings found.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {statutoryRadar.map((item, i) => {
              const daysBadge =
                item.days_left <= 10
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                  : item.days_left <= 25
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
              return (
                <div key={i} className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/80 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
                        {item.code}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold border ${daysBadge}`}>
                        {item.days_left} Days Left
                      </span>
                    </div>
                    <h4 className="font-bold text-white text-xs mb-1 line-clamp-2">{item.name}</h4>
                    <div className="text-[10px] text-slate-400 mb-2">{item.authority}</div>
                  </div>
                  <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[10px]">
                    <span className="text-slate-400 font-mono">Due: {item.due_date}</span>
                    <span className="text-emerald-400 font-bold">{item.status}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Action Banners */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-base text-slate-900 mb-2 flex items-center gap-2">
            <i className="fa-solid fa-calculator text-blue-600" /> Statutory Payroll &amp; CTC Engine
          </h3>
          <p className="text-sm text-slate-600 mb-4">
            Calculate compensation structures complying with Indian EPFO (12% ceiling), ESIC (0.75%/3.25%), Karnataka PT, and Gratuity (15/26).
          </p>
          <button
            onClick={() => onNavigate?.('hrms')}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition"
          >
            Open CTC Calculator
          </button>
        </div>
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-base text-slate-900 mb-2 flex items-center gap-2">
            <i className="fa-solid fa-file-signature text-purple-600" /> 70+ Automated HR &amp; Legal Letter Generator
          </h3>
          <p className="text-sm text-slate-600 mb-4">
            Instantly draft and export appointment letters, promotion memos, NDAs, PIPs, and relieving certificates on official Asperion letterhead.
          </p>
          <button
            onClick={() => onNavigate?.('hrms')}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm font-medium rounded-lg transition"
          >
            Launch Letter Generator
          </button>
        </div>
      </div>
    </section>
  );
};

export default DashboardView;
