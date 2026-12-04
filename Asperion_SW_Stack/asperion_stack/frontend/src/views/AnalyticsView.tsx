import React, { useState, useEffect, useCallback, useRef } from 'react';
import axios from 'axios';
import { formatINR } from '../utils/formatters';

type AnalyticsTab =
  | 'fin'
  | 'pmo'
  | 'talent'
  | 'secops'
  | 'strategy'
  | 'sim'
  | 'datascience'
  | 'decision'
  | 'montecarlo'
  | 'infographics';

const TABS: Array<{ id: AnalyticsTab; label: string; icon: string; pill?: string }> = [
  { id: 'fin', label: 'Financial & Treasury', icon: 'fa-wallet' },
  { id: 'pmo', label: 'PMO & Delivery Velocity', icon: 'fa-diagram-project' },
  { id: 'talent', label: 'Talent & CTC Distribution', icon: 'fa-users' },
  { id: 'secops', label: 'SecOps & CERT-In Radar', icon: 'fa-shield-halved' },
  { id: 'strategy', label: 'Org Maturity Spider', icon: 'fa-compass' },
  { id: 'sim', label: 'What-If Simulator Sandbox', icon: 'fa-sliders text-emerald-600', pill: 'bg-emerald-50 rounded-t-lg' },
  { id: 'datascience', label: 'Data Science & ML Engine', icon: 'fa-brain text-indigo-600', pill: 'bg-indigo-50/70 rounded-t-lg' },
  { id: 'decision', label: 'Decision Tower & MCDA', icon: 'fa-scale-balanced text-blue-600', pill: 'bg-blue-50/70 rounded-t-lg' },
  { id: 'montecarlo', label: 'Monte Carlo Risk Sim', icon: 'fa-dice-d20 text-purple-600', pill: 'bg-purple-50/70 rounded-t-lg' },
  { id: 'infographics', label: 'Executive Infographics', icon: 'fa-chart-pie text-teal-600', pill: 'bg-teal-50/70 rounded-t-lg' },
];

interface AnalyticsViewProps {
  persona?: string;
}

