import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { formatINR, formatDate } from '../utils/formatters';

interface PMOViewProps {
  persona?: string;
}

type PMOTab = 'portfolio' | 'sprint' | 'stage1' | 'stage2' | 'capacity' | 'steerco' | 'uat' | 'raid';
type PMOModal = 'intake' | 'project' | 'project_detail' | 'task' | 'task_detail' | 'charter' | 'capacity' | 'steerco' | 'uat' | 'raid' | 'closure' | null;

function personaToEmail(persona?: string): string {
  switch ((persona || 'director').toLowerCase()) {
    case 'pmo':
      return 'pmo@asperion.in';
    case 'ciso':
      return 'ciso@asperion.in';
    case 'hr':
      return 'hr@asperion.in';
    case 'finance':
      return 'finance@asperion.in';
    case 'employee':
      return 'employee@asperion.in';
    default:
      return 'varadi.vijay@asperion.in';
  }
}

export const PMOView: React.FC<PMOViewProps> = ({ persona = 'director' }) => {
  const userEmail = personaToEmail(persona);
  const canManage = persona.toLowerCase() !== 'employee';
  const authHeaders = useMemo(() => ({ 'X-User-Email': userEmail }), [userEmail]);

  const [activeTab, setActiveTab] = useState<PMOTab>('portfolio');
  const [projects, setProjects] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [intakes, setIntakes] = useState<any[]>([]);
  const [charters, setCharters] = useState<any[]>([]);
  const [capacity, setCapacity] = useState<any[]>([]);
  const [steerco, setSteerco] = useState<any[]>([]);
  const [uatSignoffs, setUatSignoffs] = useState<any[]>([]);
  const [raidLogs, setRaidLogs] = useState<any[]>([]);
  const [closures, setClosures] = useState<any[]>([]);
  const [govOverview, setGovOverview] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [selectedTask, setSelectedTask] = useState<any>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [projectSearch, setProjectSearch] = useState<string>('');
  const [projectStatusFilter, setProjectStatusFilter] = useState<string>('ALL');
  const [sprintProjectFilter, setSprintProjectFilter] = useState<string>('ALL');
  const [steercoStatusFilter, setSteercoStatusFilter] = useState<string>('ALL');
  const [raidTypeFilter, setRaidTypeFilter] = useState<string>('ALL');
  const [raidSeverityFilter, setRaidSeverityFilter] = useState<string>('ALL');
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [modal, setModal] = useState<PMOModal>(null);

  const todayStr = new Date().toISOString().slice(0, 10);
  const nextMonthStr = new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10);

  const [intakeForm, setIntakeForm] = useState({
    intake_code: '',
    project_name: '',
    sponsor: 'Varadi Vijay (Director)',
    client_or_internal: 'Enterprise Client',
    strategic_fit: 'High',
    expected_value: 'Revenue expansion & client retention',
    estimated_budget_inr: '1500000',
  });

  const [projectForm, setProjectForm] = useState({
    project_code: '',
    name: '',
    client_name: 'Enterprise Client',
    project_type: 'Client Delivery',
    sponsor: 'Varadi Vijay',
    project_manager: 'PMO Lead',
    start_date: todayStr,
    target_end_date: nextMonthStr,
    priority: 'High',
    budget_inr: '2500000',
    estimated_effort_days: '60',
  });

  const [taskForm, setTaskForm] = useState({
    project_id: '',
    wbs_code: '',
    task_name: '',
    assigned_to: 'Engineering Team',
    sprint_phase: 'Sprint 1',
    estimated_hours: '16',
    priority: 'High',
    status: 'To Do',
  });

  const [charterForm, setCharterForm] = useState({
    project_id: '',
    charter_code: '',
    problem_statement: '',
    measurable_success_criteria: '',
    scope_included: '',
    scope_excluded: 'Out-of-scope legacy migrations',
  });

  const [capForm, setCapForm] = useState({
    project_id: '',
    role_title: 'Staff Full-Stack Engineer',
    person_or_vendor: '',
    skill_area: 'React / FastAPI',
    required_hours: '80',
    available_hours: '80',
  });

  const [steercoForm, setSteercoForm] = useState({
    project_id: '',
    item_type: 'Action',
    source_meeting: 'Weekly SteerCo',
    title_or_decision: '',
    owner: 'PMO Lead',
    due_date: todayStr,
  });

  const [uatForm, setUatForm] = useState({
    project_id: '',
    deliverable_name: '',
    test_or_review_type: 'Client UAT',
    acceptance_criteria: '',
    test_lead: 'Lead QA',
    client_reviewer: 'Client SPOC',
  });

  const [raidForm, setRaidForm] = useState({
    project_id: '',
    item_type: 'Risk',
    title: '',
    severity_impact: 'Medium',
    mitigation_plan: '',
    owner: 'Project Manager',
  });

  const [closureForm, setClosureForm] = useState({
    project_id: '',
    closure_area: 'Client Handover & Sign-off',
    description: '',
    evidence_signoff: 'Client Acceptance Certificate',
    owner: 'PMO Lead',
    lessons_learned_summary: '',
  });

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadPMOData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const [projRes, taskRes, intRes, charRes, capRes, scRes, uatRes, raidRes, closeRes, ovRes, audRes] = await Promise.all([
        axios.get('/api/v1/pmo/projects', { headers: authHeaders }),
        axios.get('/api/v1/pmo/tasks', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/pmo/intakes', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/pmo/charters', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/pmo/capacity-plan', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/pmo/actions-decisions', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/pmo/quality-uat', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/pmo/raid-items', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/pmo/closures', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/pmo/governance-overview', { headers: authHeaders }).catch(() => ({ data: null })),
        axios.get('/api/v1/pmo/audit-logs?limit=15', { headers: authHeaders }).catch(() => ({ data: [] })),
      ]);

      const projs = Array.isArray(projRes.data) ? projRes.data : [];
      setProjects(projs);
      if (projs.length > 0) {
        const firstId = String(projs[0].id);
        setTaskForm((p) => (p.project_id ? p : { ...p, project_id: firstId }));
        setCharterForm((p) => (p.project_id ? p : { ...p, project_id: firstId }));
        setCapForm((p) => (p.project_id ? p : { ...p, project_id: firstId }));
        setSteercoForm((p) => (p.project_id ? p : { ...p, project_id: firstId }));
        setUatForm((p) => (p.project_id ? p : { ...p, project_id: firstId }));
        setRaidForm((p) => (p.project_id ? p : { ...p, project_id: firstId }));
        setClosureForm((p) => (p.project_id ? p : { ...p, project_id: firstId }));
      }
      setTasks(Array.isArray(taskRes.data) ? taskRes.data : []);
      setIntakes(Array.isArray(intRes.data) ? intRes.data : []);
      setCharters(Array.isArray(charRes.data) ? charRes.data : []);
      setCapacity(Array.isArray(capRes.data) ? capRes.data : []);
      setSteerco(Array.isArray(scRes.data) ? scRes.data : []);
      setUatSignoffs(Array.isArray(uatRes.data) ? uatRes.data : []);
      setRaidLogs(Array.isArray(raidRes.data) ? raidRes.data : []);
      setClosures(Array.isArray(closeRes.data) ? closeRes.data : []);
      setGovOverview(ovRes.data || null);
      setAuditLogs(Array.isArray(audRes.data) ? audRes.data : []);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load PMO & Delivery records.');
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  useEffect(() => {
    loadPMOData();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadPMOData(true);
      }
    }, 30000);
    return () => window.clearInterval(timer);
  }, [loadPMOData]);

  const handlePromoteIntake = async (intakeId: number) => {
    if (!canManage) return;
    setBusy(true);
    try {
      const res = await axios.post(`/api/v1/pmo/intakes/${intakeId}/promote`, {}, { headers: authHeaders });
      const projCode = res.data?.project_code || 'Project';
      const charterCode = res.data?.charter_code || 'Charter';
      showFeedback('success', `Promoted to ${projCode} & Stage-Gate 2 Charter ${charterCode}.`);
      setActiveTab('stage2');
      await loadPMOData(true);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to promote intake.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignoffCharter = async (charterId: number) => {
    if (!canManage) return;
    setBusy(true);
    try {
      await axios.patch(
        `/api/v1/pmo/charters/${charterId}/signoff`,
        { signoff_status: 'Approved & Baselined' },
        { headers: authHeaders }
      );
      showFeedback('success', 'Charter approved & baselined. Project moved to Stage-Gate 3 Sprint Execution.');
      await loadPMOData(true);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to baseline charter.');
    } finally {
      setBusy(false);
    }
  };

  const handleMoveTask = async (taskId: number, status: 'To Do' | 'In Progress' | 'Done') => {
    if (!canManage) return;
    setBusy(true);
    try {
      await axios.patch(`/api/v1/pmo/tasks/${taskId}/status`, { status }, { headers: authHeaders });
      showFeedback('success', `Task moved to "${status}".`);
      await loadPMOData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update task status.');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateTaskDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !selectedTask) return;
    setBusy(true);
    try {
      await axios.patch(
        `/api/v1/pmo/tasks/${selectedTask.id}`,
        {
          status: selectedTask.status,
          assigned_to: selectedTask.assigned_to,
          sprint_phase: selectedTask.sprint_phase,
        },
        { headers: authHeaders }
      );
      setModal(null);
      showFeedback('success', `Updated task ${selectedTask.wbs_code}.`);
      await loadPMOData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update task.');
    } finally {
      setBusy(false);
    }
  };

  const handlePatchRowStatus = async (url: string, status: string, label: string) => {
    if (!canManage) return;
    setBusy(true);
    try {
      await axios.patch(url, { status }, { headers: authHeaders });
      showFeedback('success', `${label} updated to ${status}.`);
      await loadPMOData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || `Failed to update ${label}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (
    e: React.FormEvent,
    url: string,
    payload: any,
    successMsg: string,
    targetTab?: PMOTab
  ) => {
    e.preventDefault();
    if (!canManage) return;
    setBusy(true);
    try {
      await axios.post(url, payload, { headers: authHeaders });
      setModal(null);
      showFeedback('success', successMsg);
      if (targetTab) setActiveTab(targetTab);
      await loadPMOData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Operation failed.');
    } finally {
      setBusy(false);
    }
  };

  const filteredProjects = projects.filter((p) => {
    const matchesStatus = projectStatusFilter === 'ALL' || p.status === projectStatusFilter;
    const q = projectSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (p.project_code || '').toLowerCase().includes(q) ||
      (p.name || '').toLowerCase().includes(q) ||
      (p.client_name || '').toLowerCase().includes(q) ||
      (p.project_manager || '').toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const filteredTasks = tasks.filter(
    (t) => sprintProjectFilter === 'ALL' || String(t.project_id) === sprintProjectFilter
  );

  const projectNameById = (id: number) => {
    const p = projects.find((pr) => pr.id === id);
    return p ? `${p.project_code} — ${p.name}` : `Project #${id}`;
  };

  return (
    <section id="view-pmo" className="module-view space-y-6">
      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold border flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)}><i className="fa-solid fa-xmark" /></button>
        </div>
      )}

      {!canManage && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2">
          <i className="fa-solid fa-lock" />
          <span>Read-only PMO view: Project intake, SteerCo actions, task moves, and UAT sign-offs require PMO, Director, or Admin permissions.</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 p-6 rounded-2xl border border-slate-800 text-white shadow-xl">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/40">
              PMBOK 7 &amp; ISO 21500 ALIGNED
            </span>
            <span className="text-xs text-slate-400">PMO Operating Model v1.0 &bull; Fixed-Price &amp; T&amp;M Delivery</span>
          </div>
          <h2 className="text-2xl font-black text-white flex items-center gap-2.5">
            <i className="fa-solid fa-diagram-project text-blue-400" /> PMO &amp; Global Delivery Operations Center
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Comprehensive project lifecycle management: Intake business cases, baselined charters, agile sprints, capacity planning, RAID log, and quality UAT sign-offs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => loadPMOData(false)}
            disabled={loading || busy}
            className="px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 font-bold text-xs rounded-lg transition border border-slate-700 flex items-center gap-1.5"
            title="Refresh live PMO pipeline"
          >
            <i className={`fa-solid fa-arrows-rotate ${loading ? 'fa-spin' : ''}`} /> Refresh
          </button>
          <button
            onClick={() => setModal('intake')}
            disabled={!canManage}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition shadow flex items-center gap-1.5"
          >
            <i className="fa-solid fa-plus" /> New Project Intake
          </button>
          <button
            onClick={() => setModal('steerco')}
            disabled={!canManage}
            className="px-3.5 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition shadow flex items-center gap-1.5"
          >
            <i className="fa-solid fa-list-check" /> Log SteerCo Action
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => loadPMOData(false)} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">Retry</button>
        </div>
      )}

      {/* 5 Stage-Gate Governance Pipeline Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <button type="button" onClick={() => setActiveTab('stage1')} className={`text-left bg-white p-3.5 rounded-xl border shadow-sm border-t-4 border-t-slate-400 hover:border-blue-300 transition ${activeTab === 'stage1' ? 'ring-2 ring-blue-500/30 border-blue-400' : 'border-slate-200'}`}>
          <div className="text-[10px] font-bold uppercase text-slate-400">Stage Gate 1</div>
          <div className="text-sm font-bold text-slate-800 mt-0.5">Project Intake</div>
          <div className="text-xl font-extrabold text-blue-700 mt-1">{loading ? '...' : govOverview?.stage_gates?.gate_1_intakes ?? intakes.length}</div>
          <div className="text-[10px] text-slate-500">
            {govOverview?.stage_gates?.gate_1_approved !== undefined
              ? `${govOverview.stage_gates.gate_1_approved} Approved to Charter`
              : 'Business Case & Strategic Fit'}
          </div>
        </button>
        <button type="button" onClick={() => setActiveTab('stage2')} className={`text-left bg-white p-3.5 rounded-xl border shadow-sm border-t-4 border-t-blue-500 hover:border-blue-400 transition ${activeTab === 'stage2' ? 'ring-2 ring-indigo-500/30 border-indigo-400' : 'border-slate-200'}`}>
          <div className="text-[10px] font-bold uppercase text-slate-400">Stage Gate 2</div>
          <div className="text-sm font-bold text-slate-800 mt-0.5">Charter Baseline</div>
          <div className="text-xl font-extrabold text-indigo-700 mt-1">{loading ? '...' : govOverview?.stage_gates?.gate_2_charters_baselined ?? charters.length}</div>
          <div className="text-[10px] text-indigo-600">
            {govOverview?.stage_gates?.gate_2_signed_off !== undefined
              ? `${govOverview.stage_gates.gate_2_signed_off} Signed-off Baselined`
              : 'Signed-off Scope Baseline'}
          </div>
        </button>
        <button type="button" onClick={() => setActiveTab('sprint')} className={`text-left bg-white p-3.5 rounded-xl border shadow-sm border-t-4 border-t-indigo-600 hover:border-indigo-400 transition ${activeTab === 'sprint' ? 'ring-2 ring-purple-500/30 border-purple-400' : 'border-slate-200'}`}>
          <div className="text-[10px] font-bold uppercase text-slate-400">Stage Gate 3</div>
          <div className="text-sm font-bold text-slate-800 mt-0.5">Sprint Execution</div>
          <div className="text-xl font-extrabold text-purple-700 mt-1">{loading ? '...' : govOverview?.stage_gates?.gate_3_active_projects ?? projects.length}</div>
          <div className="text-[10px] text-purple-600">
            {tasks.filter((t) => t.status === 'Done').length}/{tasks.length} WBS Tasks Done
          </div>
        </button>
        <button type="button" onClick={() => setActiveTab('uat')} className={`text-left bg-white p-3.5 rounded-xl border shadow-sm border-t-4 border-t-amber-500 hover:border-amber-400 transition ${activeTab === 'uat' ? 'ring-2 ring-amber-500/30 border-amber-400' : 'border-slate-200'}`}>
          <div className="text-[10px] font-bold uppercase text-slate-400">Stage Gate 4</div>
          <div className="text-sm font-bold text-slate-800 mt-0.5">Quality &amp; UAT</div>
          <div className="text-xl font-extrabold text-amber-600 mt-1">{loading ? '...' : govOverview?.stage_gates?.gate_4_uat_deliverables ?? uatSignoffs.length}</div>
          <div className="text-[10px] text-emerald-600">
            {govOverview?.governance_metrics?.uat_pass_rate_pct !== null && govOverview?.governance_metrics?.uat_pass_rate_pct !== undefined
              ? `${govOverview.governance_metrics.uat_pass_rate_pct}% Passed Sign-Offs`
              : 'Client UAT Sign-offs'}
          </div>
        </button>
        <button type="button" onClick={() => setActiveTab('uat')} className="text-left bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm border-t-4 border-t-emerald-600 hover:border-emerald-400 transition">
          <div className="text-[10px] font-bold uppercase text-slate-400">Stage Gate 5</div>
          <div className="text-sm font-bold text-slate-800 mt-0.5">Closure &amp; Lessons</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">{loading ? '...' : govOverview?.stage_gates?.gate_5_closures_completed ?? closures.length}</div>
          <div className="text-[10px] text-emerald-600">Accepted &amp; Handed Over</div>
        </button>
      </div>

      {/* 8 Internal PMO Sub-Tabs */}
      <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'portfolio' as PMOTab, label: '1. Projects Portfolio', icon: 'fa-folder-open' },
            { id: 'sprint' as PMOTab, label: '2. Sprint Execution Board', icon: 'fa-bars-staggered' },
            { id: 'stage1' as PMOTab, label: '3. Stage-Gate 1: Intake', icon: 'fa-inbox' },
            { id: 'stage2' as PMOTab, label: '4. Stage-Gate 2: Charters', icon: 'fa-file-contract' },
            { id: 'capacity' as PMOTab, label: '5. Resource Capacity Plan', icon: 'fa-people-arrows' },
            { id: 'steerco' as PMOTab, label: '6. SteerCo Action Register', icon: 'fa-gavel' },
            { id: 'uat' as PMOTab, label: '7. Stage-Gate 4: UAT Sign-off', icon: 'fa-clipboard-check' },
            { id: 'raid' as PMOTab, label: '8. RAID Log (Risks/Issues)', icon: 'fa-shield-halved' },
          ].map((tab) => (
            <button
              key={tab.id}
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

      {/* Tab Content */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5">
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-400">
            <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading PMO &amp; Enterprise Delivery records...
          </div>
        ) : (
          <>
            {/* 1. Projects Portfolio */}
            {activeTab === 'portfolio' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <i className="fa-solid fa-folder-open text-blue-600" /> Active Projects Portfolio &amp; Financial Health ({filteredProjects.length})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                      placeholder="Search code, project, client..."
                      className="px-3 py-1.5 text-xs border rounded-lg bg-slate-50 w-52"
                    />
                    <select
                      value={projectStatusFilter}
                      onChange={(e) => setProjectStatusFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs border rounded-lg bg-slate-50"
                    >
                      <option value="ALL">All Statuses</option>
                      {Array.from(new Set(projects.map((p) => p.status).filter(Boolean))).map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    <button
                      onClick={() => setModal('project')}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold"
                    >
                      + New Project
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Project Code</th>
                        <th className="p-3">Project Name &amp; Client</th>
                        <th className="p-3">Contract Value</th>
                        <th className="p-3">Progress</th>
                        <th className="p-3">Delivery Lead</th>
                        <th className="p-3">Timeline</th>
                        <th className="p-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredProjects.length === 0 ? (
                        <tr><td colSpan={7} className="p-6 text-center text-slate-400">No projects match your filter.</td></tr>
                      ) : (
                        filteredProjects.map((p) => {
                          const prog =
                            p.estimated_effort_days > 0
                              ? Math.min(100, Math.round(((p.actual_effort_days || 0) / p.estimated_effort_days) * 100))
                              : p.status === 'Completed'
                                ? 100
                                : 50;
                          return (
                            <tr key={p.id} className="hover:bg-slate-50 transition">
                              <td className="p-3 font-mono font-bold text-blue-600">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedProject(p);
                                    setModal('project_detail');
                                  }}
                                  className="hover:underline text-left"
                                >
                                  {p.project_code}
                                </button>
                              </td>
                              <td className="p-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedProject(p);
                                    setModal('project_detail');
                                  }}
                                  className="font-bold text-slate-900 hover:text-blue-700 text-left"
                                >
                                  {p.name}
                                </button>
                                <div className="text-[11px] text-slate-400">{p.client_name} &bull; {p.project_type}</div>
                              </td>
                              <td className="p-3 font-semibold text-slate-800">{formatINR(p.budget_inr || 0)}</td>
                              <td className="p-3">
                                <div className="flex items-center gap-2">
                                  <div className="w-24 bg-slate-200 h-1.5 rounded-full overflow-hidden">
                                    <div className="bg-blue-600 h-full rounded-full" style={{ width: `${prog}%` }} />
                                  </div>
                                  <span className="font-bold text-slate-700">{prog}%</span>
                                </div>
                              </td>
                              <td className="p-3 font-medium text-slate-700">{p.project_manager}</td>
                              <td className="p-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                {formatDate(p.start_date)} &rarr; {formatDate(p.target_end_date)}
                              </td>
                              <td className="p-3">
                                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10px]">
                                  {p.status}
                                </span>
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

            {/* 2. Sprint Execution Board */}
            {activeTab === 'sprint' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <i className="fa-solid fa-bars-staggered text-blue-600" /> Sprint Execution Board ({filteredTasks.length} WBS Tasks)
                    </h3>
                    <p className="text-xs text-slate-500">Move tasks across To Do, In Progress, and Done / Verified.</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(() => {
                      const vel = govOverview?.velocity;
                      if (vel && vel.committed_story_points > 0) {
                        return (
                          <span className="px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-[11px] font-bold">
                            Velocity: {vel.completed_story_points} / {vel.committed_story_points} Story Points ({vel.burn_up_pct}% Burn-up)
                          </span>
                        );
                      }
                      const totalH = filteredTasks.reduce((s, t) => s + Number(t.estimated_hours || 0), 0);
                      const doneH = filteredTasks
                        .filter((t) => t.status === 'Done')
                        .reduce((s, t) => s + Number(t.estimated_hours || 0), 0);
                      const burn = totalH > 0 ? Math.round((doneH / totalH) * 100) : null;
                      return (
                        <span className="px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200 text-[11px] font-bold">
                          Burn-up: {burn !== null ? `${doneH}h / ${totalH}h (${burn}%)` : 'N/A (No Tasks)'}
                        </span>
                      );
                    })()}
                    <select
                      value={sprintProjectFilter}
                      onChange={(e) => setSprintProjectFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs border rounded-lg bg-slate-50"
                    >
                      <option value="ALL">All Projects</option>
                      {projects.map((p) => (
                        <option key={p.id} value={String(p.id)}>{p.project_code}</option>
                      ))}
                    </select>
                    <button
                      onClick={() => setModal('task')}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold"
                    >
                      + Add WBS Task
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                  {[
                    { key: 'To Do' as const, label: 'To Do', boxClass: 'bg-slate-100 border-slate-200', titleClass: 'text-slate-700' },
                    { key: 'In Progress' as const, label: 'In Progress', boxClass: 'bg-blue-50 border-blue-200', titleClass: 'text-blue-800' },
                    { key: 'Review' as const, label: 'Review', boxClass: 'bg-amber-50 border-amber-200', titleClass: 'text-amber-800' },
                    { key: 'Done' as const, label: 'Done / Verified', boxClass: 'bg-emerald-50 border-emerald-200', titleClass: 'text-emerald-800' },
                  ].map((col) => {
                    const colTasks = filteredTasks.filter((t) => (t.status || 'To Do') === col.key);
                    return (
                      <div key={col.key} className={`p-4 rounded-xl border ${col.boxClass} space-y-3`}>
                        <div className="flex justify-between items-center">
                          <span className={`font-bold text-xs uppercase tracking-wider ${col.titleClass}`}>{col.label}</span>
                          <span className="px-2 py-0.5 rounded-full bg-white text-[10px] font-bold text-slate-700 border">{colTasks.length}</span>
                        </div>
                        {colTasks.length === 0 ? (
                          <div className="p-4 text-center text-[11px] text-slate-400 bg-white/60 rounded-lg border border-dashed">No tasks</div>
                        ) : (
                          colTasks.map((t) => (
                            <div key={t.id} className="bg-white p-3 rounded-lg border border-slate-200 shadow-xs space-y-2 text-xs">
                              <div className="flex justify-between items-center">
                                <span className="font-mono text-[10px] font-bold text-blue-600">{t.wbs_code}</span>
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-semibold">{t.estimated_hours}h</span>
                              </div>
                              <div className="font-bold text-slate-900">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedTask({ ...t });
                                    setModal('task_detail');
                                  }}
                                  className="text-left hover:text-blue-700"
                                >
                                  {t.task_name}
                                </button>
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {t.assigned_to} &bull; {t.sprint_phase}
                              </div>
                              <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-100">
                                {(['To Do', 'In Progress', 'Review', 'Done'] as const)
                                  .filter((s) => s !== col.key)
                                  .map((target) => (
                                    <button
                                      key={target}
                                      disabled={busy}
                                      onClick={() => handleMoveTask(t.id, target as any)}
                                      className="px-2 py-0.5 bg-slate-100 hover:bg-blue-600 hover:text-white rounded text-[10px] font-bold transition"
                                    >
                                      &rarr; {target}
                                    </button>
                                  ))}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. Stage-Gate 1: Intake */}
            {activeTab === 'stage1' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-slate-900 text-sm">Stage-Gate 1: Project Intake &amp; Business Cases ({intakes.length})</h3>
                  <button onClick={() => setModal('intake')} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">
                    + New Intake
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Intake Code</th>
                        <th className="p-3">Project Name</th>
                        <th className="p-3">Client / Sponsor</th>
                        <th className="p-3">Strategic Fit</th>
                        <th className="p-3 text-right">Est. Budget</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Stage-Gate Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {intakes.length === 0 ? (
                        <tr><td colSpan={7} className="p-6 text-center text-slate-400">No project intakes logged.</td></tr>
                      ) : (
                        intakes.map((i) => {
                          const isApproved = (i.intake_status || '').toLowerCase().includes('approved');
                          const isRejected = (i.intake_status || '').toLowerCase().includes('rejected');
                          return (
                            <tr key={i.id}>
                              <td className="p-3 font-mono font-bold text-blue-700">{i.intake_code}</td>
                              <td className="p-3 font-bold text-slate-900">{i.project_name}</td>
                              <td className="p-3">{i.client_or_internal} &bull; {i.sponsor}</td>
                              <td className="p-3">{i.strategic_fit}</td>
                              <td className="p-3 text-right font-mono font-bold">{formatINR(i.estimated_budget_inr)}</td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${isApproved ? 'bg-emerald-100 text-emerald-800' : isRejected ? 'bg-rose-100 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>
                                  {i.intake_status}
                                </span>
                              </td>
                              <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                                {!isApproved && !isRejected && canManage && (
                                  <>
                                    <button
                                      disabled={busy}
                                      onClick={() => handlePromoteIntake(i.id)}
                                      className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded text-[10px] font-bold transition"
                                    >
                                      Approve &rarr; Gate 2
                                    </button>
                                    <button
                                      disabled={busy}
                                      onClick={() => handlePatchRowStatus(`/api/v1/pmo/intakes/${i.id}/status`, 'Deferred', 'Intake')}
                                      className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-[10px] font-bold transition"
                                    >
                                      Defer
                                    </button>
                                  </>
                                )}
                                {isApproved && (
                                  <button
                                    onClick={() => setActiveTab('stage2')}
                                    className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded text-[10px] font-bold transition"
                                  >
                                    View Charter &rarr;
                                  </button>
                                )}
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

            {/* 4. Stage-Gate 2: Charters */}
            {activeTab === 'stage2' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-slate-900 text-sm">Stage-Gate 2: Baselined Project Charters ({charters.length})</h3>
                  <button onClick={() => setModal('charter')} className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold">
                    + New Charter
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Charter Ref</th>
                        <th className="p-3">Project</th>
                        <th className="p-3">Problem / Opportunity</th>
                        <th className="p-3">Success Criteria</th>
                        <th className="p-3">Signoff Authority</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Stage-Gate Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {charters.length === 0 ? (
                        <tr><td colSpan={7} className="p-6 text-center text-slate-400">No project charters baselined.</td></tr>
                      ) : (
                        charters.map((c) => {
                          const isBaselined = (c.signoff_status || '').toLowerCase().includes('baselined') || (c.signoff_status || '').toLowerCase().includes('approved');
                          return (
                            <tr key={c.id}>
                              <td className="p-3 font-mono font-bold text-indigo-700">{c.charter_code}</td>
                              <td className="p-3 font-medium">{projectNameById(c.project_id)}</td>
                              <td className="p-3 text-slate-600 max-w-xs truncate">{c.problem_statement}</td>
                              <td className="p-3 text-slate-600 max-w-xs truncate">{c.measurable_success_criteria}</td>
                              <td className="p-3">{c.signed_off_by}</td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${isBaselined ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                                  {c.signoff_status}
                                </span>
                              </td>
                              <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                                {!isBaselined && canManage && (
                                  <button
                                    disabled={busy}
                                    onClick={() => handleSignoffCharter(c.id)}
                                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded text-[10px] font-bold transition"
                                  >
                                    Baseline &rarr; Gate 3
                                  </button>
                                )}
                                <button
                                  onClick={() => {
                                    setSprintProjectFilter(String(c.project_id));
                                    setActiveTab('sprint');
                                  }}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-blue-100 text-blue-700 rounded text-[10px] font-bold transition"
                                >
                                  Sprint Board &rarr;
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

            {/* 5. Resource Capacity Plan */}
            {activeTab === 'capacity' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="font-bold text-slate-900 text-sm">Resource Capacity &amp; Skills Allocation Plan ({capacity.length})</h3>
                  <button onClick={() => setModal('capacity')} className="px-3 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-bold">
                    + Add Allocation
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Role</th>
                        <th className="p-3">Resource Name</th>
                        <th className="p-3">Project</th>
                        <th className="p-3 text-right">Required (h)</th>
                        <th className="p-3 text-right">Available (h)</th>
                        <th className="p-3 text-right">Util %</th>
                        <th className="p-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {capacity.length === 0 ? (
                        <tr><td colSpan={7} className="p-6 text-center text-slate-400">No capacity allocations recorded.</td></tr>
                      ) : (
                        capacity.map((c) => (
                          <tr key={c.id}>
                            <td className="p-3 font-bold text-slate-900">{c.role_title}</td>
                            <td className="p-3">{c.person_or_vendor} ({c.skill_area})</td>
                            <td className="p-3">{projectNameById(c.project_id)}</td>
                            <td className="p-3 text-right font-mono">{c.required_hours}h</td>
                            <td className="p-3 text-right font-mono">{c.available_hours}h</td>
                            <td className="p-3 text-right font-mono font-bold">{c.utilization_pct}%</td>
                            <td className="p-3"><span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-bold text-[10px]">{c.status}</span></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 6. SteerCo Action Register */}
            {activeTab === 'steerco' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <h3 className="font-bold text-slate-900 text-sm">SteerCo Action &amp; Decision Register ({steerco.length})</h3>
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={steercoStatusFilter}
                      onChange={(e) => setSteercoStatusFilter(e.target.value)}
                      className="px-2.5 py-1.5 text-xs border rounded-lg bg-slate-50"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="Open">Open</option>
                      <option value="Closed">Closed</option>
                      <option value="Approved">Approved</option>
                    </select>
                    <button onClick={() => setModal('steerco')} className="px-3 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold">
                      + Log SteerCo Action
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Type</th>
                        <th className="p-3">Action / Decision</th>
                        <th className="p-3">Meeting</th>
                        <th className="p-3">Owner</th>
                        <th className="p-3">Due Date</th>
                        <th className="p-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {steerco.filter((s) => steercoStatusFilter === 'ALL' || s.status === steercoStatusFilter).length === 0 ? (
                        <tr><td colSpan={6} className="p-6 text-center text-slate-400">No SteerCo actions or decisions match filter.</td></tr>
                      ) : (
                        steerco
                          .filter((s) => steercoStatusFilter === 'ALL' || s.status === steercoStatusFilter)
                          .map((s) => {
                            const overdue = Boolean(s.due_date && s.due_date < todayStr && s.status !== 'Closed');
                            return (
                              <tr key={s.id} className={overdue ? 'bg-rose-50/40' : ''}>
                                <td className="p-3 font-mono font-bold text-amber-700">{s.item_type}</td>
                                <td className="p-3 font-bold text-slate-900">{s.title_or_decision}</td>
                                <td className="p-3">{s.source_meeting}</td>
                                <td className="p-3">{s.owner}</td>
                                <td className="p-3 font-mono">
                                  {s.due_date || '-'}
                                  {overdue && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-bold">OVERDUE</span>}
                                </td>
                                <td className="p-3">
                                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">{s.status}</span>
                                  {s.status !== 'Closed' && canManage && (
                                    <button
                                      onClick={() => handlePatchRowStatus(`/api/v1/pmo/actions-decisions/${s.id}`, 'Closed', 'SteerCo action')}
                                      className="ml-2 px-2 py-0.5 rounded bg-slate-100 hover:bg-emerald-100 text-slate-700 text-[10px] font-bold"
                                    >
                                      Close
                                    </button>
                                  )}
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

            {/* 7. Stage-Gate 4: UAT Sign-off & Stage-Gate 5: Closure */}
            {activeTab === 'uat' && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-slate-900 text-sm">Stage-Gate 4: Quality &amp; Client UAT Sign-offs ({uatSignoffs.length})</h3>
                    <button onClick={() => setModal('uat')} className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold">
                      + Log UAT Sign-off
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">Project</th>
                          <th className="p-3">Deliverable</th>
                          <th className="p-3">Review Type</th>
                          <th className="p-3">QA Lead</th>
                          <th className="p-3">Client Reviewer</th>
                          <th className="p-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {uatSignoffs.length === 0 ? (
                          <tr><td colSpan={6} className="p-6 text-center text-slate-400">No UAT sign-offs recorded.</td></tr>
                        ) : (
                          uatSignoffs.map((u) => (
                            <tr key={u.id}>
                              <td className="p-3 font-medium">{projectNameById(u.project_id)}</td>
                              <td className="p-3 font-bold text-slate-900">{u.deliverable_name}</td>
                              <td className="p-3">{u.test_or_review_type}</td>
                              <td className="p-3">{u.test_lead}</td>
                              <td className="p-3">{u.client_reviewer}</td>
                              <td className="p-3">
                                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">{u.status}</span>
                                {u.status !== 'Passed' && canManage && (
                                  <button
                                    onClick={() => handlePatchRowStatus(`/api/v1/pmo/quality-uat/${u.id}`, 'Passed', 'UAT sign-off')}
                                    className="ml-2 px-2 py-0.5 rounded bg-slate-100 hover:bg-emerald-100 text-slate-700 text-[10px] font-bold"
                                  >
                                    Mark Passed
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Stage-Gate 5: Closure & Lessons Learned */}
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-slate-900 text-sm">Stage-Gate 5: Project Closure &amp; Lessons Learned ({closures.length})</h3>
                    <button onClick={() => setModal('closure')} className="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-bold">
                      + Log Closure
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">Project</th>
                          <th className="p-3">Closure Area</th>
                          <th className="p-3">Description</th>
                          <th className="p-3">Evidence</th>
                          <th className="p-3">Owner</th>
                          <th className="p-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {closures.length === 0 ? (
                          <tr><td colSpan={6} className="p-6 text-center text-slate-400">No project closures recorded yet.</td></tr>
                        ) : (
                          closures.map((cl) => (
                            <tr key={cl.id}>
                              <td className="p-3 font-medium">{projectNameById(cl.project_id)}</td>
                              <td className="p-3 font-bold text-slate-900">{cl.closure_area}</td>
                              <td className="p-3 text-slate-600">{cl.description}</td>
                              <td className="p-3">{cl.evidence_signoff}</td>
                              <td className="p-3">{cl.owner}</td>
                              <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">{cl.closure_status}</span></td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* 8. RAID Log */}
            {activeTab === 'raid' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <h3 className="font-bold text-slate-900 text-sm">RAID Log: Risks, Assumptions, Issues &amp; Dependencies ({raidLogs.length})</h3>
                  <div className="flex flex-wrap gap-2">
                    <select value={raidTypeFilter} onChange={(e) => setRaidTypeFilter(e.target.value)} className="px-2.5 py-1.5 text-xs border rounded-lg bg-slate-50">
                      <option value="ALL">All Types</option>
                      <option value="Risk">Risk</option>
                      <option value="Assumption">Assumption</option>
                      <option value="Issue">Issue</option>
                      <option value="Dependency">Dependency</option>
                    </select>
                    <select value={raidSeverityFilter} onChange={(e) => setRaidSeverityFilter(e.target.value)} className="px-2.5 py-1.5 text-xs border rounded-lg bg-slate-50">
                      <option value="ALL">All Severities</option>
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                    </select>
                    <button onClick={() => setModal('raid')} className="px-3 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold">
                      + Log RAID Item
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Type</th>
                        <th className="p-3">Title</th>
                        <th className="p-3">Project</th>
                        <th className="p-3">Severity</th>
                        <th className="p-3">Mitigation Plan</th>
                        <th className="p-3">Owner</th>
                        <th className="p-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {raidLogs.filter((r) => (raidTypeFilter === 'ALL' || r.item_type === raidTypeFilter) && (raidSeverityFilter === 'ALL' || r.severity_impact === raidSeverityFilter)).length === 0 ? (
                        <tr><td colSpan={7} className="p-6 text-center text-slate-400">No RAID items match your filter.</td></tr>
                      ) : (
                        raidLogs
                          .filter((r) => (raidTypeFilter === 'ALL' || r.item_type === raidTypeFilter) && (raidSeverityFilter === 'ALL' || r.severity_impact === raidSeverityFilter))
                          .map((r) => (
                            <tr key={r.id}>
                              <td className="p-3 font-mono font-bold text-rose-700">{r.item_type}</td>
                              <td className="p-3 font-bold text-slate-900">{r.title}</td>
                              <td className="p-3">{projectNameById(r.project_id)}</td>
                              <td className="p-3">
                                <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                  r.severity_impact === 'High' || r.severity_impact === 'Critical'
                                    ? 'bg-rose-100 text-rose-800'
                                    : 'bg-amber-100 text-amber-800'
                                }`}>
                                  {r.severity_impact}
                                </span>
                              </td>
                              <td className="p-3 text-slate-600 max-w-xs truncate">{r.mitigation_plan || '-'}</td>
                              <td className="p-3">{r.owner}</td>
                              <td className="p-3">
                                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">{r.status}</span>
                                {r.status === 'Open' && canManage && (
                                  <button
                                    onClick={() => handlePatchRowStatus(`/api/v1/pmo/raid-items/${r.id}`, 'Mitigated', 'RAID item')}
                                    className="ml-2 px-2 py-0.5 rounded bg-slate-100 hover:bg-emerald-100 text-slate-700 text-[10px] font-bold"
                                  >
                                    Mitigate
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Modal: New Project Intake */}
      {modal === 'intake' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) =>
              handleSubmit(
                e,
                '/api/v1/pmo/intakes',
                {
                  ...intakeForm,
                  intake_code: intakeForm.intake_code.trim() || `ADT-INTK-${new Date().getFullYear()}-${String(intakes.length + 1).padStart(3, '0')}`,
                  estimated_budget_inr: parseFloat(intakeForm.estimated_budget_inr) || 0,
                },
                'Project Intake submitted!',
                'stage1'
              )
            }
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden"
          >
            <div className="bg-white border-b border-slate-100 px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-inbox text-blue-600" /> Register Stage-Gate 1 Project Intake
              </h3>
              <button type="button" onClick={() => setModal(null)} aria-label="Close intake modal" className="text-slate-400 hover:text-slate-700"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Intake Code</label>
                  <input value={intakeForm.intake_code} onChange={(e) => setIntakeForm({ ...intakeForm, intake_code: e.target.value })} placeholder="ADT-INTK-2026-003" className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Strategic Fit</label>
                  <select value={intakeForm.strategic_fit} onChange={(e) => setIntakeForm({ ...intakeForm, strategic_fit: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                    <option value="High">High Strategic Fit</option>
                    <option value="Medium">Medium Strategic Fit</option>
                    <option value="Core Compliance">Core Compliance</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Project Name</label>
                <input required value={intakeForm.project_name} onChange={(e) => setIntakeForm({ ...intakeForm, project_name: e.target.value })} placeholder="e.g. NextGen Microservices & Cloud Transformation" className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Project Sponsor</label>
                  <input value={intakeForm.sponsor} onChange={(e) => setIntakeForm({ ...intakeForm, sponsor: e.target.value })} placeholder="Varadi Vijay (Sole Director)" className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Client / Target</label>
                  <input value={intakeForm.client_or_internal} onChange={(e) => setIntakeForm({ ...intakeForm, client_or_internal: e.target.value })} placeholder="Zenith Global Corp" className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Expected Business Value / ROI</label>
                <input value={intakeForm.expected_value} onChange={(e) => setIntakeForm({ ...intakeForm, expected_value: e.target.value })} placeholder="Direct contract revenue & recurring ARR expansion" className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Estimated Budget (INR)</label>
                <input type="number" min={0} value={intakeForm.estimated_budget_inr} onChange={(e) => setIntakeForm({ ...intakeForm, estimated_budget_inr: e.target.value })} placeholder="1800000" className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-4 bg-white border-t border-slate-100 flex justify-end gap-3">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-2 text-slate-600 hover:text-slate-900 rounded-lg text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm">Save Intake</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: New Project */}
      {modal === 'project' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form
            onSubmit={(e) =>
              handleSubmit(
                e,
                '/api/v1/pmo/projects',
                {
                  ...projectForm,
                  project_code: projectForm.project_code.trim() || `PRJ-${Math.floor(100 + Math.random() * 899)}`,
                  budget_inr: parseFloat(projectForm.budget_inr) || 0,
                  estimated_effort_days: parseFloat(projectForm.estimated_effort_days) || 30,
                },
                'Project created in Portfolio!',
                'portfolio'
              )
            }
            className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden"
          >
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Create Active Project</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block font-bold mb-1">Project Code (Auto)</label>
                <input readOnly value={projectForm.project_code || 'Auto-generated'} className="w-full px-3 py-2 border rounded-lg bg-slate-50 text-slate-500 font-mono" />
              </div>
              <div>
                <label className="block font-bold mb-1">Client *</label>
                <input list="pmo-client-list" required placeholder="Select or enter Client..." value={projectForm.client_name} onChange={(e) => setProjectForm({ ...projectForm, client_name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                <datalist id="pmo-client-list">
                  <option value="Asperion Internal" />
                </datalist>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Project Name *</label>
                <input required placeholder="e.g. Enterprise Cloud Migration" value={projectForm.name} onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Delivery Lead *</label>
                <input required placeholder="e.g. Varadi Vijay" value={projectForm.project_manager} onChange={(e) => setProjectForm({ ...projectForm, project_manager: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Project Status</label>
                <select value={(projectForm as any).status || 'Active'} onChange={(e) => setProjectForm({ ...projectForm, status: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg bg-white">
                  <option value="Draft">Draft</option>
                  <option value="Planning">Planning</option>
                  <option value="Active">Active</option>
                  <option value="On Hold">On Hold</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Project Start Date</label>
                <input type="date" value={(projectForm as any).start_date || ''} onChange={(e) => setProjectForm({ ...projectForm, start_date: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Planned End Date</label>
                <input type="date" value={(projectForm as any).end_date || ''} onChange={(e) => setProjectForm({ ...projectForm, end_date: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Contract Value (INR) *</label>
                <input type="number" min={0} required value={(projectForm as any).contract_value_inr ?? projectForm.budget_inr} onChange={(e) => setProjectForm({ ...projectForm, contract_value_inr: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Approved Budget (INR) *</label>
                <input type="number" min={0} required value={projectForm.budget_inr} onChange={(e) => setProjectForm({ ...projectForm, budget_inr: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Billing Type</label>
                <select value={(projectForm as any).billing_type || 'Fixed Price'} onChange={(e) => setProjectForm({ ...projectForm, billing_type: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg bg-white">
                  <option value="Fixed Price">Fixed Price</option>
                  <option value="Time & Material">Time &amp; Material</option>
                  <option value="Milestone Based">Milestone Based</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Project Priority</label>
                <select value={(projectForm as any).priority || 'High'} onChange={(e) => setProjectForm({ ...projectForm, priority: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg bg-white">
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Project Description</label>
                <textarea rows={2} placeholder="Scope and deliverables..." value={(projectForm as any).description || ''} onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">Create Project</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add WBS Task */}
      {modal === 'task' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form
            onSubmit={(e) =>
              handleSubmit(
                e,
                '/api/v1/pmo/tasks',
                {
                  ...taskForm,
                  project_id: Number(taskForm.project_id),
                  wbs_code: taskForm.wbs_code.trim() || `WBS-${Math.floor(100 + Math.random() * 899)}`,
                  estimated_hours: parseFloat(taskForm.estimated_hours) || 8,
                },
                'WBS Task added to Sprint Board!',
                'sprint'
              )
            }
            className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden"
          >
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Add Sprint WBS Task</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block font-bold mb-1">Project *</label>
                <select required value={taskForm.project_id} onChange={(e) => setTaskForm({ ...taskForm, project_id: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white">
                  <option value="">Select Active Project...</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.project_code} &mdash; {p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Task Name *</label>
                <input required placeholder="e.g. Implement OAuth2 Token Refresh" value={taskForm.task_name} onChange={(e) => setTaskForm({ ...taskForm, task_name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Task Description</label>
                <textarea rows={2} placeholder="Acceptance criteria and notes..." value={(taskForm as any).description || ''} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block font-bold mb-1">Assigned To *</label><input required placeholder="e.g. Varadi Vijay" value={taskForm.assigned_to} onChange={(e) => setTaskForm({ ...taskForm, assigned_to: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                <div><label className="block font-bold mb-1">Estimated Hours *</label><input type="number" min={0.5} step="0.5" required value={taskForm.estimated_hours} onChange={(e) => setTaskForm({ ...taskForm, estimated_hours: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold mb-1">Priority</label>
                  <select value={(taskForm as any).priority || 'Medium'} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value } as any)} className="w-full px-2 py-2 border rounded-lg bg-white">
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <div><label className="block font-bold mb-1">Start Date</label><input type="date" value={(taskForm as any).start_date || ''} onChange={(e) => setTaskForm({ ...taskForm, start_date: e.target.value } as any)} className="w-full px-2 py-2 border rounded-lg" /></div>
                <div><label className="block font-bold mb-1">Due Date</label><input type="date" value={(taskForm as any).due_date || ''} onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value } as any)} className="w-full px-2 py-2 border rounded-lg" /></div>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">Add Task</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Record SteerCo Action Item or Decision */}
      {modal === 'steerco' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) =>
              handleSubmit(
                e,
                '/api/v1/pmo/actions-decisions',
                {
                  ...steercoForm,
                  project_id: Number(steercoForm.project_id) || (projects[0]?.id ?? 1),
                },
                'SteerCo action logged!',
                'steerco'
              )
            }
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden"
          >
            <div className="bg-white border-b border-slate-100 px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-gavel text-purple-600" /> Record SteerCo Action Item or Decision
              </h3>
              <button type="button" onClick={() => setModal(null)} aria-label="Close steerco modal" className="text-slate-400 hover:text-slate-700"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Entry Type</label>
                  <select value={steercoForm.item_type} onChange={(e) => setSteercoForm({ ...steercoForm, item_type: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                    <option value="Action">Action Item</option>
                    <option value="Decision">Decision</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Source Meeting</label>
                  <input value={steercoForm.source_meeting} onChange={(e) => setSteercoForm({ ...steercoForm, source_meeting: e.target.value })} placeholder="Weekly SteerCo Meeting" className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Action / Decision Summary</label>
                <input required value={steercoForm.title_or_decision} onChange={(e) => setSteercoForm({ ...steercoForm, title_or_decision: e.target.value })} placeholder="e.g. Approved database indexing migration for multi-tenant scalability" className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assigned Owner</label>
                  <input value={steercoForm.owner} onChange={(e) => setSteercoForm({ ...steercoForm, owner: e.target.value })} placeholder="Vikram Rathore (PMO Lead)" className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Target Due Date</label>
                  <input type="date" value={steercoForm.due_date} onChange={(e) => setSteercoForm({ ...steercoForm, due_date: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-white border-t border-slate-100 flex justify-end gap-3">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-2 text-slate-600 hover:text-slate-900 rounded-lg text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold shadow-sm">Record Item</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Charter, Capacity, UAT, RAID */}
      {(modal === 'charter' || modal === 'capacity' || modal === 'uat' || modal === 'raid') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form
            onSubmit={(e) => {
              if (modal === 'charter') {
                handleSubmit(e, '/api/v1/pmo/charters', {
                  ...charterForm,
                  project_id: Number(charterForm.project_id),
                  charter_code: charterForm.charter_code.trim() || `CHR-${Math.floor(100 + Math.random() * 899)}`,
                }, 'Charter baselined!', 'stage2');
              } else if (modal === 'capacity') {
                handleSubmit(e, '/api/v1/pmo/capacity-plan', {
                  ...capForm,
                  project_id: Number(capForm.project_id),
                  required_hours: parseFloat(capForm.required_hours) || 80,
                  available_hours: parseFloat(capForm.available_hours) || 80,
                }, 'Capacity allocation added!', 'capacity');
              } else if (modal === 'uat') {
                handleSubmit(e, '/api/v1/pmo/quality-uat', {
                  ...uatForm,
                  project_id: Number(uatForm.project_id),
                }, 'UAT sign-off logged!', 'uat');
              } else {
                handleSubmit(e, '/api/v1/pmo/raid-items', {
                  ...raidForm,
                  project_id: Number(raidForm.project_id),
                }, 'RAID item logged!', 'raid');
              }
            }}
            className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden"
          >
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm uppercase">{modal} Entry</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Project *</label>
                <select
                  required
                  value={
                    modal === 'charter' ? charterForm.project_id :
                    modal === 'capacity' ? capForm.project_id :
                    modal === 'uat' ? uatForm.project_id : raidForm.project_id
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    if (modal === 'charter') setCharterForm({ ...charterForm, project_id: v });
                    else if (modal === 'capacity') setCapForm({ ...capForm, project_id: v });
                    else if (modal === 'uat') setUatForm({ ...uatForm, project_id: v });
                    else setRaidForm({ ...raidForm, project_id: v });
                  }}
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.project_code} &mdash; {p.name}</option>)}
                </select>
              </div>
              {modal === 'charter' && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold mb-1">Charter Ref (Auto)</label>
                      <input readOnly value={charterForm.charter_code || 'Auto-generated'} className="w-full px-3 py-2 border rounded-lg bg-slate-50 text-slate-500 font-mono" />
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Priority</label>
                      <select value={(charterForm as any).priority || 'High'} onChange={(e) => setCharterForm({ ...charterForm, priority: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg bg-white">
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                      </select>
                    </div>
                  </div>
                  <div><label className="block font-bold mb-1">Problem Statement *</label><textarea required rows={2} placeholder="Describe the business problem or opportunity..." value={charterForm.problem_statement} onChange={(e) => setCharterForm({ ...charterForm, problem_statement: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                  <div><label className="block font-bold mb-1">Success Criteria *</label><textarea required rows={2} placeholder="Measurable KPIs and acceptance criteria..." value={charterForm.measurable_success_criteria} onChange={(e) => setCharterForm({ ...charterForm, measurable_success_criteria: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                  <div><label className="block font-bold mb-1">Scope Included *</label><textarea required rows={2} placeholder="In-scope deliverables..." value={charterForm.scope_included} onChange={(e) => setCharterForm({ ...charterForm, scope_included: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                  <div><label className="block font-bold mb-1">Scope Excluded</label><textarea rows={2} placeholder="Out-of-scope items..." value={(charterForm as any).scope_excluded || ''} onChange={(e) => setCharterForm({ ...charterForm, scope_excluded: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" /></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="block font-bold mb-1">Target Start Date</label><input type="date" value={(charterForm as any).target_start_date || ''} onChange={(e) => setCharterForm({ ...charterForm, target_start_date: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" /></div>
                    <div><label className="block font-bold mb-1">Target Completion Date</label><input type="date" value={(charterForm as any).target_end_date || ''} onChange={(e) => setCharterForm({ ...charterForm, target_end_date: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" /></div>
                  </div>
                  <div><label className="block font-bold mb-1">Estimated Budget (INR)</label><input type="number" min={0} value={(charterForm as any).estimated_budget_inr || ''} onChange={(e) => setCharterForm({ ...charterForm, estimated_budget_inr: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" /></div>
                </>
              )}
              {modal === 'capacity' && (
                <>
                  <div><label className="block font-bold mb-1">Resource Name *</label><input required placeholder="e.g. Varadi Vijay" value={capForm.person_or_vendor} onChange={(e) => setCapForm({ ...capForm, person_or_vendor: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                  <div><label className="block font-bold mb-1">Role Title *</label><input required placeholder="e.g. Principal Architect" value={capForm.role_title} onChange={(e) => setCapForm({ ...capForm, role_title: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="block font-bold mb-1">Required (h) *</label><input type="number" min={0} step="0.5" required value={capForm.required_hours} onChange={(e) => setCapForm({ ...capForm, required_hours: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                    <div><label className="block font-bold mb-1">Available (h) *</label><input type="number" min={0} step="0.5" required value={capForm.available_hours} onChange={(e) => setCapForm({ ...capForm, available_hours: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="block font-bold mb-1">Allocation Start Date</label><input type="date" value={(capForm as any).start_date || ''} onChange={(e) => setCapForm({ ...capForm, start_date: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" /></div>
                    <div><label className="block font-bold mb-1">Allocation End Date</label><input type="date" value={(capForm as any).end_date || ''} onChange={(e) => setCapForm({ ...capForm, end_date: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" /></div>
                  </div>
                  <div><label className="block font-bold mb-1">Allocation Notes</label><textarea rows={2} placeholder="Optional allocation notes..." value={(capForm as any).notes || ''} onChange={(e) => setCapForm({ ...capForm, notes: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" /></div>
                </>
              )}
              {modal === 'uat' && (
                <>
                  <div><label className="block font-bold mb-1">Deliverable Name *</label><input required value={uatForm.deliverable_name} onChange={(e) => setUatForm({ ...uatForm, deliverable_name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                  <div><label className="block font-bold mb-1">Acceptance Criteria *</label><input required value={uatForm.acceptance_criteria} onChange={(e) => setUatForm({ ...uatForm, acceptance_criteria: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block font-bold mb-1">Review Type *</label>
                      <select value={(uatForm as any).review_type || 'UAT Sign-off'} onChange={(e) => setUatForm({ ...uatForm, review_type: e.target.value } as any)} className="w-full px-2 py-2 border rounded-lg bg-white">
                        <option value="UAT Sign-off">UAT Sign-off</option>
                        <option value="QA Regression">QA Regression</option>
                        <option value="Security Gate">Security Gate</option>
                        <option value="Go-Live Readiness">Go-Live Readiness</option>
                      </select>
                    </div>
                    <div><label className="block font-bold mb-1">QA Lead *</label><input required placeholder="e.g. Priya Nair" value={(uatForm as any).qa_lead || ''} onChange={(e) => setUatForm({ ...uatForm, qa_lead: e.target.value } as any)} className="w-full px-2 py-2 border rounded-lg" /></div>
                    <div><label className="block font-bold mb-1">Client Reviewer *</label><input required placeholder="e.g. Client Sponsor" value={(uatForm as any).client_reviewer || ''} onChange={(e) => setUatForm({ ...uatForm, client_reviewer: e.target.value } as any)} className="w-full px-2 py-2 border rounded-lg" /></div>
                  </div>
                </>
              )}
              {modal === 'raid' && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-bold mb-1">Type *</label>
                      <select value={(raidForm as any).raid_type || 'Risk'} onChange={(e) => setRaidForm({ ...raidForm, raid_type: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg bg-white">
                        <option value="Risk">Risk</option>
                        <option value="Assumption">Assumption</option>
                        <option value="Issue">Issue</option>
                        <option value="Dependency">Dependency</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold mb-1">Severity *</label>
                      <select value={(raidForm as any).severity || 'High'} onChange={(e) => setRaidForm({ ...raidForm, severity: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg bg-white">
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                      </select>
                    </div>
                  </div>
                  <div><label className="block font-bold mb-1">Title *</label><input required value={raidForm.title} onChange={(e) => setRaidForm({ ...raidForm, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                  <div><label className="block font-bold mb-1">Description</label><textarea rows={2} value={(raidForm as any).description || ''} onChange={(e) => setRaidForm({ ...raidForm, description: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" /></div>
                  <div><label className="block font-bold mb-1">Mitigation Plan</label><textarea rows={2} value={raidForm.mitigation_plan} onChange={(e) => setRaidForm({ ...raidForm, mitigation_plan: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div><label className="block font-bold mb-1">Owner</label><input value={(raidForm as any).owner || ''} onChange={(e) => setRaidForm({ ...raidForm, owner: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg" placeholder="e.g. Varadi Vijay" /></div>
                    <div>
                      <label className="block font-bold mb-1">Status</label>
                      <select value={(raidForm as any).status || 'Open'} onChange={(e) => setRaidForm({ ...raidForm, status: e.target.value } as any)} className="w-full px-3 py-2 border rounded-lg bg-white">
                        <option value="Open">Open</option>
                        <option value="Mitigating">Mitigating</option>
                        <option value="Closed">Closed</option>
                      </select>
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">Save</button>
            </div>
          </form>
        </div>
      )}
      {/* Modal: Project Dossier */}
      {modal === 'project_detail' && selectedProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">{selectedProject.project_code} &mdash; {selectedProject.name}</h3>
              <button onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-2.5 text-xs text-slate-700">
              <div className="grid grid-cols-2 gap-2">
                <div><strong>Client:</strong> {selectedProject.client_name}</div>
                <div><strong>Type:</strong> {selectedProject.project_type}</div>
                <div><strong>Sponsor:</strong> {selectedProject.sponsor}</div>
                <div><strong>Delivery Lead:</strong> {selectedProject.project_manager}</div>
                <div><strong>Start Date:</strong> {formatDate(selectedProject.start_date)}</div>
                <div><strong>Target End:</strong> {formatDate(selectedProject.target_end_date)}</div>
                <div><strong>Contract Budget:</strong> {formatINR(selectedProject.budget_inr)}</div>
                <div><strong>Status:</strong> {selectedProject.status}</div>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end">
              <button onClick={() => setModal(null)} className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Project Closure & Lessons Learned */}
      {modal === 'closure' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form
            onSubmit={(e) =>
              handleSubmit(
                e,
                '/api/v1/pmo/closures',
                { ...closureForm, project_id: Number(closureForm.project_id) },
                'Stage-Gate 5 Closure logged!',
                'uat'
              )
            }
            className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden"
          >
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Stage-Gate 5: Project Closure &amp; Lessons</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Project *</label>
                <select required value={closureForm.project_id} onChange={(e) => setClosureForm({ ...closureForm, project_id: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.project_code} &mdash; {p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Closure Area *</label>
                <select value={closureForm.closure_area} onChange={(e) => setClosureForm({ ...closureForm, closure_area: e.target.value })} className="w-full px-3 py-2 border rounded-lg bg-white">
                  <option value="Client Handover & Sign-off">Client Handover &amp; Sign-off</option>
                  <option value="Financial & Billing Closure">Financial &amp; Billing Closure</option>
                  <option value="Resource Release & KT">Resource Release &amp; KT</option>
                  <option value="Post-Implementation Review">Post-Implementation Review</option>
                  <option value="Archive & Compliance">Archive &amp; Compliance</option>
                </select>
              </div>
              <div><label className="block font-bold mb-1">Description *</label><textarea required rows={2} value={closureForm.description} onChange={(e) => setClosureForm({ ...closureForm, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><label className="block font-bold mb-1">Evidence / Sign-off *</label><input required value={closureForm.evidence_signoff} onChange={(e) => setClosureForm({ ...closureForm, evidence_signoff: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                <div><label className="block font-bold mb-1">Owner *</label><input required value={closureForm.owner} onChange={(e) => setClosureForm({ ...closureForm, owner: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              </div>
              <div><label className="block font-bold mb-1">Lessons Learned</label><textarea rows={2} value={closureForm.lessons_learned_summary} onChange={(e) => setClosureForm({ ...closureForm, lessons_learned_summary: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold">Log Closure</button>
            </div>
          </form>
        </div>
      )}
      {/* Modal: Task Detail / Reassign */}
      {modal === 'task_detail' && selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleUpdateTaskDetails} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">{selectedTask.wbs_code} &mdash; {selectedTask.task_name}</h3>
              <button type="button" onClick={() => setModal(null)} aria-label="Close task modal"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Assigned To</label>
                <input
                  value={selectedTask.assigned_to || ''}
                  onChange={(e) => setSelectedTask({ ...selectedTask, assigned_to: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Sprint Phase</label>
                  <input
                    value={selectedTask.sprint_phase || ''}
                    onChange={(e) => setSelectedTask({ ...selectedTask, sprint_phase: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Status</label>
                  <select
                    value={selectedTask.status || 'To Do'}
                    onChange={(e) => setSelectedTask({ ...selectedTask, status: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg"
                  >
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Review">Review</option>
                    <option value="Done">Done</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy || !canManage} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">Save Task</button>
            </div>
          </form>
        </div>
      )}

      {auditLogs.length > 0 && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-2 text-sm">
            <i className="fa-solid fa-clock-rotate-left text-slate-600" /> PMO &amp; Delivery Audit Trail
          </h3>
          <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
            {auditLogs.map((a) => (
              <div key={a.id} className="flex items-center justify-between border-b border-slate-100 pb-1">
                <div>
                  <span className="font-bold text-slate-800">{a.actor_name}</span>{' '}
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px]">{a.action}</span>{' '}
                  <span className="text-slate-600">{a.details}</span>
                </div>
                <span className="text-slate-400 font-mono text-[11px]">{formatDate(a.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default PMOView;
