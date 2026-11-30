import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { formatINR, formatDate } from '../utils/formatters';

interface StrategySummary {
  strategic_functions_count: number;
  executive_decisions_logged: number;
  active_roadmap_milestones: number;
  kpis: { health_score_pct: number };
}

interface KPIItem {
  id: number;
  kpi_code: string;
  category: string;
  name: string;
  target_value: number;
  actual_value: number;
  unit: string;
  variance: number;
  variance_pct: number;
  status: string;
  owner: string;
}

interface StrategicFunction {
  id: number;
  function_name: string;
  function_owner: string;
  core_capabilities: string;
  key_documents?: string;
  review_cadence: string;
  maturity_level: string;
}

interface CapabilityCapacity {
  id: number;
  capability_name: string;
  current_capacity: string;
  target_capacity: string;
  primary_constraint: string;
  people_requirement?: string;
  priority: string;
}

interface StrategicThought {
  id: number;
  date_recorded: string;
  entry_type: string;
  title: string;
  author: string;
  decision_rationale: string;
  tags: string;
  status: string;
}

interface RoadmapItem {
  id: number;
  workstream: string;
  action_item: string;
  owner: string;
  start_date: string;
  due_date: string;
  progress_pct: number;
  status: string;
}

export const StrategyView: React.FC = () => {
  const [summary, setSummary] = useState<StrategySummary | null>(null);
  const [kpis, setKpis] = useState<KPIItem[]>([]);
  const [functions, setFunctions] = useState<StrategicFunction[]>([]);
  const [capabilities, setCapabilities] = useState<CapabilityCapacity[]>([]);
  const [thoughts, setThoughts] = useState<StrategicThought[]>([]);
  const [roadmap, setRoadmap] = useState<RoadmapItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [thoughtModalOpen, setThoughtModalOpen] = useState(false);
  const [savingThought, setSavingThought] = useState(false);
  const [thoughtForm, setThoughtForm] = useState({
    entry_type: 'Strategic Thesis',
    author: 'Varadi Vijay (Sole Director)',
    title: '',
    context_background: '',
    decision_rationale: '',
    tags: 'Strategy, OPC',
  });

  const [kpiModalOpen, setKpiModalOpen] = useState(false);
  const [savingKpi, setSavingKpi] = useState(false);
  const [kpiForm, setKpiForm] = useState({
    kpi_code: '',
    category: 'Financial',
    name: '',
    target_value: '',
    actual_value: '',
    unit: 'INR',
    period: 'FY 2026-27',
    owner: 'Varadi Vijay',
  });

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, fnRes, capRes, kpiRes, thRes, rdRes] = await Promise.all([
        axios.get<StrategySummary>('/api/v1/strategy/summary'),
        axios.get<StrategicFunction[]>('/api/v1/strategy/functions'),
        axios.get<CapabilityCapacity[]>('/api/v1/strategy/capabilities'),
        axios.get<KPIItem[]>('/api/v1/strategy/kpis'),
        axios.get<StrategicThought[]>('/api/v1/strategy/thoughts-decisions'),
        axios.get<RoadmapItem[]>('/api/v1/strategy/roadmap'),
      ]);
      setSummary(sumRes.data || null);
      setFunctions(Array.isArray(fnRes.data) ? fnRes.data : []);
      setCapabilities(Array.isArray(capRes.data) ? capRes.data : []);
      setKpis(Array.isArray(kpiRes.data) ? kpiRes.data : []);
      setThoughts(Array.isArray(thRes.data) ? thRes.data : []);
      setRoadmap(Array.isArray(rdRes.data) ? rdRes.data : []);
    } catch (err: any) {
      console.error('Error loading strategy:', err);
      setError(err?.response?.data?.detail || 'Failed to load Strategy & KPIs data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateThought = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingThought(true);
    try {
      await axios.post('/api/v1/strategy/thoughts-decisions', {
        ...thoughtForm,
        status: 'Approved',
      });
      setThoughtModalOpen(false);
      setThoughtForm({
        entry_type: 'Strategic Thesis',
        author: 'Varadi Vijay (Sole Director)',
        title: '',
        context_background: '',
        decision_rationale: '',
        tags: 'Strategy, OPC',
      });
      showFeedback('success', 'Strategic decision successfully recorded!');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to save strategic decision.');
    } finally {
      setSavingThought(false);
    }
  };

  const handleCreateKPI = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(kpiForm.target_value) || 0;
    const actual = parseFloat(kpiForm.actual_value) || 0;
    setSavingKpi(true);
    try {
      await axios.post('/api/v1/strategy/kpis', {
        kpi_code: kpiForm.kpi_code,
        category: kpiForm.category,
        name: kpiForm.name,
        target_value: target,
        actual_value: actual,
        unit: kpiForm.unit,
        period: kpiForm.period,
        owner: kpiForm.owner,
        status: actual >= target ? 'Achieved' : 'On Track',
      });
      setKpiModalOpen(false);
      setKpiForm({
        kpi_code: '',
        category: 'Financial',
        name: '',
        target_value: '',
        actual_value: '',
        unit: 'INR',
        period: 'FY 2026-27',
        owner: 'Varadi Vijay',
      });
      showFeedback('success', 'KPI Metric successfully registered!');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to create KPI.');
    } finally {
      setSavingKpi(false);
    }
  };

  return (
    <div className="w-full">
      <section id="view-strategy" className="module-view space-y-6">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${feedback.type === 'success'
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

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <i className="fa-solid fa-chess text-cyan-600" /> Corporate Strategy, Function Matrix &amp; Dynamic KPIs
            </h2>
            <p className="text-sm text-slate-500">
              Operating function maturity, capacity planning, executive decision journal, and real-time enterprise KPIs.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setThoughtModalOpen(true)}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-lg transition shadow flex items-center gap-1.5"
            >
              <i className="fa-solid fa-lightbulb" /> Log Thought / Decision
            </button>
            <button
              onClick={() => setKpiModalOpen(true)}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-lg transition shadow flex items-center gap-1.5"
            >
              <i className="fa-solid fa-plus" /> Add New KPI
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadData} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">
              Retry
            </button>
          </div>
        )}

        {/* Strategy Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold uppercase text-slate-400 mb-1">Operating Functions</div>
            <div className="text-2xl font-bold text-slate-900">
              {loading ? '...' : summary?.strategic_functions_count ?? 0}
            </div>
            <div className="text-xs text-blue-600 mt-2 font-medium">Mapped to ISO 9001 Cadence</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold uppercase text-slate-400 mb-1">KPI Health Score</div>
            <div className="text-2xl font-bold text-emerald-600">
              {loading ? '...' : `${summary?.kpis?.health_score_pct ?? 100}%`}
            </div>
            <div className="text-xs text-slate-500 mt-2">Metrics On Track / Achieved</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold uppercase text-slate-400 mb-1">Executive Decisions Logged</div>
            <div className="text-2xl font-bold text-purple-700">
              {loading ? '...' : summary?.executive_decisions_logged ?? 0}
            </div>
            <div className="text-xs text-slate-500 mt-2">Sole Director Governance</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold uppercase text-slate-400 mb-1">Active Roadmap Milestones</div>
            <div className="text-2xl font-bold text-amber-600">
              {loading ? '...' : summary?.active_roadmap_milestones ?? 0}
            </div>
            <div className="text-xs text-slate-500 mt-2">Execution Workstreams</div>
          </div>
        </div>

        {/* Dynamic Enterprise KPIs Table */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <i className="fa-solid fa-chart-line text-emerald-600" /> Enterprise Performance KPI Dashboard (Real-Time Metrics)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                <tr>
                  <th className="p-3">KPI Code</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Metric Name</th>
                  <th className="p-3">Target</th>
                  <th className="p-3">Actual Value</th>
                  <th className="p-3">Variance</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Owner</th>
                </tr>
              </thead>
              <tbody>
                {kpis.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-slate-400 text-xs">
                      {loading ? 'Loading KPIs...' : 'No KPIs registered.'}
                    </td>
                  </tr>
                ) : (
                  kpis.map((k) => {
                    const badgeClass =
                      k.status === 'Achieved'
                        ? 'bg-emerald-100 text-emerald-800 font-bold'
                        : k.status === 'On Track'
                          ? 'bg-blue-100 text-blue-800 font-bold'
                          : k.status === 'At Risk'
                            ? 'bg-amber-100 text-amber-800 font-bold'
                            : k.status === 'Critical'
                              ? 'bg-red-100 text-red-800 font-bold'
                              : 'bg-slate-100 text-slate-700';

                    const targetFormatted = k.unit === 'INR' ? formatINR(k.target_value) : `${k.target_value} ${k.unit}`;
                    const actualFormatted = k.unit === 'INR' ? formatINR(k.actual_value) : `${k.actual_value} ${k.unit}`;

                    return (
                      <tr key={k.id || k.kpi_code} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                        <td className="p-3 font-mono font-bold text-blue-800">{k.kpi_code}</td>
                        <td className="p-3 font-semibold text-slate-600">{k.category}</td>
                        <td className="p-3 font-medium text-slate-900">{k.name}</td>
                        <td className="p-3 font-semibold text-slate-700">{targetFormatted}</td>
                        <td className="p-3 font-bold text-emerald-700">{actualFormatted}</td>
                        <td className={`p-3 font-medium ${k.variance >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                          {k.variance > 0 ? '+' : ''}
                          {k.variance} ({k.variance_pct > 0 ? '+' : ''}
                          {k.variance_pct}%)
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-xs ${badgeClass}`}>{k.status}</span>
                        </td>
                        <td className="p-3 text-slate-500">{k.owner}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Operating Functions & Capability Maturity Matrix */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <i className="fa-solid fa-sitemap text-blue-600" /> Operating Functions &amp; Capability Maturity Matrix (L0-L4)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                <tr>
                  <th className="p-3">Operating Function</th>
                  <th className="p-3">Function Owner</th>
                  <th className="p-3">Core Capabilities</th>
                  <th className="p-3">Key Document Reference</th>
                  <th className="p-3">Cadence</th>
                  <th className="p-3">Maturity</th>
                </tr>
              </thead>
              <tbody>
                {functions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-400 text-xs">
                      {loading ? 'Loading operating functions...' : 'No operating functions found.'}
                    </td>
                  </tr>
                ) : (
                  functions.map((f) => (
                    <tr key={f.id || f.function_name} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                      <td className="p-3 font-bold text-slate-900">{f.function_name}</td>
                      <td className="p-3 text-slate-700 font-medium">{f.function_owner}</td>
                      <td className="p-3 text-slate-600">{f.core_capabilities}</td>
                      <td className="p-3 text-blue-700 font-medium">{f.key_documents || '-'}</td>
                      <td className="p-3 text-slate-500">{f.review_cadence}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 font-bold border border-blue-200">
                          {f.maturity_level}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Capability Capacity Constraints */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <i className="fa-solid fa-gauge-high text-amber-600" /> Capability Capacity &amp; Bottleneck Analysis
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                <tr>
                  <th className="p-3">Capability</th>
                  <th className="p-3">Current Capacity</th>
                  <th className="p-3">Target Capacity</th>
                  <th className="p-3">Primary Constraint</th>
                  <th className="p-3">People Requirement</th>
                  <th className="p-3">Priority</th>
                </tr>
              </thead>
              <tbody>
                {capabilities.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-400 text-xs">
                      {loading ? 'Loading capacity analysis...' : 'No capability constraints recorded.'}
                    </td>
                  </tr>
                ) : (
                  capabilities.map((c) => (
                    <tr key={c.id || c.capability_name} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                      <td className="p-3 font-bold text-slate-800">{c.capability_name}</td>
                      <td className="p-3 text-slate-600 font-mono">{c.current_capacity}</td>
                      <td className="p-3 text-emerald-700 font-mono font-bold">{c.target_capacity}</td>
                      <td className="p-3 text-amber-700">{c.primary_constraint}</td>
                      <td className="p-3 text-slate-600">{c.people_requirement || '-'}</td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded font-bold ${c.priority === 'Critical' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                            }`}
                        >
                          {c.priority}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Executive Decision Log */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <i className="fa-solid fa-brain text-purple-600" /> Executive Decision Log &amp; Strategic Founder Theses
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                <tr>
                  <th className="p-3">Date</th>
                  <th className="p-3">Entry Type</th>
                  <th className="p-3">Title / Strategic Initiative</th>
                  <th className="p-3">Author</th>
                  <th className="p-3">Decision Rationale &amp; Thesis</th>
                  <th className="p-3">Tags</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {thoughts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-400 text-xs">
                      {loading ? 'Loading decision log...' : 'No strategic decisions logged.'}
                    </td>
                  </tr>
                ) : (
                  thoughts.map((t) => (
                    <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                      <td className="p-3 font-mono text-slate-500">{formatDate(t.date_recorded)}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-800 font-semibold border border-purple-200">
                          {t.entry_type}
                        </span>
                      </td>
                      <td className="p-3 font-bold text-slate-900">{t.title}</td>
                      <td className="p-3 text-slate-700">{t.author}</td>
                      <td className="p-3 text-slate-600 max-w-xs">{t.decision_rationale}</td>
                      <td className="p-3">
                        <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{t.tags}</span>
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                          {t.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Strategic Implementation Roadmap */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <i className="fa-solid fa-road text-cyan-600" /> Strategic Implementation Roadmap
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                <tr>
                  <th className="p-3">Workstream</th>
                  <th className="p-3">Action Item</th>
                  <th className="p-3">Owner</th>
                  <th className="p-3">Timeline</th>
                  <th className="p-3">Progress</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {roadmap.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-slate-400 text-xs">
                      {loading ? 'Loading roadmap...' : 'No roadmap milestones found.'}
                    </td>
                  </tr>
                ) : (
                  roadmap.map((r) => (
                    <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                      <td className="p-3 font-semibold text-blue-800">{r.workstream}</td>
                      <td className="p-3 font-medium text-slate-900">{r.action_item}</td>
                      <td className="p-3 text-slate-600">{r.owner}</td>
                      <td className="p-3 text-slate-500">
                        {formatDate(r.start_date)} to {formatDate(r.due_date)}
                      </td>
                      <td className="p-3">
                        <div className="w-24 bg-slate-200 rounded-full h-2 overflow-hidden inline-block mr-2 align-middle">
                          <div className="bg-blue-600 h-2 rounded-full" style={{ width: `${r.progress_pct}%` }} />
                        </div>
                        <span className="font-bold text-slate-700">{r.progress_pct}%</span>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded font-medium ${r.status === 'Complete' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-50 text-blue-700'
                            }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Modal: Log Thought / Decision */}
      {thoughtModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateThought}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden"
          >
            <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-lightbulb text-indigo-600" /> Record Strategic Thought or Decision
              </h3>
              <button type="button" onClick={() => setThoughtModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Entry Type</label>
                  <select
                    value={thoughtForm.entry_type}
                    onChange={(e) => setThoughtForm({ ...thoughtForm, entry_type: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="Strategic Thesis">Strategic Thesis</option>
                    <option value="Board Decision">Board Decision</option>
                    <option value="Architecture Call">Architecture Call</option>
                    <option value="Risk Mitigation">Risk Mitigation</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Author / Lead</label>
                  <input
                    value={thoughtForm.author}
                    onChange={(e) => setThoughtForm({ ...thoughtForm, author: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Title / Strategic Initiative *</label>
                <input
                  required
                  value={thoughtForm.title}
                  onChange={(e) => setThoughtForm({ ...thoughtForm, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Context / Background *</label>
                <textarea
                  required
                  rows={2}
                  value={thoughtForm.context_background}
                  onChange={(e) => setThoughtForm({ ...thoughtForm, context_background: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Decision Rationale *</label>
                <textarea
                  required
                  rows={3}
                  value={thoughtForm.decision_rationale}
                  onChange={(e) => setThoughtForm({ ...thoughtForm, decision_rationale: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Tags</label>
                <input
                  value={thoughtForm.tags}
                  onChange={(e) => setThoughtForm({ ...thoughtForm, tags: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setThoughtModalOpen(false)}
                className="px-4 py-1.5 text-slate-600 hover:bg-slate-200 rounded-lg text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingThought}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold"
              >
                {savingThought ? 'Saving...' : 'Save Strategic Entry'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add New KPI */}
      {kpiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateKPI}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden"
          >
            <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-chart-line text-emerald-600" /> Add Enterprise KPI Metric
              </h3>
              <button type="button" onClick={() => setKpiModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">KPI Code *</label>
                  <input
                    required
                    value={kpiForm.kpi_code}
                    onChange={(e) => setKpiForm({ ...kpiForm, kpi_code: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    placeholder="e.g. KPI-GRW-03"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={kpiForm.category}
                    onChange={(e) => setKpiForm({ ...kpiForm, category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="Growth">Growth</option>
                    <option value="Financial">Financial</option>
                    <option value="Delivery">Delivery</option>
                    <option value="Compliance">Compliance</option>
                    <option value="Operations">Operations</option>
                    <option value="Customer">Customer</option>
                    <option value="Learning & Growth">Learning &amp; Growth</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">KPI Metric Name *</label>
                <input
                  required
                  value={kpiForm.name}
                  onChange={(e) => setKpiForm({ ...kpiForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  placeholder="e.g. Data Harbor Coverage %"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Value *</label>
                  <input
                    required
                    type="number"
                    step="any"
                    value={kpiForm.target_value}
                    onChange={(e) => setKpiForm({ ...kpiForm, target_value: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    placeholder="100"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Actual Value *</label>
                  <input
                    required
                    type="number"
                    step="any"
                    value={kpiForm.actual_value}
                    onChange={(e) => setKpiForm({ ...kpiForm, actual_value: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    placeholder="95"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Unit</label>
                  <select
                    value={kpiForm.unit}
                    onChange={(e) => setKpiForm({ ...kpiForm, unit: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="%">%</option>
                    <option value="INR">INR</option>
                    <option value="Days">Days</option>
                    <option value="Hrs">Hrs</option>
                    <option value="Count">Count</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Period</label>
                  <input
                    value={kpiForm.period}
                    onChange={(e) => setKpiForm({ ...kpiForm, period: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    placeholder="FY 2026-27"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Owner</label>
                  <input
                    value={kpiForm.owner}
                    onChange={(e) => setKpiForm({ ...kpiForm, owner: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    placeholder="Function Lead"
                  />
                </div>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setKpiModalOpen(false)}
                className="px-4 py-1.5 text-slate-600 hover:bg-slate-200 rounded-lg text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingKpi}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold"
              >
                {savingKpi ? 'Saving...' : 'Save KPI'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default StrategyView;
