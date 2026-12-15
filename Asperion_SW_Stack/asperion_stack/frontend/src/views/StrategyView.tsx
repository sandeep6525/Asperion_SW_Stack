import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { formatINR, formatDate } from '../utils/formatters';

interface StrategyViewProps {
  persona?: string;
}

interface StrategySummary {
  strategic_functions_count: number;
  executive_decisions_logged: number;
  active_roadmap_milestones: number;
  total_roadmap_milestones?: number;
  kpis: {
    total: number;
    on_track_or_achieved: number;
    health_score_pct: number | null;
  };
}

interface KPIItem {
  id: number;
  kpi_code: string;
  category: string;
  name: string;
  target_value: number;
  actual_value: number;
  unit: string;
  period: string;
  variance: number;
  variance_pct: number;
  status: string;
  owner: string;
  notes?: string;
}

interface StrategicFunction {
  id: number;
  function_name: string;
  function_owner: string;
  core_capabilities: string;
  key_documents?: string;
  core_registers?: string;
  review_cadence: string;
  maturity_level: string;
  status?: string;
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
  context_background: string;
  decision_rationale: string;
  evidence_or_artifact_link?: string;
  tags: string;
  status: string;
}

interface RoadmapItem {
  id: number;
  workstream: string;
  action_item: string;
  priority?: string;
  owner: string;
  start_date: string;
  due_date: string;
  progress_pct: number;
  status: string;
  notes?: string;
}

interface AuditLogEntry {
  id: number;
  actor_name: string;
  actor_role: string;
  action: string;
  target: string;
  details: string;
  created_at: string;
}

const MATURITY_DEFINITIONS: Record<string, string> = {
  L0: 'L0 - Ad-hoc: Unstructured, reactive execution without documented controls.',
  L1: 'L1 - Initial: Basic awareness and repeatable intent; partial documentation.',
  L2: 'L2 - Managed: Documented SOPs, assigned owners, and periodic review cadence.',
  L3: 'L3 - Defined: Standardized cross-functional governance and KPI telemetry.',
  L4: 'L4 - Optimized: Continuous automated telemetry, self-healing, and ISO-verified.',
};

const LOWER_IS_BETTER_UNITS = new Set(['ms', 's', 'sec', 'hours', 'hrs', 'days', 'incidents', 'defects']);

function personaToEmail(persona?: string): string {
  switch ((persona || 'director').toLowerCase()) {
    case 'ciso':
      return 'ciso@asperion.in';
    case 'hr':
      return 'hr@asperion.in';
    case 'finance':
      return 'finance@asperion.in';
    case 'pmo':
      return 'pmo@asperion.in';
    case 'employee':
      return 'employee@asperion.in';
    default:
      return 'varadi.vijay@asperion.in';
  }
}

type StrategyTab = 'kpis' | 'functions' | 'capacity' | 'decisions' | 'roadmap';