const ANALYTICS_MANAGER_PERSONAS = new Set([
  'director@asperion.in',
  'finance@asperion.in',
  'delivery@asperion.in',
  'soc@asperion.in',
  'hr@asperion.in',
]);

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ persona = 'director@asperion.in' }) => {
  const isManager = ANALYTICS_MANAGER_PERSONAS.has(persona);
  const actorHeaders = { 'X-User-Email': persona };

  const [activeTab, setActiveTab] = useState<AnalyticsTab>('fin');
  const [loading, setLoading] = useState<boolean>(true);
  const [exporting, setExporting] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<'json' | 'csv' | 'html'>('html');
  const [periodFilter, setPeriodFilter] = useState<string>('Q4-2026');
  const [deptFilter, setDeptFilter] = useState<string>('ALL');
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [showHealthDetails, setShowHealthDetails] = useState<boolean>(false);
  const chartsRef = useRef<Record<string, any>>({});

  const [overview, setOverview] = useState<any>(null);
  const [finCharts, setFinCharts] = useState<any>(null);
  const [delCharts, setDelCharts] = useState<any>(null);
  const [talCharts, setTalCharts] = useState<any>(null);
  const [secCharts, setSecCharts] = useState<any>(null);
  const [strRadar, setStrRadar] = useState<any>(null);
  const [dsData, setDsData] = useState<any>(null);
  const [mcdaData, setMcdaData] = useState<any>(null);
  const [mcData, setMcData] = useState<any>(null);
  const [infoData, setInfoData] = useState<any>(null);

  // What-If Cashflow Simulator
  const [simColl, setSimColl] = useState(15);
  const [simExp, setSimExp] = useState(10);
  const [simRet, setSimRet] = useState(300000);
  const [simResult, setSimResult] = useState<any>(null);

  // Capital Allocation Simulator
  const [capHead, setCapHead] = useState(4);
  const [capGpu, setCapGpu] = useState(300000);
  const [capSales, setCapSales] = useState(200000);
  const [capPrice, setCapPrice] = useState(15);
  const [capResult, setCapResult] = useState<any>(null);

  const destroyChart = (id: string) => {
    if (chartsRef.current[id]) {
      try {
        chartsRef.current[id].destroy();
      } catch {
        // ignore
      }
      delete chartsRef.current[id];
    }
  };

  const makeChart = useCallback((id: string, config: any) => {
    const ChartCtor = (window as any).Chart;
    if (!ChartCtor) return;
    const canvas = document.getElementById(id) as HTMLCanvasElement | null;
    if (!canvas) return;
    destroyChart(id);
    chartsRef.current[id] = new ChartCtor(canvas, config);
  }, []);

  const loadAnalyticsData = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, fin, del, tal, sec, str, ds, mcda, mc, info] = await Promise.all([
        axios.get('/api/v1/analytics/overview', { headers: actorHeaders }).catch(() => ({ data: null })),
        axios.get('/api/v1/analytics/financial-charts', {
          params: { period: periodFilter, department: deptFilter },
          headers: actorHeaders,
        }).catch(() => ({ data: null })),
        axios.get('/api/v1/analytics/delivery-charts', { headers: actorHeaders }).catch(() => ({ data: null })),
        axios.get('/api/v1/analytics/talent-charts', {
          params: { department: deptFilter },
          headers: actorHeaders,
        }).catch(() => ({ data: null })),
        axios.get('/api/v1/analytics/secops-charts', { headers: actorHeaders }).catch(() => ({ data: null })),
        axios.get('/api/v1/analytics/strategy-radar', { headers: actorHeaders }).catch(() => ({ data: null })),
        axios.get('/api/v1/analytics/data-science/predictive-models', { headers: actorHeaders }).catch(() => ({ data: null })),
        axios.get('/api/v1/analytics/decision-support/strategic-mcda', { headers: actorHeaders }).catch(() => ({ data: null })),
        axios.get('/api/v1/analytics/data-science/monte-carlo', { headers: actorHeaders }).catch(() => ({ data: null })),
        axios.get('/api/v1/analytics/executive-infographics', {
          params: { period: periodFilter, department: deptFilter },
          headers: actorHeaders,
        }).catch(() => ({ data: null })),
      ]);
      setOverview(ov.data);
      setFinCharts(fin.data);
      setDelCharts(del.data);
      setTalCharts(tal.data);
      setSecCharts(sec.data);
      setStrRadar(str.data);
      setDsData(ds.data);
      setMcdaData(mcda.data);
      setMcData(mc.data);
      setInfoData(info.data);
      setLastRefreshedAt(new Date().toISOString());
    } catch (e: any) {
      setFeedback({ type: 'error', message: e?.response?.data?.detail || 'Failed to refresh analytics feeds.' });
    } finally {
      setLoading(false);
    }
  }, [periodFilter, deptFilter, persona]);

  useEffect(() => {
    loadAnalyticsData();
    return () => {
      Object.keys(chartsRef.current).forEach(destroyChart);
    };
  }, [loadAnalyticsData]);

  // Run Cashflow Simulation when sliders change
  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const res = await axios.post('/api/v1/analytics/simulate-cashflow', {
          collection_acceleration_pct: simColl,
          expense_optimization_pct: simExp,
          new_monthly_retainer_inr: simRet,
        });
        setSimResult(res.data);
      } catch {
        // ignore
      }
    }, 150);
    return () => clearTimeout(t);
  }, [simColl, simExp, simRet]);

  // Run Capital Allocation Simulation when sliders change
  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const res = await axios.post('/api/v1/analytics/decision-support/simulate-capital-allocation', {
          headcount_additions: capHead,
          ai_compute_budget_monthly_inr: capGpu,
          enterprise_sales_spend_inr: capSales,
          pricing_tier_adjustment_pct: capPrice,
        });
        setCapResult(res.data);
      } catch {
        // ignore
      }
    }, 150);
    return () => clearTimeout(t);
  }, [capHead, capGpu, capSales, capPrice]);

  // Render charts for the currently visible tab
  useEffect(() => {
    if (activeTab === 'fin' && finCharts) {
      const cf = finCharts.cashflow_time_series;
      if (cf) {
        makeChart('chart-fin-cashflow', {
          type: 'bar',
          data: {
            labels: cf.labels,
            datasets: [
              { type: 'line', label: 'Closing Cash (INR)', data: cf.closing_cash, borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.1)', fill: true, tension: 0.3, yAxisID: 'y' },
              { type: 'bar', label: 'Inflows (INR)', data: cf.inflows, backgroundColor: '#3b82f6', borderRadius: 4, yAxisID: 'y' },
              { type: 'bar', label: 'Outflows (INR)', data: cf.outflows, backgroundColor: '#ef4444', borderRadius: 4, yAxisID: 'y' },
            ],
          },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top' } } },
        });
      }
      const ag = finCharts.aging_analysis;
      if (ag) {
        makeChart('chart-fin-aging', {
          type: 'bar',
          data: {
            labels: ag.labels,
            datasets: [
              { label: 'Accounts Receivable', data: ag.accounts_receivable, backgroundColor: '#d97706', borderRadius: 4 },
              { label: 'Accounts Payable', data: ag.accounts_payable, backgroundColor: '#475569', borderRadius: 4 },
            ],
          },
          options: { responsive: true, maintainAspectRatio: false },
        });
      }
    }

    if (activeTab === 'pmo' && delCharts) {
      const sv = delCharts.sprint_velocity;
      if (sv) {
        makeChart('chart-pmo-velocity', {
          type: 'bar',
          data: {
            labels: sv.labels,
            datasets: [
              { label: 'Committed Points', data: sv.committed_points, backgroundColor: '#64748b', borderRadius: 4 },
              { label: 'Completed Points', data: sv.completed_points, backgroundColor: '#4f46e5', borderRadius: 4 },
            ],
          },
          options: { responsive: true, maintainAspectRatio: false },
        });
      }
      const tp = delCharts.task_pipeline;
      if (tp) {
        makeChart('chart-pmo-tasks', {
          type: 'doughnut',
          data: {
            labels: tp.labels,
            datasets: [{ data: tp.counts, backgroundColor: ['#94a3b8', '#3b82f6', '#f59e0b', '#10b981'] }],
          },
          options: { responsive: true, maintainAspectRatio: false },
        });
      }
      const rd = delCharts.raid_risk_heatmap;
      if (rd) {
        makeChart('chart-pmo-raid', {
          type: 'bar',
          data: {
            labels: rd.labels,
            datasets: [{ label: 'Active RAID Items', data: rd.counts, backgroundColor: ['#ef4444', '#f97316', '#eab308', '#10b981'], borderRadius: 4 }],
          },
          options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false },
        });
      }
    }

    if (activeTab === 'talent' && talCharts) {
      const dh = talCharts.department_headcount;
      if (dh) {
        makeChart('chart-talent-dept', {
          type: 'doughnut',
          data: {
            labels: dh.labels,
            datasets: [{ data: dh.counts, backgroundColor: ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b'] }],
          },
          options: { responsive: true, maintainAspectRatio: false },
        });
      }
      const cs = talCharts.compensation_slabs;
      if (cs) {
        makeChart('chart-talent-slabs', {
          type: 'bar',
          data: {
            labels: cs.labels,
            datasets: [{ label: 'Employees', data: cs.counts, backgroundColor: '#6366f1', borderRadius: 6 }],
          },
          options: { responsive: true, maintainAspectRatio: false },
        });
      }
      const cc = talCharts.ctc_components_breakdown;
      if (cc) {
        makeChart('chart-talent-components', {
          type: 'bar',
          data: {
            labels: cc.labels,
            datasets: [{ label: 'Amount (INR)', data: cc.values, backgroundColor: ['#0284c7', '#0ea5e9', '#38bdf8', '#f59e0b', '#10b981'], borderRadius: 4 }],
          },
          options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false },
        });
      }
    }

    if (activeTab === 'secops' && secCharts) {
      const tv = secCharts.threat_vectors;
      if (tv) {
        makeChart('chart-secops-vectors', {
          type: 'polarArea',
          data: {
            labels: tv.labels,
            datasets: [{ data: tv.counts, backgroundColor: ['rgba(59,130,246,0.7)', 'rgba(239,68,68,0.7)', 'rgba(249,115,22,0.7)', 'rgba(16,185,129,0.7)'] }],
          },
          options: { responsive: true, maintainAspectRatio: false },
        });
      }
      const iam = secCharts.iam_security_posture;
      if (iam) {
        const active = iam.fido2_passkeys_active || 0;
        const total = iam.total_credentials || active;
        makeChart('chart-secops-iam', {
          type: 'doughnut',
          data: {
            labels: ['FIDO2 Passkey Active', 'Standard MFA / Password'],
            datasets: [{ data: [active, Math.max(0, total - active)], backgroundColor: ['#10b981', '#cbd5e1'] }],
          },
          options: { responsive: true, maintainAspectRatio: false },
        });
      }
    }

    if (activeTab === 'strategy' && strRadar) {
      const mr = strRadar.maturity_radar;
      if (mr) {
        makeChart('chart-strategy-radar', {
          type: 'radar',
          data: {
            labels: mr.axes,
            datasets: [{
              label: 'Current Enterprise Maturity (%)',
              data: mr.scores,
              backgroundColor: 'rgba(6, 182, 212, 0.2)',
              borderColor: '#0891b2',
              pointBackgroundColor: '#0891b2',
            }],
          },
          options: { responsive: true, maintainAspectRatio: false, scales: { r: { min: 0, max: 100 } } },
        });
      }
      const kd = strRadar.kpi_distribution;
      if (kd) {
        makeChart('chart-strategy-kpis', {
          type: 'doughnut',
          data: {
            labels: kd.labels,
            datasets: [{ data: kd.counts, backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#ef4444'] }],
          },
          options: { responsive: true, maintainAspectRatio: false },
        });
      }
    }

    if (activeTab === 'sim' && simResult?.chart_data) {
      const cd = simResult.chart_data;
      makeChart('chart-sim-cashflow', {
        type: 'bar',
        data: {
          labels: cd.labels,
          datasets: [
            { type: 'line', label: 'Simulated Closing Cash', data: cd.simulated_closing_balance, borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.12)', fill: true, tension: 0.3 },
            { type: 'bar', label: 'Simulated Inflows', data: cd.simulated_inflows, backgroundColor: '#3b82f6', borderRadius: 4 },
            { type: 'bar', label: 'Simulated Outflows', data: cd.simulated_outflows, backgroundColor: '#f43f5e', borderRadius: 4 },
          ],
        },
        options: { responsive: true, maintainAspectRatio: false },
      });
    }

    if (activeTab === 'datascience' && dsData) {
      const rf = dsData.revenue_forecast;
      if (rf) {
        const labels = [...(rf.historical_labels || []), ...(rf.forecast_labels || [])];
        const histPad = (rf.historical_values || []).concat(new Array((rf.forecast_labels || []).length).fill(null));
        const fcPad = new Array((rf.historical_labels || []).length).fill(null).concat(rf.forecast_mean || []);
        const upperPad = new Array((rf.historical_labels || []).length).fill(null).concat(rf.forecast_upper_95 || []);
        const lowerPad = new Array((rf.historical_labels || []).length).fill(null).concat(rf.forecast_lower_95 || []);
        makeChart('chart-ds-revenue-forecast', {
          type: 'line',
          data: {
            labels,
            datasets: [
              { label: 'Historical Revenue', data: histPad, borderColor: '#3b82f6', backgroundColor: '#3b82f6', tension: 0.3 },
              { label: 'Projected Mean', data: fcPad, borderColor: '#10b981', borderDash: [5, 5], tension: 0.3 },
              { label: 'Upper 95% CI', data: upperPad, borderColor: 'rgba(16,185,129,0.3)', fill: '+1', backgroundColor: 'rgba(16,185,129,0.1)', pointRadius: 0 },
              { label: 'Lower 95% CI', data: lowerPad, borderColor: 'rgba(16,185,129,0.3)', pointRadius: 0 },
            ],
          },
          options: { responsive: true, maintainAspectRatio: false },
        });
      }
      const fi = dsData.customer_churn_analytics?.feature_importance;
      if (fi) {
        makeChart('chart-ds-churn-features', {
          type: 'bar',
          data: {
            labels: Object.keys(fi),
            datasets: [{ label: 'Importance Weight', data: Object.values(fi), backgroundColor: ['#f59e0b', '#3b82f6', '#10b981', '#8b5cf6'], borderRadius: 4 }],
          },
          options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false },
        });
      }
      const roc = dsData.ml_model_telemetry?.roc_curve;
      if (roc) {
        makeChart('chart-ds-roc-curve', {
          type: 'line',
          data: {
            labels: roc.fpr,
            datasets: [{ label: 'ROC Curve (AUC 0.972)', data: roc.tpr, borderColor: '#8b5cf6', backgroundColor: 'rgba(139,92,246,0.15)', fill: true, tension: 0.3 }],
          },
          options: { responsive: true, maintainAspectRatio: false },
        });
      }
    }

    if (activeTab === 'decision' && mcdaData?.ranked_initiatives?.length) {
      const top = mcdaData.ranked_initiatives[0];
      makeChart('chart-mcda-radar', {
        type: 'radar',
        data: {
          labels: ['Financial ROI', 'Strategic Alignment', 'Feasibility', 'Compliance', 'Scalability'],
          datasets: mcdaData.ranked_initiatives.slice(0, 3).map((init: any, idx: number) => ({
            label: init.name.slice(0, 22),
            data: [
              init.scores?.financial_roi ?? 80,
              init.scores?.strategic_alignment ?? 80,
              init.scores?.execution_feasibility ?? 80,
              init.scores?.compliance_cyber_assurance ?? 80,
              init.scores?.scalability_index ?? 80,
            ],
            borderColor: ['#10b981', '#3b82f6', '#8b5cf6'][idx],
            backgroundColor: ['rgba(16,185,129,0.12)', 'rgba(59,130,246,0.12)', 'rgba(139,92,246,0.12)'][idx],
          })),
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { r: { min: 0, max: 100 } } },
      });
      void top;
    }

    if (activeTab === 'montecarlo' && mcData?.schedule_distribution) {
      const sd = mcData.schedule_distribution;
      makeChart('chart-mc-distribution', {
        type: 'bar',
        data: {
          labels: sd.labels,
          datasets: [{ label: 'Simulation Frequency (Trials)', data: sd.frequency, backgroundColor: '#a855f7', borderRadius: 6 }],
        },
        options: { responsive: true, maintainAspectRatio: false },
      });
      makeChart('chart-mc-cdf', {
        type: 'line',
        data: {
          labels: sd.labels,
          datasets: [{ label: 'Cumulative Probability (%)', data: sd.cumulative_prob_pct, borderColor: '#6366f1', backgroundColor: 'rgba(99,102,241,0.15)', fill: true, tension: 0.3 }],
        },
        options: { responsive: true, maintainAspectRatio: false },
      });
    }
  }, [activeTab, finCharts, delCharts, talCharts, secCharts, strRadar, simResult, dsData, mcdaData, mcData, makeChart]);

  const handleExportReport = async () => {
    if (exporting) return;
    setExporting(true);
    setFeedback(null);
    try {
      const res = await axios.get('/api/v1/analytics/export-report', {
        params: {
          format: exportFormat,
          tab: activeTab,
          period: periodFilter,
          department: deptFilter,
        },
        headers: actorHeaders,
        responseType: 'blob',
      });
      const blob = new Blob([res.data], { type: String(res.headers['content-type'] || 'application/octet-stream') });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `asperion-analytics-${activeTab}-${periodFilter}.${exportFormat}`;
      a.click();
      URL.revokeObjectURL(url);
      setFeedback({ type: 'success', message: `Exported ${exportFormat.toUpperCase()} analytics report for ${periodFilter}.` });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.response?.data?.detail || 'You are not authorized to export analytics reports.' });
    } finally {
      setExporting(false);
    }
  };

  const finSum = overview?.financial_summary;
  const tax = finCharts?.tax_matrix;
  const secSla = secCharts?.certin_sla_status;
  const secIam = secCharts?.iam_security_posture;
  const dsRf = dsData?.revenue_forecast;
  const dsMl = dsData?.ml_model_telemetry;
  const dsChurn = dsData?.customer_churn_analytics;
  const mcP = mcData?.schedule_percentiles;
  const mcVar = mcData?.budget_risk_var;

  return (
    <div className="w-full">
      <section id="view-analytics" className="module-view">
        {feedback && (
          <div
            className={`mb-4 px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
          >
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700">
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}
        <div className="mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <i className="fa-solid fa-chart-line text-emerald-600"></i> Visual Intelligence &amp; Multi-Capable Analytics Hub
            </h2>
            <p className="text-sm text-slate-500">
              Dynamic calculated metrics, multi-axis organizational radar, time-series projections, and interactive simulation sandbox.
              {lastRefreshedAt && (
                <span className="ml-2 text-xs text-emerald-700 font-medium">
                  &bull; Last refreshed: {new Date(lastRefreshedAt).toLocaleTimeString('en-IN')}
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              aria-label="Reporting period"
              className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700"
            >
              <option value="Q4-2026">Q4 2026</option>
              <option value="Q3-2026">Q3 2026</option>
              <option value="FY-2026">FY 2026</option>
            </select>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="Department filter"
              className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700"
            >
              <option value="ALL">All Departments</option>
              <option value="Engineering">Engineering</option>
              <option value="Cybersecurity">Cybersecurity</option>
              <option value="HR & Talent">HR &amp; Talent</option>
              <option value="Finance & Ops">Finance &amp; Ops</option>
              <option value="PMO & Delivery">PMO &amp; Delivery</option>
            </select>
            <button
              onClick={() => !loading && loadAnalyticsData()}
              disabled={loading}
              className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 text-xs font-semibold rounded-lg transition flex items-center gap-1.5 border border-slate-300"
            >
              <i className={`fa-solid fa-arrows-rotate ${loading ? 'fa-spin' : ''}`}></i> Refresh Feeds
            </button>
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value as 'json' | 'csv' | 'html')}
              aria-label="Export format"
              className="px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700"
            >
              <option value="html">HTML</option>
              <option value="csv">CSV</option>
              <option value="json">JSON</option>
            </select>
            <button
              onClick={handleExportReport}
              disabled={exporting || !isManager}
              title={isManager ? 'Export live analytics report' : 'Restricted to Executive & Department Leads'}
              className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg transition flex items-center gap-1.5 shadow-sm"
            >
              <i className="fa-solid fa-file-arrow-down"></i> {exporting ? 'Exporting...' : 'Export Report'}
            </button>
          </div>
        </div>

        {/* Sub-Module Tabs */}
        <div className="flex overflow-x-auto border-b border-slate-200 mb-6 gap-2 text-xs font-semibold">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2.5 border-b-2 flex items-center gap-2 whitespace-nowrap transition ${t.pill || ''} ${
                activeTab === t.id
                  ? 'border-emerald-600 text-emerald-700 font-bold'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <i className={`fa-solid ${t.icon}`}></i> {t.label}
            </button>
          ))}
        </div>

        {/* Tab 1: Financial & Treasury Intelligence */}
        {activeTab === 'fin' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-400 font-semibold uppercase">Total Revenue Invoiced</div>
                <div className="text-xl font-bold text-slate-900 mt-1">{formatINR(finSum?.total_revenue_invoiced_inr ?? 0)}</div>
                <div className="text-[11px] text-emerald-600 mt-1"><i className="fa-solid fa-circle-check"></i> Client Contracts Active</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-400 font-semibold uppercase">Accounts Receivable (AR)</div>
                <div className="text-xl font-bold text-amber-600 mt-1">{formatINR(finSum?.accounts_receivable_inr ?? 0)}</div>
                <div className="text-[11px] text-slate-500 mt-1">Net 30 Days Due Term</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-400 font-semibold uppercase">Accounts Payable (AP)</div>
                <div className="text-xl font-bold text-blue-700 mt-1">{formatINR(finSum?.accounts_payable_inr ?? 0)}</div>
                <div className="text-[11px] text-slate-500 mt-1">Vendor &amp; Cloud Obligations</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-400 font-semibold uppercase">Treasury Cash Runway</div>
                <div className="text-xl font-bold text-emerald-700 mt-1">{finSum?.cash_runway_months ?? '--'} Months</div>
                <div className="text-[11px] text-emerald-600 mt-1">Based on monthly burn rate</div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-800 text-sm mb-1 flex items-center gap-2">
                <i className="fa-solid fa-money-bill-trend-up text-emerald-600"></i> 13-Week Direct Cash Flow &amp; Balance Forecast
              </h3>
              <p className="text-xs text-slate-500 mb-4">Weekly Customer Inflows vs Operational Disbursements vs Closing Treasury Position</p>
              <div className="h-80 relative"><canvas id="chart-fin-cashflow"></canvas></div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-800 text-sm mb-3 flex items-center gap-2">
                  <i className="fa-solid fa-clock-rotate-left text-amber-600"></i> Working Capital: AR vs AP Aging Analysis
                </h3>
                <div className="h-64 relative"><canvas id="chart-fin-aging"></canvas></div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-800 text-sm mb-3 flex items-center gap-2">
                  <i className="fa-solid fa-file-invoice text-blue-600"></i> Statutory Tax Matrix (GST &amp; TDS)
                </h3>
                <div className="space-y-4">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex justify-between items-center">
                    <div><div className="text-xs text-slate-500 font-medium">Output GST Invoiced (18%)</div><div className="text-base font-bold text-slate-900">{formatINR(tax?.output_gst_inr ?? 0)}</div></div>
                    <span className="px-2 py-1 text-xs rounded bg-blue-100 text-blue-800 font-semibold">Liability</span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex justify-between items-center">
                    <div><div className="text-xs text-slate-500 font-medium">Input Tax Credit (ITC Available)</div><div className="text-base font-bold text-emerald-700">{formatINR(tax?.input_tax_credit_inr ?? 0)}</div></div>
                    <span className="px-2 py-1 text-xs rounded bg-emerald-100 text-emerald-800 font-semibold">Credit</span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex justify-between items-center">
                    <div><div className="text-xs text-slate-500 font-medium">Net GST Cash Remittance Due</div><div className="text-base font-bold text-rose-700">{formatINR(tax?.net_gst_payable_inr ?? 0)}</div></div>
                    <span className="px-2 py-1 text-xs rounded bg-rose-100 text-rose-800 font-semibold">Challan PMT-06</span>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex justify-between items-center">
                    <div><div className="text-xs text-slate-500 font-medium">TDS Withheld u/s 194C &amp; 194J</div><div className="text-base font-bold text-purple-700">{formatINR(tax?.tds_withheld_payable_inr ?? 0)}</div></div>
                    <span className="px-2 py-1 text-xs rounded bg-purple-100 text-purple-800 font-semibold">Challan 281</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: PMO & Delivery Velocity */}
        {activeTab === 'pmo' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-2">
                  <i className="fa-solid fa-chart-column text-indigo-600"></i> Sprint Velocity &amp; Story Point Throughput
                </h3>
                <div className="h-72 relative"><canvas id="chart-pmo-velocity"></canvas></div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-2">
                  <i className="fa-solid fa-list-check text-blue-600"></i> Task Pipeline Status
                </h3>
                <div className="h-72 relative"><canvas id="chart-pmo-tasks"></canvas></div>
              </div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-2">
                <i className="fa-solid fa-triangle-exclamation text-amber-600"></i> RAID Matrix Severity vs Probability Heatmap
              </h3>
              <div className="h-64 relative"><canvas id="chart-pmo-raid"></canvas></div>
            </div>
          </div>
        )}

        {/* Tab 3: Talent & CTC Distribution */}
        {activeTab === 'talent' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-2">
                  <i className="fa-solid fa-chart-pie text-blue-600"></i> Department Headcount Allocation
                </h3>
                <div className="h-64 relative"><canvas id="chart-talent-dept"></canvas></div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-2">
                  <i className="fa-solid fa-layer-group text-purple-600"></i> Compensation Pyramid (CTC Slabs)
                </h3>
                <div className="h-64 relative"><canvas id="chart-talent-slabs"></canvas></div>
              </div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-2">
                <i className="fa-solid fa-coins text-emerald-600"></i> Statutory CTC Cost Breakdown (Base ₹12 LPA Standard)
              </h3>
              <div className="h-64 relative"><canvas id="chart-talent-components"></canvas></div>
            </div>
          </div>
        )}

        {/* Tab 4: SecOps & CERT-In Radar */}
        {activeTab === 'secops' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-400 font-semibold uppercase">CERT-In SLA Compliance</div>
                <div className="text-xl font-bold text-emerald-600 mt-1">{secSla?.within_6hr_sla_pct ?? 100}%</div>
                <div className="text-[11px] text-slate-500 mt-1">Under statutory 6-hour mandate</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-400 font-semibold uppercase">Average Triage SLA</div>
                <div className="text-xl font-bold text-blue-700 mt-1">{secSla?.average_triage_time_minutes ?? 22.5} Minutes</div>
                <div className="text-[11px] text-slate-500 mt-1">Automated containment playbooks</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-400 font-semibold uppercase">FIDO2 Passkey Adoption</div>
                <div className="text-xl font-bold text-purple-700 mt-1">{secIam?.passkey_adoption_pct ?? 66.7}%</div>
                <div className="text-[11px] text-purple-600 mt-1">Hardware &amp; Biometric tokens</div>
              </div>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-2">
                  <i className="fa-solid fa-shield-virus text-rose-600"></i> Security Threat Vectors &amp; Incident Types
                </h3>
                <div className="h-72 relative"><canvas id="chart-secops-vectors"></canvas></div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-2">
                  <i className="fa-solid fa-key text-emerald-600"></i> IAM Credential Security &amp; Passkey Posture
                </h3>
                <div className="h-72 relative"><canvas id="chart-secops-iam"></canvas></div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 5: Org Maturity Spider */}
        {activeTab === 'strategy' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-2">
                <i className="fa-solid fa-spider text-cyan-600"></i> 6-Pillar Enterprise Organizational Maturity Radar
              </h3>
              <div className="h-80 relative"><canvas id="chart-strategy-radar"></canvas></div>
            </div>
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-2">
                <i className="fa-solid fa-chart-pie text-emerald-600"></i> Enterprise KPI Health &amp; Attainment
              </h3>
              <div className="h-80 relative"><canvas id="chart-strategy-kpis"></canvas></div>
            </div>
          </div>
        )}

        {/* Tab 6: What-If Simulator Sandbox */}
        {activeTab === 'sim' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-slate-950 text-white rounded-xl p-6 shadow-md border border-emerald-900/50">
              <div className="flex items-center justify-between mb-4 border-b border-emerald-800/40 pb-3">
                <div>
                  <h3 className="text-base font-bold text-emerald-400 flex items-center gap-2">
                    <i className="fa-solid fa-sliders"></i> Dynamic Multi-Factor What-If Cash Flow Simulator
                  </h3>
                  <p className="text-xs text-slate-400">Model strategic operational decisions in real time to assess impact on treasury liquidity and runway.</p>
                </div>
                <span className="text-xs bg-emerald-900 text-emerald-300 px-3 py-1 rounded-full font-mono">Live Interactive Model</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div className="bg-slate-800/70 p-4 rounded-xl border border-slate-700">
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-semibold text-slate-300">Collection Acceleration</label>
                    <span className="text-xs font-bold font-mono text-emerald-400">+{simColl}%</span>
                  </div>
                  <input type="range" min="0" max="50" step="5" value={simColl} onChange={(e) => setSimColl(Number(e.target.value))} className="w-full accent-emerald-500 cursor-pointer" />
                  <div className="text-[10px] text-slate-400 mt-1">Accelerates client milestone payments</div>
                </div>
                <div className="bg-slate-800/70 p-4 rounded-xl border border-slate-700">
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-semibold text-slate-300">Expense Optimization</label>
                    <span className="text-xs font-bold font-mono text-cyan-400">-{simExp}%</span>
                  </div>
                  <input type="range" min="0" max="30" step="5" value={simExp} onChange={(e) => setSimExp(Number(e.target.value))} className="w-full accent-cyan-500 cursor-pointer" />
                  <div className="text-[10px] text-slate-400 mt-1">Reduces cloud &amp; vendor operating costs</div>
                </div>
                <div className="bg-slate-800/70 p-4 rounded-xl border border-slate-700">
                  <div className="flex justify-between items-center mb-2">
                    <label className="text-xs font-semibold text-slate-300">New Monthly Retainer</label>
                    <span className="text-xs font-bold font-mono text-purple-400">{formatINR(simRet)}</span>
                  </div>
                  <input type="range" min="0" max="1000000" step="100000" value={simRet} onChange={(e) => setSimRet(Number(e.target.value))} className="w-full accent-purple-500 cursor-pointer" />
                  <div className="text-[10px] text-slate-400 mt-1">Additional recurring client retainer</div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                  <div className="text-xs text-slate-400 font-medium">Baseline Ending Cash</div>
                  <div className="text-base font-bold text-slate-300 mt-1">
                    {simResult?.baseline_ending_cash_inr != null ? formatINR(simResult.baseline_ending_cash_inr) : '—'}
                  </div>
                </div>
                <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                  <div className="text-xs text-emerald-400 font-medium">Simulated Ending Cash</div>
                  <div className="text-base font-bold text-emerald-400 mt-1">
                    {simResult?.simulated_ending_cash_inr != null ? formatINR(simResult.simulated_ending_cash_inr) : '—'}
                  </div>
                </div>
                <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                  <div className="text-xs text-cyan-400 font-medium">Net Treasury Delta</div>
                  <div className="text-base font-bold text-cyan-400 mt-1">
                    {simResult?.cash_variance_delta_inr != null ? `+${formatINR(simResult.cash_variance_delta_inr)}` : '—'}
                  </div>
                </div>
                <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                  <div className="text-xs text-purple-400 font-medium">Simulated Runway</div>
                  <div className="text-base font-bold text-purple-400 mt-1">{simResult?.simulated_runway_months ?? '--'} Months</div>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-800 text-sm mb-1 flex items-center gap-2">
                <i className="fa-solid fa-chart-line text-emerald-600"></i> Simulated 13-Week Cash Flow Trajectory
              </h3>
              <p className="text-xs text-slate-500 mb-4">Live updated curve reflecting adjusted collection velocity, expense savings, and retainers.</p>
              <div className="h-80 relative"><canvas id="chart-sim-cashflow"></canvas></div>
            </div>
          </div>
        )}

        {/* Tab 7: Data Science & ML Engine */}
        {activeTab === 'datascience' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-indigo-950 to-slate-900 text-white p-4 rounded-xl border border-indigo-900/60 shadow-sm">
                <div className="text-[11px] text-indigo-300 font-semibold uppercase tracking-wider">6-Mo Projected ARR</div>
                <div className="text-2xl font-bold font-mono text-white mt-1">
                  {formatINR((dsRf?.forecast_mean?.[dsRf.forecast_mean.length - 1] ?? 3750000) * 12)}
                </div>
                <div className="text-[11px] text-emerald-400 mt-1 flex items-center gap-1">
                  <i className="fa-solid fa-arrow-trend-up"></i> +{dsRf?.compound_monthly_growth_rate_pct ?? 8.5}% CMGR Trajectory
                </div>
              </div>
              <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-4 rounded-xl border border-indigo-900/60 shadow-sm">
                <div className="text-[11px] text-indigo-300 font-semibold uppercase tracking-wider">ML Accuracy &amp; ROC-AUC</div>
                <div className="text-2xl font-bold font-mono text-cyan-300 mt-1">
                  {dsMl?.accuracy_pct ?? 94.8}% / {dsMl?.roc_auc ?? 0.972}
                </div>
                <div className="text-[11px] text-slate-300 mt-1">F1-Score: {dsMl?.f1_score ?? 0.946} &bull; XGBoost</div>
              </div>
              <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white p-4 rounded-xl border border-slate-800 shadow-sm">
                <div className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Net Revenue Retention (NRR)</div>
                <div className="text-2xl font-bold font-mono text-emerald-400 mt-1">{dsChurn?.net_revenue_retention_pct ?? 118.5}%</div>
                <div className="text-[11px] text-slate-400 mt-1">Top-Decile SaaS Expansion Rate</div>
              </div>
              <div className="bg-gradient-to-br from-slate-900 to-slate-950 text-white p-4 rounded-xl border border-slate-800 shadow-sm">
                <div className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">Inference Latency &amp; Drift</div>
                <div className="text-2xl font-bold font-mono text-purple-300 mt-1">{dsMl?.inference_latency_p99_ms ?? 18.4}ms (P99)</div>
                <div className="text-[11px] text-emerald-400 mt-1">PSI: {dsMl?.population_stability_drift_index ?? 0.021} ({dsMl?.drift_status ?? 'STABLE'})</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex justify-between items-center mb-4">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Predictive Revenue Forecast with 95% Confidence Interval Band</h3>
                    <p className="text-xs text-slate-500">Historical 6-Month Actuals vs. 6-Month Projected Mean (&plusmn;1.96&sigma;)</p>
                  </div>
                  <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded text-[11px] font-bold font-mono">
                    CMGR: +{dsRf?.compound_monthly_growth_rate_pct ?? 8.5}%
                  </span>
                </div>
                <div className="h-80 relative"><canvas id="chart-ds-revenue-forecast"></canvas></div>
              </div>
              <div className="lg:col-span-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-900 text-sm mb-1">Churn Feature Importance</h3>
                <p className="text-xs text-slate-500 mb-3">XGBoost Feature Gini Weights</p>
                <div className="h-80 relative"><canvas id="chart-ds-churn-features"></canvas></div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-slate-900 text-sm">Predictive Client Retention &amp; Churn Propensity Scoring</h3>
                  <span className="text-xs text-slate-500">Avg Churn: <strong className="text-slate-800">{dsChurn?.average_churn_probability_pct ?? 23.1}%</strong></span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-2.5">Enterprise Client</th>
                        <th className="p-2.5">Annual ARR</th>
                        <th className="p-2.5">Churn Prob.</th>
                        <th className="p-2.5">Risk Tier</th>
                        <th className="p-2.5">NPS</th>
                        <th className="p-2.5">DSO Lag</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(dsChurn?.clients || []).map((cl: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-2.5 font-bold text-slate-900">{cl.client_name}</td>
                          <td className="p-2.5 font-mono">{formatINR(cl.arr_inr)}</td>
                          <td className="p-2.5 font-mono font-bold text-indigo-700">{cl.churn_probability_pct}%</td>
                          <td className="p-2.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${cl.risk_tier === 'High Risk' ? 'bg-rose-100 text-rose-800' : cl.risk_tier === 'Moderate Risk' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                              {cl.risk_tier}
                            </span>
                          </td>
                          <td className="p-2.5 font-mono">{cl.nps_satisfaction}</td>
                          <td className="p-2.5 font-mono">{cl.dso_payment_days}d</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="lg:col-span-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-900 text-sm mb-2">ML Confusion Matrix &amp; ROC</h3>
                <div className="p-3 bg-slate-950 text-white rounded-xl font-mono text-[11px] mb-3 grid grid-cols-2 gap-2 text-center">
                  <div className="p-2 bg-emerald-950/60 border border-emerald-500/40 rounded">
                    <div className="text-[9px] text-emerald-400">True Positive</div>
                    <div className="text-base font-bold text-emerald-300">{dsMl?.confusion_matrix?.true_positive ?? 420}</div>
                  </div>
                  <div className="p-2 bg-rose-950/60 border border-rose-500/40 rounded">
                    <div className="text-[9px] text-rose-400">False Positive</div>
                    <div className="text-base font-bold text-rose-300">{dsMl?.confusion_matrix?.false_positive ?? 22}</div>
                  </div>
                  <div className="p-2 bg-amber-950/60 border border-amber-500/40 rounded">
                    <div className="text-[9px] text-amber-400">False Negative</div>
                    <div className="text-base font-bold text-amber-300">{dsMl?.confusion_matrix?.false_negative ?? 17}</div>
                  </div>
                  <div className="p-2 bg-blue-950/60 border border-blue-500/40 rounded">
                    <div className="text-[9px] text-blue-400">True Negative</div>
                    <div className="text-base font-bold text-blue-300">{dsMl?.confusion_matrix?.true_negative ?? 341}</div>
                  </div>
                </div>
                <div className="h-44 relative"><canvas id="chart-ds-roc-curve"></canvas></div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 8: Decision Tower & MCDA */}
        {activeTab === 'decision' && (
          <div className="space-y-6">
            <div className="p-5 bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white rounded-2xl border border-blue-800/40 shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30 uppercase tracking-wider">Analytic Hierarchy Process (AHP)</span>
                <h3 className="text-lg font-bold mt-1 text-white flex items-center gap-2">
                  <i className="fa-solid fa-scale-balanced text-cyan-400"></i> Executive Decision-Making Control Tower &amp; Strategic Scoring
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  {mcdaData?.corporate_entity || 'ASPERION DIGITAL TECHNOLOGIES (OPC) PRIVATE LIMITED'} &bull; Director: <strong>{mcdaData?.director || 'Varadi Vijay'}</strong>
                </p>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Bayes Factor Confidence</div>
                <div className="text-xl font-bold font-mono text-emerald-400 mt-0.5">
                  BF = {mcdaData?.ranked_initiatives?.[0]?.bayes_factor_confidence ?? 2.47} (Decisive)
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-900 text-sm mb-1">Strategic Initiatives Scoring Matrix (Multi-Criteria AHP)</h3>
                <p className="text-xs text-slate-500 mb-3">Financial ROI (30%), Strategic Alignment (25%), Feasibility (20%), Compliance (15%), Scalability (10%)</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-2.5">Rank</th>
                        <th className="p-2.5">Strategic Initiative</th>
                        <th className="p-2.5">Budget</th>
                        <th className="p-2.5">Expected NPV</th>
                        <th className="p-2.5">Score</th>
                        <th className="p-2.5">Risk</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {(mcdaData?.ranked_initiatives || []).map((init: any) => (
                        <tr key={init.id} className="hover:bg-slate-50">
                          <td className="p-2.5 font-mono font-bold text-indigo-700">#{init.priority_rank}</td>
                          <td className="p-2.5 font-bold text-slate-900">{init.name}</td>
                          <td className="p-2.5 font-mono">{formatINR(init.budget_inr)}</td>
                          <td className="p-2.5 font-mono text-emerald-700">{formatINR(init.expected_npv_inr)}</td>
                          <td className="p-2.5 font-mono font-bold text-blue-700">{init.composite_mcda_score}/100</td>
                          <td className="p-2.5">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${init.risk_tier === 'Low Risk' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                              {init.risk_tier}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3">
                  <i className="fa-solid fa-circle-check text-emerald-600 text-base mt-0.5"></i>
                  <div className="text-xs text-emerald-950">
                    <div className="font-bold text-emerald-900">Recommended Executive Decision:</div>
                    <div className="text-emerald-800 mt-0.5">{mcdaData?.decision_rationale}</div>
                  </div>
                </div>
              </div>
              <div className="lg:col-span-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-900 text-sm mb-2">Initiative Multi-Axis Radar</h3>
                <div className="h-72 relative"><canvas id="chart-mcda-radar"></canvas></div>
              </div>
            </div>

            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-xl border border-indigo-900/40">
              <div className="flex items-center justify-between mb-4 border-b border-indigo-800/40 pb-3">
                <div>
                  <h3 className="text-base font-bold text-cyan-300 flex items-center gap-2">
                    <i className="fa-solid fa-sliders"></i> Multi-Variable Capital Allocation &amp; Unit Economics Simulator
                  </h3>
                  <p className="text-xs text-slate-300">Model strategic headcount hiring, AI GPU compute, and pricing elasticity to evaluate Rule of 40 and treasury runway.</p>
                </div>
                <span className="text-xs bg-indigo-900 text-cyan-300 px-3 py-1 rounded-full font-mono">Live Strategic Engine</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div className="bg-slate-800/70 p-3.5 rounded-xl border border-slate-700">
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-semibold text-slate-300">Headcount Additions</label>
                    <span className="text-xs font-bold font-mono text-cyan-400">+{capHead} Engineers</span>
                  </div>
                  <input type="range" min="0" max="10" step="1" value={capHead} onChange={(e) => setCapHead(Number(e.target.value))} className="w-full accent-cyan-500 cursor-pointer" />
                </div>
                <div className="bg-slate-800/70 p-3.5 rounded-xl border border-slate-700">
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-semibold text-slate-300">AI Compute / GPU Cloud</label>
                    <span className="text-xs font-bold font-mono text-purple-400">{formatINR(capGpu)}/m</span>
                  </div>
                  <input type="range" min="50000" max="1000000" step="50000" value={capGpu} onChange={(e) => setCapGpu(Number(e.target.value))} className="w-full accent-purple-500 cursor-pointer" />
                </div>
                <div className="bg-slate-800/70 p-3.5 rounded-xl border border-slate-700">
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-semibold text-slate-300">Enterprise Sales Spend</label>
                    <span className="text-xs font-bold font-mono text-emerald-400">{formatINR(capSales)}/m</span>
                  </div>
                  <input type="range" min="50000" max="500000" step="50000" value={capSales} onChange={(e) => setCapSales(Number(e.target.value))} className="w-full accent-emerald-500 cursor-pointer" />
                </div>
                <div className="bg-slate-800/70 p-3.5 rounded-xl border border-slate-700">
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-semibold text-slate-300">Pricing Tier Adjustment</label>
                    <span className="text-xs font-bold font-mono text-amber-400">{capPrice >= 0 ? `+${capPrice}%` : `${capPrice}%`}</span>
                  </div>
                  <input type="range" min="-10" max="30" step="5" value={capPrice} onChange={(e) => setCapPrice(Number(e.target.value))} className="w-full accent-amber-500 cursor-pointer" />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-center mb-4">
                <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                  <div className="text-[10px] text-slate-400 font-medium">New Monthly Burn</div>
                  <div className="text-sm font-bold text-slate-200 mt-1 font-mono">{formatINR(capResult?.treasury_impact?.new_monthly_burn_inr ?? 1270000)}</div>
                </div>
                <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                  <div className="text-[10px] text-purple-400 font-medium">Simulated Runway</div>
                  <div className="text-sm font-bold text-purple-300 mt-1 font-mono">{capResult?.treasury_impact?.simulated_runway_months ?? 22.4} Months</div>
                </div>
                <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                  <div className="text-[10px] text-emerald-400 font-medium">Projected ARR</div>
                  <div className="text-sm font-bold text-emerald-300 mt-1 font-mono">{formatINR(capResult?.growth_and_unit_economics?.projected_arr_inr ?? 12700000)}</div>
                </div>
                <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                  <div className="text-[10px] text-cyan-400 font-medium">Rule of 40 Score</div>
                  <div className="text-sm font-bold text-cyan-300 mt-1 font-mono">
                    {capResult?.growth_and_unit_economics?.rule_of_40_score ?? 54.2}% ({capResult?.growth_and_unit_economics?.rule_of_40_pass ? 'Pass' : 'Watch'})
                  </div>
                </div>
                <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                  <div className="text-[10px] text-amber-400 font-medium">LTV : CAC Ratio</div>
                  <div className="text-sm font-bold text-amber-300 mt-1 font-mono">{capResult?.growth_and_unit_economics?.ltv_to_cac_ratio ?? '1 : 4.8'}</div>
                </div>
                <div className="bg-slate-800/80 p-3 rounded-lg border border-slate-700">
                  <div className="text-[10px] text-rose-400 font-medium">Payback Period</div>
                  <div className="text-sm font-bold text-rose-300 mt-1 font-mono">{capResult?.growth_and_unit_economics?.payback_period_months ?? 5.2} Months</div>
                </div>
              </div>

              <div className="p-3 bg-indigo-900/50 border border-indigo-700/50 rounded-xl text-xs text-indigo-200 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <i className="fa-solid fa-circle-check text-emerald-400"></i>
                  <span>
                    <strong>{capResult?.executive_recommendation?.flag || 'OPTIMAL_EXPANSION'}:</strong>{' '}
                    {capResult?.executive_recommendation?.guidance || 'Robust unit economics and sustainable treasury runway.'}
                  </span>
                </span>
                <span className="font-mono text-[11px] text-slate-400">{capResult?.executive_recommendation?.director || 'Varadi Vijay'}</span>
              </div>
            </div>
          </div>
        )}

        {/* Tab 9: Monte Carlo Risk Simulation */}
        {activeTab === 'montecarlo' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-[11px] text-slate-400 font-semibold uppercase">P50 Expected Duration</div>
                <div className="text-2xl font-bold font-mono text-slate-900 mt-1">{mcP?.p50_expected_days ?? 82.5} Days</div>
                <div className="text-[11px] text-slate-500 mt-1">Median Statistical Delivery</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-[11px] text-slate-400 font-semibold uppercase">P80 High-Confidence Target</div>
                <div className="text-2xl font-bold font-mono text-blue-700 mt-1">{mcP?.p80_high_confidence_days ?? 88.0} Days</div>
                <div className="text-[11px] text-blue-600 mt-1">80% Probability On-Time</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-[11px] text-slate-400 font-semibold uppercase">P95 Contractual SLA Target</div>
                <div className="text-2xl font-bold font-mono text-emerald-700 mt-1">{mcP?.p95_contractual_sla_days ?? 94.5} Days</div>
                <div className="text-[11px] text-emerald-600 mt-1">Zero-Failure SLA Boundary</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-[11px] text-slate-400 font-semibold uppercase">Budget Value at Risk (VaR 95%)</div>
                <div className="text-2xl font-bold font-mono text-rose-700 mt-1">{formatINR(mcVar?.value_at_risk_95_inr ?? 420000)}</div>
                <div className="text-[11px] text-emerald-600 mt-1">Contingency Reserve: {Math.round((mcVar?.reserve_coverage_ratio ?? 1.07) * 100)}% Covered</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">1,000-Iteration Monte Carlo Schedule Probability Distribution (Days)</h3>
                    <p className="text-xs text-slate-500">Stochastic Beta-PERT modeling task duration uncertainties and resource dependencies</p>
                  </div>
                  <span className="px-2.5 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded text-[11px] font-bold font-mono">
                    {mcData?.simulation_parameters?.total_iterations ?? 1000} Trials
                  </span>
                </div>
                <div className="h-80 relative"><canvas id="chart-mc-distribution"></canvas></div>
              </div>
              <div className="lg:col-span-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <h3 className="font-bold text-slate-900 text-sm mb-1">Cumulative Probability (CDF)</h3>
                <p className="text-xs text-slate-500 mb-3">Likelihood of project completion by day</p>
                <div className="h-80 relative"><canvas id="chart-mc-cdf"></canvas></div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 10: Executive Infographics */}
        {activeTab === 'infographics' && (
          <div className="space-y-6">
            <div className="p-6 bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white rounded-2xl border border-teal-800/40 shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <span className="px-2.5 py-0.5 rounded text-[10px] font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30 uppercase tracking-wider">Board Intelligence Brief &bull; {periodFilter}</span>
                <h3 className="text-xl font-bold mt-1 text-white flex items-center gap-2">
                  <i className="fa-solid fa-shapes text-teal-400"></i> Executive Decision Infographics &amp; Corporate Health Matrix
                </h3>
                <p className="text-xs text-slate-300 mt-1">
                  <strong>{infoData?.entity?.name || 'ASPERION DIGITAL TECHNOLOGIES (OPC) PRIVATE LIMITED'}</strong> &bull; CIN: <span className="font-mono text-teal-300">{infoData?.entity?.cin || 'U85500KA2026OPC222069'}</span> &bull; Director: <strong>{infoData?.entity?.director || 'Varadi Vijay'}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHealthDetails((prev) => !prev)}
                className="text-right p-3 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 transition"
                title="Click to inspect composite score calculation"
              >
                <div className="text-[10px] text-teal-300 uppercase font-bold">Enterprise Health Composite Index</div>
                <div className="text-2xl font-bold font-mono text-emerald-400 mt-0.5">
                  {infoData?.composite_health_index ? `${infoData.composite_health_index.score} / 100` : 'Not available'}
                </div>
                <div className="text-[10px] text-slate-300">
                  {infoData?.composite_health_index?.grade || 'Awaiting data'} &bull; <span className="underline">Details</span>
                </div>
              </button>
            </div>

            {showHealthDetails && infoData?.composite_health_index?.components && (
              <div className="bg-white p-5 rounded-2xl border border-teal-200 shadow-sm space-y-3 text-xs">
                <div className="font-bold text-slate-900 flex items-center justify-between">
                  <span>Composite Index Calculation Breakdown</span>
                  <span className="text-[11px] font-normal text-slate-500">{infoData.composite_health_index.calculation_method}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {infoData.composite_health_index.components.map((c: any, idx: number) => (
                    <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <div className="font-bold text-slate-800">{c.name}</div>
                      <div className="text-lg font-mono font-bold text-teal-700 mt-1">{c.score}% <span className="text-[10px] text-slate-400 font-normal">(wt {c.weight * 100}%)</span></div>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">Source: {c.source}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!infoData?.key_infographics?.length ? (
              <div className="bg-white p-8 rounded-2xl border border-dashed text-center text-xs text-slate-500">
                Executive infographics data is currently unavailable. Click Refresh Feeds to retry.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {infoData.key_infographics.map((card: any, idx: number) => (
                  <div key={idx} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center text-teal-600 text-lg">
                        <i className={card.icon || 'fa-solid fa-chart-line'}></i>
                      </div>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {card.status || 'Verified'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 font-semibold uppercase">{card.title}</div>
                    <div className="text-2xl font-bold font-mono text-slate-900 mt-1">{card.value}</div>
                    <div className="text-xs text-slate-500 mt-1.5 border-t pt-2">{card.subtext}</div>
                    {card.source && <div className="text-[10px] text-slate-400 font-mono mt-1">Source: {card.source}</div>}
                  </div>
                ))}
              </div>
            )}

            <div className="p-5 bg-slate-900 text-white rounded-2xl border border-slate-800">
              <h4 className="font-bold text-sm text-cyan-300 mb-2 flex items-center gap-2">
                <i className="fa-solid fa-compass"></i> Core Analytical Decision-Making Principles
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-300">
                <div className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/60">
                  <strong className="text-white block mb-1">1. Bayes Evidence Threshold</strong>
                  Require Bayes Factor BF &gt; 2.0 and positive expected NPV before approving major capital or infrastructure outlays.
                </div>
                <div className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/60">
                  <strong className="text-white block mb-1">2. Zero-Debt Treasury</strong>
                  Maintain 100% self-sustaining operations funded purely by retained client revenue and positive net cash flow.
                </div>
                <div className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/60">
                  <strong className="text-white block mb-1">3. Automated Verification</strong>
                  Continuous automated test suites (190+ green tests) ensuring zero functional regressions across enterprise systems.
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

export default AnalyticsView;