export const StrategyView: React.FC<StrategyViewProps> = ({ persona = 'director' }) => {
  const userEmail = personaToEmail(persona);
  const canManage = persona.toLowerCase() !== 'employee';
  const authHeaders = useMemo(() => ({ 'X-User-Email': userEmail }), [userEmail]);

  const [activeTab, setActiveTab] = useState<StrategyTab>('kpis');
  const [summary, setSummary] = useState<StrategySummary | null>(null);
  const [kpis, setKpis] = useState<KPIItem[]>([]);
  const [functions, setFunctions] = useState<StrategicFunction[]>([]);
  const [capabilities, setCapabilities] = useState<CapabilityCapacity[]>([]);
  const [showCapabilityModal, setShowCapabilityModal] = useState(false);
  const [savingCapability, setSavingCapability] = useState(false);
  const [capForm, setCapForm] = useState({
    capability_name: '',
    current_capacity: '',
    target_capacity: '',
    primary_constraint: '',
    people_requirement: '',
    priority: 'High',
  });
  const [thoughts, setThoughts] = useState<StrategicThought[]>([]);
  const [roadmap, setRoadmap] = useState<RoadmapItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Filters
  const [kpiSearch, setKpiSearch] = useState('');
  const [kpiCategoryFilter, setKpiCategoryFilter] = useState('ALL');
  const [kpiStatusFilter, setKpiStatusFilter] = useState('ALL');
  const [showArchivedKpis, setShowArchivedKpis] = useState(false);

  const [fnSearch, setFnSearch] = useState('');
  const [fnMaturityFilter, setFnMaturityFilter] = useState('ALL');

  const [thoughtSearch, setThoughtSearch] = useState('');
  const [thoughtTypeFilter, setThoughtTypeFilter] = useState('ALL');

  const [roadmapSearch, setRoadmapSearch] = useState('');
  const [roadmapWorkstreamFilter, setRoadmapWorkstreamFilter] = useState('ALL');
  const [roadmapStatusFilter, setRoadmapStatusFilter] = useState('ALL');

  // Modals: Thought / Decision
  const [thoughtModalOpen, setThoughtModalOpen] = useState(false);
  const [savingThought, setSavingThought] = useState(false);
  const [thoughtForm, setThoughtForm] = useState({
    entry_type: 'Founder Thought / Thesis',
    author: 'Varadi Vijay (Sole Member & Founder)',
    title: '',
    context_background: '',
    decision_rationale: '',
    evidence_or_artifact_link: '',
    date_recorded: new Date().toISOString().slice(0, 10),
    tags: 'AI, Architecture, Moat',
  });
  const [selectedThought, setSelectedThought] = useState<StrategicThought | null>(null);

  // Modals: KPI Add / Edit / History
  const [kpiModalOpen, setKpiModalOpen] = useState(false);
  const [editingKpi, setEditingKpi] = useState<KPIItem | null>(null);
  const [savingKpi, setSavingKpi] = useState(false);
  const [kpiForm, setKpiForm] = useState({
    kpi_code: '',
    category: 'Financial',
    name: '',
    target_value: '',
    actual_value: '',
    unit: '%',
    period: 'JUN-2026',
    owner: 'Function Lead',
    notes: '',
  });
  const [kpiHistoryTarget, setKpiHistoryTarget] = useState<string | null>(null);
  const [kpiHistoryRows, setKpiHistoryRows] = useState<AuditLogEntry[]>([]);

  // Modals: Function Add / Edit / Doc Preview
  const [fnModalOpen, setFnModalOpen] = useState(false);
  const [editingFn, setEditingFn] = useState<StrategicFunction | null>(null);
  const [savingFn, setSavingFn] = useState(false);
  const [fnForm, setFnForm] = useState({
    function_name: '',
    function_owner: '',
    core_capabilities: '',
    key_documents: '',
    review_cadence: 'Monthly',
    maturity_level: 'L2',
  });
  const [docPreviewFn, setDocPreviewFn] = useState<StrategicFunction | null>(null);

  // Modals: Roadmap Add / Edit
  const [rmModalOpen, setRmModalOpen] = useState(false);
  const [editingRm, setEditingRm] = useState<RoadmapItem | null>(null);
  const [savingRm, setSavingRm] = useState(false);
  const [rmForm, setRmForm] = useState({
    workstream: 'Technology',
    action_item: '',
    owner: 'Function Lead',
    priority: 'High',
    start_date: new Date().toISOString().slice(0, 10),
    due_date: new Date().toISOString().slice(0, 10),
    progress_pct: 0,
    status: 'In Progress',
    notes: '',
  });

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, fnRes, capRes, kpiRes, thRes, rdRes, audRes] = await Promise.all([
        axios.get<StrategySummary>('/api/v1/strategy/summary', { headers: authHeaders }),
        axios.get<StrategicFunction[]>('/api/v1/strategy/functions', { headers: authHeaders }),
        axios.get<CapabilityCapacity[]>('/api/v1/strategy/capabilities', { headers: authHeaders }),
        axios.get<KPIItem[]>(`/api/v1/strategy/kpis?include_archived=${showArchivedKpis}`, { headers: authHeaders }),
        axios.get<StrategicThought[]>('/api/v1/strategy/thoughts-decisions', { headers: authHeaders }),
        axios.get<RoadmapItem[]>('/api/v1/strategy/roadmap', { headers: authHeaders }),
        axios.get<AuditLogEntry[]>('/api/v1/strategy/audit-logs?limit=15', { headers: authHeaders }).catch(() => ({ data: [] as AuditLogEntry[] })),
      ]);
      setSummary(sumRes.data || null);
      setFunctions(Array.isArray(fnRes.data) ? fnRes.data : []);
      setCapabilities(Array.isArray(capRes.data) ? capRes.data : []);
      setKpis(Array.isArray(kpiRes.data) ? kpiRes.data : []);
      setThoughts(Array.isArray(thRes.data) ? thRes.data : []);
      setRoadmap(Array.isArray(rdRes.data) ? rdRes.data : []);
      setAuditLogs(Array.isArray(audRes.data) ? audRes.data : []);
    } catch (err: any) {
      console.error('Error loading strategy:', err);
      setError(err?.response?.data?.detail || 'Failed to load Strategy & KPIs data.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, showArchivedKpis]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSyncKPIs = async () => {
    if (syncing || !canManage) return;
    setSyncing(true);
    try {
      const res = await axios.post('/api/v1/strategy/sync', {}, { headers: authHeaders });
      setLastSyncedAt(res.data?.synced_at || new Date().toISOString());
      showFeedback('success', `Synchronized ${res.data?.synced_count ?? 0} KPIs from live database tables.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to synchronize KPIs.');
    } finally {
      setSyncing(false);
    }
  };

  const handleCreateThought = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || savingThought) return;
    setSavingThought(true);
    try {
      await axios.post(
        '/api/v1/strategy/thoughts-decisions',
        { ...thoughtForm, status: 'Approved' },
        { headers: authHeaders }
      );
      setThoughtModalOpen(false);
      setThoughtForm({
        entry_type: 'Founder Thought / Thesis',
        author: 'Varadi Vijay (Sole Member & Founder)',
        title: '',
        context_background: '',
        decision_rationale: '',
        evidence_or_artifact_link: '',
        date_recorded: new Date().toISOString().slice(0, 10),
        tags: 'AI, Architecture, Moat',
      });
      showFeedback('success', 'Strategic decision successfully recorded!');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to save strategic decision.');
    } finally {
      setSavingThought(false);
    }
  };

  const handleUpdateThoughtStatus = async (thoughtId: number, status: string) => {
    if (!canManage) return;
    try {
      await axios.patch(`/api/v1/strategy/thoughts-decisions/${thoughtId}`, { status }, { headers: authHeaders });
      setSelectedThought(null);
      showFeedback('success', `Decision status updated to ${status}.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update decision status.');
    }
  };

  const openAddKpiModal = () => {
    setEditingKpi(null);
    setKpiForm({
      kpi_code: '',
      category: 'Financial',
      name: '',
      target_value: '',
      actual_value: '',
      unit: '%',
      period: 'JUN-2026',
      owner: 'Function Lead',
      notes: '',
    });
    setKpiModalOpen(true);
  };

  const openEditKpiModal = (k: KPIItem) => {
    setEditingKpi(k);
    setKpiForm({
      kpi_code: k.kpi_code,
      category: k.category,
      name: k.name,
      target_value: String(k.target_value),
      actual_value: String(k.actual_value),
      unit: k.unit,
      period: k.period || 'JUN-2026',
      owner: k.owner,
      notes: k.notes || '',
    });
    setKpiModalOpen(true);
  };

  const handleSaveKPI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || savingKpi) return;
    const target = parseFloat(kpiForm.target_value);
    const actual = parseFloat(kpiForm.actual_value);
    if (Number.isNaN(target) || Number.isNaN(actual) || target < 0 || actual < 0) {
      showFeedback('error', 'Target and actual values must be valid non-negative numbers.');
      return;
    }
    setSavingKpi(true);
    try {
      if (editingKpi) {
        await axios.patch(
          `/api/v1/strategy/kpis/${editingKpi.id}`,
          {
            category: kpiForm.category,
            name: kpiForm.name,
            target_value: target,
            actual_value: actual,
            unit: kpiForm.unit,
            period: kpiForm.period,
            owner: kpiForm.owner,
            notes: kpiForm.notes,
          },
          { headers: authHeaders }
        );
        showFeedback('success', `Updated KPI ${editingKpi.kpi_code} and recalculated variance.`);
      } else {
        await axios.post(
          '/api/v1/strategy/kpis',
          {
            kpi_code: kpiForm.kpi_code.trim().toUpperCase(),
            category: kpiForm.category,
            name: kpiForm.name.trim(),
            target_value: target,
            actual_value: actual,
            unit: kpiForm.unit,
            period: kpiForm.period,
            owner: kpiForm.owner,
            notes: kpiForm.notes,
          },
          { headers: authHeaders }
        );
        showFeedback('success', 'KPI Metric successfully registered!');
      }
      setKpiModalOpen(false);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to save KPI.');
    } finally {
      setSavingKpi(false);
    }
  };

  const handleArchiveToggleKPI = async (k: KPIItem) => {
    if (!canManage) return;
    try {
      await axios.post(`/api/v1/strategy/kpis/${k.id}/archive`, {}, { headers: authHeaders });
      showFeedback('success', k.status === 'Archived' ? `Restored ${k.kpi_code}.` : `Archived ${k.kpi_code}.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update KPI archive status.');
    }
  };

  const openKpiHistory = async (kpiCode: string) => {
    setKpiHistoryTarget(kpiCode);
    try {
      const res = await axios.get<AuditLogEntry[]>(`/api/v1/strategy/audit-logs?target=${encodeURIComponent(kpiCode)}&limit=20`, {
        headers: authHeaders,
      });
      setKpiHistoryRows(Array.isArray(res.data) ? res.data : []);
    } catch {
      setKpiHistoryRows([]);
    }
  };

  const openAddFnModal = () => {
    setEditingFn(null);
    setFnForm({
      function_name: '',
      function_owner: 'Director / Function Lead',
      core_capabilities: '',
      key_documents: '',
      review_cadence: 'Monthly',
      maturity_level: 'L2',
    });
    setFnModalOpen(true);
  };

  const openEditFnModal = (f: StrategicFunction) => {
    setEditingFn(f);
    setFnForm({
      function_name: f.function_name,
      function_owner: f.function_owner,
      core_capabilities: f.core_capabilities,
      key_documents: f.key_documents || '',
      review_cadence: f.review_cadence,
      maturity_level: f.maturity_level,
    });
    setFnModalOpen(true);
  };

  const handleSaveFunction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || savingFn) return;
    setSavingFn(true);
    try {
      if (editingFn) {
        await axios.patch(
          `/api/v1/strategy/functions/${editingFn.id}`,
          {
            function_owner: fnForm.function_owner,
            core_capabilities: fnForm.core_capabilities,
            key_documents: fnForm.key_documents,
            review_cadence: fnForm.review_cadence,
            maturity_level: fnForm.maturity_level,
          },
          { headers: authHeaders }
        );
        showFeedback('success', `Updated operating function '${editingFn.function_name}'.`);
      } else {
        await axios.post('/api/v1/strategy/functions', fnForm, { headers: authHeaders });
        showFeedback('success', `Added operating function '${fnForm.function_name}'.`);
      }
      setFnModalOpen(false);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to save operating function.');
    } finally {
      setSavingFn(false);
    }
  };

  const openAddRoadmapModal = () => {
    setEditingRm(null);
    setRmForm({
      workstream: 'Technology',
      action_item: '',
      owner: 'Function Lead',
      priority: 'High',
      start_date: new Date().toISOString().slice(0, 10),
      due_date: new Date().toISOString().slice(0, 10),
      progress_pct: 0,
      status: 'In Progress',
      notes: '',
    });
    setRmModalOpen(true);
  };

  const openEditRoadmapModal = (r: RoadmapItem) => {
    setEditingRm(r);
    setRmForm({
      workstream: r.workstream,
      action_item: r.action_item,
      owner: r.owner,
      priority: r.priority || 'High',
      start_date: r.start_date,
      due_date: r.due_date,
      progress_pct: r.progress_pct,
      status: r.status,
      notes: r.notes || '',
    });
    setRmModalOpen(true);
  };

  const handleSaveRoadmap = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || savingRm) return;
    setSavingRm(true);
    try {
      if (editingRm) {
        await axios.patch(
          `/api/v1/strategy/roadmap/${editingRm.id}`,
          {
            owner: rmForm.owner,
            due_date: rmForm.due_date,
            progress_pct: Number(rmForm.progress_pct),
            status: rmForm.status,
            notes: rmForm.notes,
          },
          { headers: authHeaders }
        );
        showFeedback('success', `Updated milestone '${editingRm.action_item}'.`);
      } else {
        await axios.post('/api/v1/strategy/roadmap', rmForm, { headers: authHeaders });
        showFeedback('success', 'Added roadmap milestone.');
      }
      setRmModalOpen(false);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to save roadmap milestone.');
    } finally {
      setSavingRm(false);
    }
  };

  // Filtered datasets
  const filteredKpis = useMemo(() => {
    const q = kpiSearch.trim().toLowerCase();
    return kpis.filter((k) => {
      if (kpiCategoryFilter !== 'ALL' && k.category !== kpiCategoryFilter) return false;
      if (kpiStatusFilter !== 'ALL' && k.status !== kpiStatusFilter) return false;
      if (!q) return true;
      return (
        k.kpi_code.toLowerCase().includes(q) ||
        k.name.toLowerCase().includes(q) ||
        k.category.toLowerCase().includes(q) ||
        k.owner.toLowerCase().includes(q)
      );
    });
  }, [kpis, kpiSearch, kpiCategoryFilter, kpiStatusFilter]);

  const filteredFunctions = useMemo(() => {
    const q = fnSearch.trim().toLowerCase();
    return functions.filter((f) => {
      if (fnMaturityFilter !== 'ALL' && f.maturity_level !== fnMaturityFilter) return false;
      if (!q) return true;
      return (
        f.function_name.toLowerCase().includes(q) ||
        f.function_owner.toLowerCase().includes(q) ||
        f.core_capabilities.toLowerCase().includes(q) ||
        (f.key_documents || '').toLowerCase().includes(q)
      );
    });
  }, [functions, fnSearch, fnMaturityFilter]);

  const filteredThoughts = useMemo(() => {
    const q = thoughtSearch.trim().toLowerCase();
    return thoughts.filter((t) => {
      if (thoughtTypeFilter !== 'ALL' && t.entry_type !== thoughtTypeFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.decision_rationale.toLowerCase().includes(q) ||
        t.author.toLowerCase().includes(q) ||
        t.tags.toLowerCase().includes(q)
      );
    });
  }, [thoughts, thoughtSearch, thoughtTypeFilter]);

  const filteredRoadmap = useMemo(() => {
    const q = roadmapSearch.trim().toLowerCase();
    return roadmap.filter((r) => {
      if (roadmapWorkstreamFilter !== 'ALL' && r.workstream !== roadmapWorkstreamFilter) return false;
      if (roadmapStatusFilter !== 'ALL' && r.status !== roadmapStatusFilter) return false;
      if (!q) return true;
      return (
        r.action_item.toLowerCase().includes(q) ||
        r.workstream.toLowerCase().includes(q) ||
        r.owner.toLowerCase().includes(q)
      );
    });
  }, [roadmap, roadmapSearch, roadmapWorkstreamFilter, roadmapStatusFilter]);

  const kpiCategories = useMemo(() => Array.from(new Set(kpis.map((k) => k.category))), [kpis]);
  const roadmapWorkstreams = useMemo(() => Array.from(new Set(roadmap.map((r) => r.workstream))), [roadmap]);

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
            <button onClick={() => setFeedback(null)} aria-label="Dismiss notification" className="text-slate-400 hover:text-slate-700">
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}

        {!canManage && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2">
            <i className="fa-solid fa-lock" />
            <span>Read-only governance view: KPI, maturity, and decision mutations require Director, PMO, or Admin permissions.</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <i className="fa-solid fa-chess text-cyan-600" /> Corporate Strategy, Function Matrix &amp; Dynamic KPIs
            </h2>
            <p className="text-sm text-slate-500">
              Operating function maturity, capacity planning, executive decision journal, and real-time enterprise KPIs.
              {lastSyncedAt && <span className="ml-2 text-xs text-emerald-700 font-medium">• Last synced: {new Date(lastSyncedAt).toLocaleTimeString()}</span>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleSyncKPIs}
              disabled={!canManage || syncing}
              title={!canManage ? 'Requires Director or PMO permissions' : 'Recalculate KPIs from live database tables'}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white font-medium text-xs rounded-lg transition shadow flex items-center gap-1.5"
            >
              <i className={`fa-solid fa-rotate ${syncing ? 'animate-spin' : ''}`} /> {syncing ? 'Syncing...' : 'Sync KPIs'}
            </button>
            <button
              onClick={() => setThoughtModalOpen(true)}
              disabled={!canManage}
              title={!canManage ? 'Requires Director or PMO permissions' : 'Record strategic decision or thesis'}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-medium text-xs rounded-lg transition shadow flex items-center gap-1.5"
            >
              <i className="fa-solid fa-lightbulb" /> Log Thought / Decision
            </button>
            <button
              onClick={openAddKpiModal}
              disabled={!canManage}
              title={!canManage ? 'Requires Director or PMO permissions' : 'Register a new enterprise KPI'}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-medium text-xs rounded-lg transition shadow flex items-center gap-1.5"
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
          <button type="button" onClick={() => setActiveTab('functions')} className={`text-left bg-white p-5 rounded-xl border shadow-sm hover:border-blue-300 transition ${activeTab === 'functions' ? 'ring-2 ring-blue-500/30 border-blue-400' : 'border-slate-200'}`}>
            <div className="text-xs font-semibold uppercase text-slate-400 mb-1">Operating Functions</div>
            <div className="text-2xl font-bold text-slate-900">
              {loading ? '...' : summary?.strategic_functions_count ?? 0}
            </div>
            <div className="text-xs text-blue-600 mt-2 font-medium">Mapped to ISO 9001 Cadence</div>
          </button>
          <button type="button" onClick={() => setActiveTab('kpis')} className={`text-left bg-white p-5 rounded-xl border shadow-sm hover:border-emerald-300 transition ${activeTab === 'kpis' ? 'ring-2 ring-emerald-500/30 border-emerald-400' : 'border-slate-200'}`}>
            <div className="text-xs font-semibold uppercase text-slate-400 mb-1">KPI Health Score</div>
            <div className="text-2xl font-bold text-emerald-600">
              {loading ? '...' : summary?.kpis?.health_score_pct !== null && summary?.kpis?.health_score_pct !== undefined ? `${summary.kpis.health_score_pct}%` : 'Not available'}
            </div>
            <div className="text-xs text-slate-500 mt-2">
              {summary?.kpis ? `${summary.kpis.on_track_or_achieved} of ${summary.kpis.total} On Track / Achieved` : 'Metrics On Track / Achieved'}
            </div>
          </button>
          <button type="button" onClick={() => setActiveTab('decisions')} className={`text-left bg-white p-5 rounded-xl border shadow-sm hover:border-purple-300 transition ${activeTab === 'decisions' ? 'ring-2 ring-purple-500/30 border-purple-400' : 'border-slate-200'}`}>
            <div className="text-xs font-semibold uppercase text-slate-400 mb-1">Executive Decisions Logged</div>
            <div className="text-2xl font-bold text-purple-700">
              {loading ? '...' : summary?.executive_decisions_logged ?? 0}
            </div>
            <div className="text-xs text-slate-500 mt-2">Sole Director Governance</div>
          </button>
          <button type="button" onClick={() => setActiveTab('roadmap')} className={`text-left bg-white p-5 rounded-xl border shadow-sm hover:border-amber-300 transition ${activeTab === 'roadmap' ? 'ring-2 ring-amber-500/30 border-amber-400' : 'border-slate-200'}`}>
            <div className="text-xs font-semibold uppercase text-slate-400 mb-1">Active Roadmap Milestones</div>
            <div className="text-2xl font-bold text-amber-600">
              {loading ? '...' : summary?.active_roadmap_milestones ?? 0}
            </div>
            <div className="text-xs text-slate-500 mt-2">
              {summary?.total_roadmap_milestones !== undefined ? `${summary.total_roadmap_milestones} total workstream items` : 'Execution Workstreams'}
            </div>
          </button>
        </div>

        {/* Strategy, KPIs & Decisions Menu Bar */}
        <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'kpis' as StrategyTab, label: `1. Enterprise KPIs (${kpis.length})`, icon: 'fa-chart-line' },
              { id: 'functions' as StrategyTab, label: `2. Operating Functions (${functions.length})`, icon: 'fa-sitemap' },
              { id: 'capacity' as StrategyTab, label: `3. Capability Capacity (${capabilities.length})`, icon: 'fa-gauge-high' },
              { id: 'decisions' as StrategyTab, label: `4. Executive Decisions (${thoughts.length})`, icon: 'fa-brain' },
              { id: 'roadmap' as StrategyTab, label: `5. Implementation Roadmap (${roadmap.length})`, icon: 'fa-road' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <i className={`fa-solid ${tab.icon}`} /> {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic Enterprise KPIs Table */}
        {activeTab === 'kpis' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <i className="fa-solid fa-chart-line text-emerald-600" /> Enterprise Performance KPI Dashboard (Real-Time Metrics)
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="text"
                value={kpiSearch}
                onChange={(e) => setKpiSearch(e.target.value)}
                placeholder="Search KPIs..."
                aria-label="Search KPIs"
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg w-40"
              />
              <select
                value={kpiCategoryFilter}
                onChange={(e) => setKpiCategoryFilter(e.target.value)}
                aria-label="Filter KPIs by category"
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Categories</option>
                {kpiCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={kpiStatusFilter}
                onChange={(e) => setKpiStatusFilter(e.target.value)}
                aria-label="Filter KPIs by status"
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Statuses</option>
                <option value="Achieved">Achieved</option>
                <option value="On Track">On Track</option>
                <option value="At Risk">At Risk</option>
                <option value="Critical">Critical</option>
                {showArchivedKpis && <option value="Archived">Archived</option>}
              </select>
              <label className="flex items-center gap-1.5 text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showArchivedKpis}
                  onChange={(e) => setShowArchivedKpis(e.target.checked)}
                />
                <span>Show Archived</span>
              </label>
            </div>
          </div>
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
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredKpis.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-6 text-center text-slate-400 text-xs">
                      {loading ? 'Loading KPIs...' : 'No KPIs match the current filters.'}
                    </td>
                  </tr>
                ) : (
                  filteredKpis.map((k) => {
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

                    const lowerIsBetter = LOWER_IS_BETTER_UNITS.has((k.unit || '').toLowerCase());
                    const varianceFavorable = lowerIsBetter ? k.variance <= 0 : k.variance >= 0;
                    const targetFormatted = k.unit === 'INR' ? formatINR(k.target_value) : `${k.target_value} ${k.unit}`;
                    const actualFormatted = k.unit === 'INR' ? formatINR(k.actual_value) : `${k.actual_value} ${k.unit}`;

                    return (
                      <tr key={k.id} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                        <td className="p-3 font-mono font-bold text-blue-800">{k.kpi_code}</td>
                        <td className="p-3 font-semibold text-slate-600">{k.category}</td>
                        <td className="p-3 font-medium text-slate-900">{k.name}</td>
                        <td className="p-3 font-semibold text-slate-700">{targetFormatted}</td>
                        <td className="p-3 font-bold text-emerald-700">{actualFormatted}</td>
                        <td className={`p-3 font-medium ${varianceFavorable ? 'text-emerald-600' : 'text-red-600'}`}>
                          {k.variance > 0 ? '+' : ''}
                          {k.variance} ({k.variance_pct > 0 ? '+' : ''}
                          {k.variance_pct}%)
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-xs ${badgeClass}`}>{k.status}</span>
                        </td>
                        <td className="p-3 text-slate-500">{k.owner}</td>
                        <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                          <button
                            onClick={() => openEditKpiModal(k)}
                            disabled={!canManage}
                            className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-semibold"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => openKpiHistory(k.kpi_code)}
                            className="px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold"
                          >
                            History
                          </button>
                          <button
                            onClick={() => handleArchiveToggleKPI(k)}
                            disabled={!canManage}
                            className="px-2 py-1 rounded bg-amber-50 hover:bg-amber-100 disabled:opacity-40 text-amber-800 font-semibold"
                          >
                            {k.status === 'Archived' ? 'Restore' : 'Archive'}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {/* Operating Functions & Capability Maturity Matrix */}
        {activeTab === 'functions' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <i className="fa-solid fa-sitemap text-blue-600" /> Operating Functions &amp; Capability Maturity Matrix (L0-L4)
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="text"
                value={fnSearch}
                onChange={(e) => setFnSearch(e.target.value)}
                placeholder="Search functions..."
                aria-label="Search operating functions"
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg w-40"
              />
              <select
                value={fnMaturityFilter}
                onChange={(e) => setFnMaturityFilter(e.target.value)}
                aria-label="Filter functions by maturity"
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Levels</option>
                <option value="L0">L0 - Ad-hoc</option>
                <option value="L1">L1 - Initial</option>
                <option value="L2">L2 - Managed</option>
                <option value="L3">L3 - Defined</option>
                <option value="L4">L4 - Optimized</option>
              </select>
              <button
                onClick={openAddFnModal}
                disabled={!canManage}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg font-semibold"
              >
                + Add Function
              </button>
            </div>
          </div>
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
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredFunctions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-400 text-xs">
                      {loading ? 'Loading operating functions...' : 'No operating functions found.'}
                    </td>
                  </tr>
                ) : (
                  filteredFunctions.map((f) => (
                    <tr key={f.id} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                      <td className="p-3 font-bold text-slate-900">{f.function_name}</td>
                      <td className="p-3 text-slate-700 font-medium">{f.function_owner}</td>
                      <td className="p-3 text-slate-600">{f.core_capabilities}</td>
                      <td className="p-3">
                        {f.key_documents ? (
                          <button
                            type="button"
                            onClick={() => setDocPreviewFn(f)}
                            className="text-blue-700 hover:underline font-medium text-left"
                          >
                            {f.key_documents}
                          </button>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="p-3 text-slate-500">{f.review_cadence}</td>
                      <td className="p-3">
                        <span
                          title={MATURITY_DEFINITIONS[f.maturity_level] || f.maturity_level}
                          className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 font-bold border border-blue-200"
                        >
                          {f.maturity_level}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => openEditFnModal(f)}
                          disabled={!canManage}
                          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-semibold"
                        >
                          Edit / Maturity
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {/* Capability Capacity Constraints */}
        {activeTab === 'capacity' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <i className="fa-solid fa-gauge-high text-amber-600" /> Capability Capacity &amp; Bottleneck Analysis
            </h3>
            <button
              type="button"
              onClick={() => setShowCapabilityModal(true)}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold transition shadow-sm flex items-center gap-1.5"
            >
              <i className="fa-solid fa-plus" /> + Add Capability Constraint
            </button>
          </div>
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
                    <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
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
        )}

        {/* Executive Decision Log */}
        {activeTab === 'decisions' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <i className="fa-solid fa-brain text-purple-600" /> Executive Decision Log &amp; Strategic Founder Theses
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="text"
                value={thoughtSearch}
                onChange={(e) => setThoughtSearch(e.target.value)}
                placeholder="Search decisions..."
                aria-label="Search strategic decisions"
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg w-40"
              />
              <select
                value={thoughtTypeFilter}
                onChange={(e) => setThoughtTypeFilter(e.target.value)}
                aria-label="Filter decisions by entry type"
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Entry Types</option>
                <option value="Founder Thought / Thesis">Founder Thought / Thesis</option>
                <option value="Strategic Decision">Strategic Decision</option>
                <option value="Strategic Thesis">Strategic Thesis</option>
                <option value="Board Decision">Board Decision</option>
                <option value="Architecture Call">Architecture Call</option>
                <option value="Risk Mitigation">Risk Mitigation</option>
              </select>
            </div>
          </div>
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
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredThoughts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-slate-400 text-xs">
                      {loading ? 'Loading decision log...' : 'No strategic decisions logged.'}
                    </td>
                  </tr>
                ) : (
                  filteredThoughts.slice(0, 25).map((t) => (
                    <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                      <td className="p-3 font-mono text-slate-500">{formatDate(t.date_recorded)}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-800 font-semibold border border-purple-200">
                          {t.entry_type}
                        </span>
                      </td>
                      <td className="p-3 font-bold text-slate-900">{t.title}</td>
                      <td className="p-3 text-slate-700">{t.author}</td>
                      <td className="p-3 text-slate-600 max-w-xs truncate">{t.decision_rationale}</td>
                      <td className="p-3">
                        <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">{t.tags}</span>
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                          {t.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => setSelectedThought(t)}
                          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {/* Strategic Implementation Roadmap */}
        {activeTab === 'roadmap' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <i className="fa-solid fa-road text-cyan-600" /> Strategic Implementation Roadmap
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <input
                type="text"
                value={roadmapSearch}
                onChange={(e) => setRoadmapSearch(e.target.value)}
                placeholder="Search milestones..."
                aria-label="Search roadmap milestones"
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg w-40"
              />
              <select
                value={roadmapWorkstreamFilter}
                onChange={(e) => setRoadmapWorkstreamFilter(e.target.value)}
                aria-label="Filter roadmap by workstream"
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Workstreams</option>
                {roadmapWorkstreams.map((w) => (
                  <option key={w} value={w}>{w}</option>
                ))}
              </select>
              <select
                value={roadmapStatusFilter}
                onChange={(e) => setRoadmapStatusFilter(e.target.value)}
                aria-label="Filter roadmap by status"
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
              >
                <option value="ALL">All Statuses</option>
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Blocked">Blocked</option>
                <option value="Complete">Complete</option>
              </select>
              <button
                onClick={openAddRoadmapModal}
                disabled={!canManage}
                className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white rounded-lg font-semibold"
              >
                + Add Milestone
              </button>
            </div>
          </div>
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
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRoadmap.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-400 text-xs">
                      {loading ? 'Loading roadmap...' : 'No roadmap milestones found.'}
                    </td>
                  </tr>
                ) : (
                  filteredRoadmap.slice(0, 30).map((r) => (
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
                          className={`px-2 py-0.5 rounded font-medium ${r.status === 'Complete' ? 'bg-emerald-100 text-emerald-800' : r.status === 'Blocked' ? 'bg-rose-100 text-rose-800' : 'bg-blue-50 text-blue-700'
                            }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => openEditRoadmapModal(r)}
                          disabled={!canManage}
                          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-semibold"
                        >
                          Update
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {/* Governance Audit Trail */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-2 text-sm">
            <i className="fa-solid fa-clock-rotate-left text-slate-600" /> Strategy &amp; KPI Governance Audit Trail
          </h3>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-400">No governance audit events recorded yet.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
              {auditLogs.map((a) => (
                <div key={a.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                  <div>
                    <span className="font-bold text-slate-800">{a.actor_name}</span>{' '}
                    <span className="text-slate-400">({a.actor_role})</span>{' '}
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px]">{a.action}</span>{' '}
                    <span className="text-slate-600">{a.details}</span>
                  </div>
                  <span className="text-slate-400 font-mono text-[11px] shrink-0 ml-2">{formatDate(a.created_at)}</span>
                </div>
              ))}
            </div>
          )}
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
              <button type="button" onClick={() => setThoughtModalOpen(false)} aria-label="Close modal" className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Entry Type</label>
                  <select
                    value={thoughtForm.entry_type}
                    onChange={(e) => setThoughtForm({ ...thoughtForm, entry_type: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="Founder Thought / Thesis">Founder Thought / Thesis</option>
                    <option value="Strategic Decision">Strategic Decision</option>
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
                <label className="block font-bold text-slate-700 mb-1">Title / Initiative Name *</label>
                <input
                  required
                  value={thoughtForm.title}
                  onChange={(e) => setThoughtForm({ ...thoughtForm, title: e.target.value })}
                  placeholder="e.g. Next-Gen Autonomous AI Agent Platform Positioning"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Context &amp; Market Background *</label>
                <textarea
                  required
                  rows={2}
                  value={thoughtForm.context_background}
                  onChange={(e) => setThoughtForm({ ...thoughtForm, context_background: e.target.value })}
                  placeholder="Describe the market opportunity, technical requirement, or business challenge..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Strategic Rationale &amp; Decision *</label>
                <textarea
                  required
                  rows={3}
                  value={thoughtForm.decision_rationale}
                  onChange={(e) => setThoughtForm({ ...thoughtForm, decision_rationale: e.target.value })}
                  placeholder="Explain the rationale, chosen mechanism, and expected enterprise ROI..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Related KPI / Function</label>
                  <input
                    value={thoughtForm.evidence_or_artifact_link}
                    onChange={(e) => setThoughtForm({ ...thoughtForm, evidence_or_artifact_link: e.target.value })}
                    placeholder="e.g. KPI-FIN-01 / Engineering"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={thoughtForm.date_recorded}
                    onChange={(e) => setThoughtForm({ ...thoughtForm, date_recorded: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Tags (comma-separated)</label>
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

      {/* Modal: Inspect Decision */}
      {selectedThought && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">{selectedThought.title}</h3>
              <button onClick={() => setSelectedThought(null)} aria-label="Close decision detail" className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="flex flex-wrap gap-2">
                <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-800 font-semibold">{selectedThought.entry_type}</span>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">{formatDate(selectedThought.date_recorded)}</span>
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">{selectedThought.status}</span>
              </div>
              <div>
                <div className="font-bold text-slate-700 mb-1">Context &amp; Background</div>
                <p className="text-slate-600 whitespace-pre-wrap">{selectedThought.context_background}</p>
              </div>
              <div>
                <div className="font-bold text-slate-700 mb-1">Strategic Rationale &amp; Decision</div>
                <p className="text-slate-600 whitespace-pre-wrap">{selectedThought.decision_rationale}</p>
              </div>
              {selectedThought.evidence_or_artifact_link && (
                <div>
                  <div className="font-bold text-slate-700 mb-1">Related KPI / Artifact</div>
                  <p className="text-blue-700 font-medium">{selectedThought.evidence_or_artifact_link}</p>
                </div>
              )}
              {canManage && (
                <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                  <span className="font-bold text-slate-700">Update Status:</span>
                  {['Approved', 'Executing', 'Closed'].map((st) => (
                    <button
                      key={st}
                      onClick={() => handleUpdateThoughtStatus(selectedThought.id, st)}
                      className="px-2.5 py-1 rounded bg-slate-100 hover:bg-indigo-100 text-slate-700 font-semibold"
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit KPI */}
      {kpiModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveKPI}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden"
          >
            <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-chart-line text-emerald-600" /> {editingKpi ? `Edit KPI (${editingKpi.kpi_code})` : 'Add Enterprise KPI Metric'}
              </h3>
              <button type="button" onClick={() => setKpiModalOpen(false)} aria-label="Close KPI modal" className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">KPI Code *</label>
                  <input
                    required
                    disabled={Boolean(editingKpi)}
                    value={kpiForm.kpi_code}
                    onChange={(e) => setKpiForm({ ...kpiForm, kpi_code: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg disabled:bg-slate-100"
                    placeholder="e.g. KPI-ENG-03"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={kpiForm.category}
                    onChange={(e) => setKpiForm({ ...kpiForm, category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="Financial">Financial</option>
                    <option value="Delivery">Delivery</option>
                    <option value="Security">Security</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Operations">Operations</option>
                    <option value="Growth">Growth</option>
                    <option value="Compliance">Compliance</option>
                    <option value="Customer">Customer</option>
                    <option value="People">People</option>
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
                  placeholder="e.g. Code Review Coverage %"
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
                    <option value="ms">ms (Lower is Better)</option>
                    <option value="Days">Days (Lower is Better)</option>
                    <option value="Hrs">Hrs (Lower is Better)</option>
                    <option value="Count">Count</option>
                    <option value="Score/100">Score/100</option>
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
                    placeholder="JUN-2026"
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
              <div>
                <label className="block font-bold text-slate-700 mb-1">Notes / Calculation Source</label>
                <input
                  value={kpiForm.notes}
                  onChange={(e) => setKpiForm({ ...kpiForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  placeholder="Optional data source or formula notes"
                />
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

      {/* Modal: KPI Audit History */}
      {kpiHistoryTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">Audit History — {kpiHistoryTarget}</h3>
              <button onClick={() => setKpiHistoryTarget(null)} aria-label="Close history modal" className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 max-h-72 overflow-y-auto space-y-2 text-xs">
              {kpiHistoryRows.length === 0 ? (
                <p className="text-slate-400">No audit history recorded for {kpiHistoryTarget} yet.</p>
              ) : (
                kpiHistoryRows.map((h) => (
                  <div key={h.id} className="border-b border-slate-100 pb-2">
                    <div className="font-bold text-slate-800">{h.action} — {h.actor_name} ({h.actor_role})</div>
                    <div className="text-slate-600">{h.details}</div>
                    <div className="text-slate-400 font-mono text-[11px]">{formatDate(h.created_at)}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Operating Function */}
      {fnModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleSaveFunction} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">
                {editingFn ? `Edit Operating Function — ${editingFn.function_name}` : 'Add Operating Function'}
              </h3>
              <button type="button" onClick={() => setFnModalOpen(false)} aria-label="Close function modal" className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              {!editingFn && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Operating Function Name *</label>
                  <input
                    required
                    value={fnForm.function_name}
                    onChange={(e) => setFnForm({ ...fnForm, function_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Function Owner *</label>
                  <input
                    required
                    value={fnForm.function_owner}
                    onChange={(e) => setFnForm({ ...fnForm, function_owner: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Maturity Level (L0-L4)</label>
                  <select
                    value={fnForm.maturity_level}
                    onChange={(e) => setFnForm({ ...fnForm, maturity_level: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="L0">L0 - Ad-hoc</option>
                    <option value="L1">L1 - Initial</option>
                    <option value="L2">L2 - Managed</option>
                    <option value="L3">L3 - Defined</option>
                    <option value="L4">L4 - Optimized</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Core Capabilities *</label>
                <textarea
                  required
                  rows={2}
                  value={fnForm.core_capabilities}
                  onChange={(e) => setFnForm({ ...fnForm, core_capabilities: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Key Document Reference</label>
                  <input
                    value={fnForm.key_documents}
                    onChange={(e) => setFnForm({ ...fnForm, key_documents: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Review Cadence</label>
                  <select
                    value={fnForm.review_cadence}
                    onChange={(e) => setFnForm({ ...fnForm, review_cadence: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="Weekly">Weekly</option>
                    <option value="Fortnightly">Fortnightly</option>
                    <option value="Monthly">Monthly</option>
                    <option value="Quarterly">Quarterly</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setFnModalOpen(false)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={savingFn} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">
                {savingFn ? 'Saving...' : 'Save Function'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Document Reference Preview */}
      {docPreviewFn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">Document Reference — {docPreviewFn.key_documents}</h3>
              <button onClick={() => setDocPreviewFn(null)} aria-label="Close document preview" className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-2 text-xs">
              <div><span className="font-bold text-slate-700">Operating Function:</span> {docPreviewFn.function_name}</div>
              <div><span className="font-bold text-slate-700">Owner:</span> {docPreviewFn.function_owner}</div>
              <div><span className="font-bold text-slate-700">Cadence:</span> {docPreviewFn.review_cadence}</div>
              <div><span className="font-bold text-slate-700">Maturity:</span> {MATURITY_DEFINITIONS[docPreviewFn.maturity_level] || docPreviewFn.maturity_level}</div>
              {docPreviewFn.core_registers && (
                <div><span className="font-bold text-slate-700">Core Registers:</span> {docPreviewFn.core_registers}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add / Update Roadmap Milestone */}
      {rmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleSaveRoadmap} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">{editingRm ? 'Update Roadmap Milestone' : 'Add Roadmap Milestone'}</h3>
              <button type="button" onClick={() => setRmModalOpen(false)} aria-label="Close roadmap modal" className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              {!editingRm && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Workstream *</label>
                      <input
                        required
                        value={rmForm.workstream}
                        onChange={(e) => setRmForm({ ...rmForm, workstream: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Start Date *</label>
                      <input
                        required
                        type="date"
                        value={rmForm.start_date}
                        onChange={(e) => setRmForm({ ...rmForm, start_date: e.target.value })}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Action Item *</label>
                    <input
                      required
                      value={rmForm.action_item}
                      onChange={(e) => setRmForm({ ...rmForm, action_item: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                    />
                  </div>
                </>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Owner</label>
                  <input
                    value={rmForm.owner}
                    onChange={(e) => setRmForm({ ...rmForm, owner: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Due Date</label>
                  <input
                    type="date"
                    value={rmForm.due_date}
                    onChange={(e) => setRmForm({ ...rmForm, due_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Progress (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={rmForm.progress_pct}
                    onChange={(e) => setRmForm({ ...rmForm, progress_pct: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status</label>
                  <select
                    value={rmForm.status}
                    onChange={(e) => setRmForm({ ...rmForm, status: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="Not Started">Not Started</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Blocked">Blocked</option>
                    <option value="Complete">Complete</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setRmModalOpen(false)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={savingRm} className="px-4 py-1.5 bg-cyan-600 text-white rounded-lg text-xs font-bold">
                {savingRm ? 'Saving...' : 'Save Milestone'}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Modal: Add Capability Constraint */}
      {showCapabilityModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingCapability(true);
              try {
                await axios.post('/api/v1/strategy/capabilities', capForm, { headers: authHeaders });
                setShowCapabilityModal(false);
                setCapForm({
                  capability_name: '',
                  current_capacity: '',
                  target_capacity: '',
                  primary_constraint: '',
                  people_requirement: '',
                  priority: 'High',
                });
                await loadData();
                showFeedback('success', 'Added capability constraint.');
              } catch (err: any) {
                showFeedback('error', err?.response?.data?.detail || 'Failed to add capability constraint.');
              } finally {
                setSavingCapability(false);
              }
            }}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                  <i className="fa-solid fa-gauge-high text-amber-400" /> Add Capability Constraint
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">Record capability capacity, target capacity, bottlenecks, and staffing requirements.</p>
              </div>
              <button type="button" onClick={() => setShowCapabilityModal(false)} className="text-slate-300 hover:text-white p-1">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Capability Name *</label>
                <input required value={capForm.capability_name} onChange={(e) => setCapForm({ ...capForm, capability_name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="e.g. Cloud SecOps & Incident Response" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Current Capacity *</label>
                <input required value={capForm.current_capacity} onChange={(e) => setCapForm({ ...capForm, current_capacity: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="e.g. 60% / 2 Engineers" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Target Capacity *</label>
                <input required value={capForm.target_capacity} onChange={(e) => setCapForm({ ...capForm, target_capacity: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="e.g. 95% / 5 Engineers" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Primary Constraint *</label>
                <input required value={capForm.primary_constraint} onChange={(e) => setCapForm({ ...capForm, primary_constraint: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="e.g. Limited senior SRE coverage for 24x7 rotation" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">People Requirement</label>
                <input value={capForm.people_requirement} onChange={(e) => setCapForm({ ...capForm, people_requirement: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="e.g. +2 Senior SecOps" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Priority</label>
                <select value={capForm.priority} onChange={(e) => setCapForm({ ...capForm, priority: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowCapabilityModal(false)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={savingCapability} className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold disabled:opacity-50">
                {savingCapability ? 'Saving...' : 'Save Constraint'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default StrategyView;
