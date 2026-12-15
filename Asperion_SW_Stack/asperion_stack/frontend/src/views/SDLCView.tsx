import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { formatDate } from '../utils/formatters';

interface SDLCViewProps {
    persona?: string;
}

type SDLCTab = 'stage1' | 'stage2' | 'stage3' | 'stage4' | 'stage5' | 'stage6' | 'stage7';

function personaToEmail(persona?: string): string {
    switch ((persona || 'director').toLowerCase()) {
        case 'ciso':
            return 'ciso@asperion.in';
        case 'pmo':
            return 'pmo@asperion.in';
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

export const SDLCView: React.FC<SDLCViewProps> = ({ persona = 'director' }) => {
    const userEmail = personaToEmail(persona);
    const canManage = persona.toLowerCase() !== 'employee';
    const authHeaders = useMemo(() => ({ 'X-User-Email': userEmail }), [userEmail]);

    const [activeTab, setActiveTab] = useState<SDLCTab>('stage1');
    const [stageModal, setStageModal] = useState<'stage3' | 'stage4' | 'stage5' | 'stage7' | null>(null);
    const [stageForm, setStageForm] = useState<Record<string, string>>({});
    const [stageSaving, setStageSaving] = useState(false);
    const [reqs, setReqs] = useState<any[]>([]);
    const [adrs, setAdrs] = useState<any[]>([]);
    const [prs, setPrs] = useState<any[]>([]);
    const [pipelines, setPipelines] = useState<any[]>([]);
    const [defects, setDefects] = useState<any[]>([]);
    const [releases, setReleases] = useState<any[]>([]);
    const [observability, setObservability] = useState<any[]>([]);
    const [overview, setOverview] = useState<any>(null);
    const [auditLogs, setAuditLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    // Filters
    const [reqSearch, setReqSearch] = useState('');
    const [reqStatusFilter, setReqStatusFilter] = useState('ALL');
    const [adrSearch, setAdrSearch] = useState('');

    // Modals
    const [reqModalOpen, setReqModalOpen] = useState(false);
    const [editingReq, setEditingReq] = useState<any>(null);
    const [savingReq, setSavingReq] = useState(false);
    const [reqForm, setReqForm] = useState({
        req_code: '',
        title: '',
        category: 'Functional',
        priority: 'Must Have',
        verification_method: 'Automated PyTest',
        acceptance_criteria: '',
        linked_wbs_code: '1.1',
        status: 'Approved',
    });

    const [adrModalOpen, setAdrModalOpen] = useState(false);
    const [selectedAdr, setSelectedAdr] = useState<any>(null);
    const [savingAdr, setSavingAdr] = useState(false);
    const [adrForm, setAdrForm] = useState({
        adr_number: '',
        title: '',
        context: '',
        decision: '',
        consequences: '',
        author: 'Varadi Vijay (Sole Director)',
    });

    const [bugModalOpen, setBugModalOpen] = useState(false);
    const [selectedBug, setSelectedBug] = useState<any>(null);
    const [savingBug, setSavingBug] = useState(false);
    const [bugError, setBugError] = useState<string | null>(null);
    const [bugForm, setBugForm] = useState({
        bug_id: '',
        title: '',
        severity: 'S3-Medium',
        module_affected: 'Frontend UI / Navigation',
        environment: 'Staging / Pre-Prod',
        steps_to_reproduce: '',
        expected_behavior: '',
        actual_behavior: '',
        assigned_engineer: 'Arjun Sharma',
    });

    const [pipeModalOpen, setPipeModalOpen] = useState(false);
    const [pipeBranch, setPipeBranch] = useState('main');
    const [selectedPipe, setSelectedPipe] = useState<any>(null);
    const [triggeringPipe, setTriggeringPipe] = useState(false);

    const [relModalOpen, setRelModalOpen] = useState(false);
    const [savingRel, setSavingRel] = useState(false);
    const [relForm, setRelForm] = useState({
        release_tag: '',
        environment: 'Production',
        deployment_strategy: 'Blue-Green / Zero Downtime',
        change_advisory_board_approval: 'Approved by CAB',
        release_notes: '',
        rollback_plan: 'Automated rollback within 30s',
    });

    const showFeedback = (type: 'success' | 'error', message: string) => {
        setFeedback({ type, message });
        setTimeout(() => setFeedback(null), 5000);
    };

    const loadData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [r1, r2, r3, r4, r5, r6, r7, r8, r9] = await Promise.all([
                axios.get('/api/v1/sdlc/requirements', { headers: authHeaders }),
                axios.get('/api/v1/sdlc/adrs', { headers: authHeaders }),
                axios.get('/api/v1/sdlc/pull-requests', { headers: authHeaders }),
                axios.get('/api/v1/sdlc/pipelines', { headers: authHeaders }),
                axios.get('/api/v1/sdlc/defects', { headers: authHeaders }),
                axios.get('/api/v1/sdlc/releases', { headers: authHeaders }),
                axios.get('/api/v1/sdlc/observability', { headers: authHeaders }),
                axios.get('/api/v1/sdlc/overview', { headers: authHeaders }).catch(() => ({ data: null })),
                axios.get('/api/v1/sdlc/audit-logs?limit=15', { headers: authHeaders }).catch(() => ({ data: [] })),
            ]);
            setReqs(Array.isArray(r1.data) ? r1.data : []);
            setAdrs(Array.isArray(r2.data) ? r2.data : []);
            setPrs(Array.isArray(r3.data) ? r3.data : []);
            setPipelines(Array.isArray(r4.data) ? r4.data : []);
            setDefects(Array.isArray(r5.data) ? r5.data : []);
            setReleases(Array.isArray(r6.data) ? r6.data : []);
            setObservability(Array.isArray(r7.data) ? r7.data : []);
            setOverview(r8.data || null);
            setAuditLogs(Array.isArray(r9.data) ? r9.data : []);
        } catch (err: any) {
            console.error('Error loading SDLC:', err);
            setError(err?.response?.data?.detail || 'Failed to load SDLC & DevSecOps data.');
        } finally {
            setLoading(false);
        }
    }, [authHeaders]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setBugModalOpen(false);
                setReqModalOpen(false);
                setAdrModalOpen(false);
                setPipeModalOpen(false);
                setRelModalOpen(false);
                setSelectedAdr(null);
                setSelectedBug(null);
                setSelectedPipe(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    const openNewBugModal = () => {
        setBugError(null);
        const nextNum = String(defects.length + 1).padStart(3, '0');
        setBugForm({
            bug_id: `BUG-${new Date().getFullYear()}-${nextNum}`,
            title: '',
            severity: 'S3-Medium',
            module_affected: 'Frontend UI / Navigation',
            environment: 'Staging / Pre-Prod',
            steps_to_reproduce: '',
            expected_behavior: '',
            actual_behavior: '',
            assigned_engineer: 'Arjun Sharma',
        });
        setBugModalOpen(true);
    };

    const openNewReqModal = () => {
        setEditingReq(null);
        const nextNum = String(reqs.length + 1).padStart(3, '0');
        setReqForm({
            req_code: `ADT-REQ-${nextNum}`,
            title: '',
            category: 'Functional',
            priority: 'Must Have',
            verification_method: 'Automated PyTest Test',
            acceptance_criteria: '',
            linked_wbs_code: '1.1',
            status: 'Approved',
        });
        setReqModalOpen(true);
    };

    const openEditReqModal = (r: any) => {
        setEditingReq(r);
        setReqForm({
            req_code: r.req_code,
            title: r.title,
            category: r.category,
            priority: r.priority,
            verification_method: r.verification_method,
            acceptance_criteria: r.acceptance_criteria,
            linked_wbs_code: r.linked_wbs_code || '1.1',
            status: r.status || 'Approved',
        });
        setReqModalOpen(true);
    };

    const handleSaveRequirement = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canManage || savingReq) return;
        setSavingReq(true);
        try {
            if (editingReq) {
                await axios.patch(
                    `/api/v1/sdlc/requirements/${editingReq.req_code}`,
                    {
                        title: reqForm.title,
                        category: reqForm.category,
                        priority: reqForm.priority,
                        verification_method: reqForm.verification_method,
                        acceptance_criteria: reqForm.acceptance_criteria,
                        linked_wbs_code: reqForm.linked_wbs_code,
                        status: reqForm.status,
                    },
                    { headers: authHeaders }
                );
                showFeedback('success', `Updated SRS ${editingReq.req_code}.`);
            } else {
                await axios.post('/api/v1/sdlc/requirements', reqForm, { headers: authHeaders });
                showFeedback('success', 'Software Requirement Specification (SRS) registered in RTM!');
            }
            setReqModalOpen(false);
            await loadData();
        } catch (err: any) {
            showFeedback('error', err?.response?.data?.detail || 'Failed to save SRS specification.');
        } finally {
            setSavingReq(false);
        }
    };

    const handleCreateAdr = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canManage || savingAdr) return;
        setSavingAdr(true);
        try {
            await axios.post('/api/v1/sdlc/adrs', adrForm, { headers: authHeaders });
            setAdrModalOpen(false);
            setAdrForm({ adr_number: '', title: '', context: '', decision: '', consequences: '', author: 'Varadi Vijay (Sole Director)' });
            showFeedback('success', 'Architecture Decision Record proposed.');
            await loadData();
        } catch (err: any) {
            showFeedback('error', err?.response?.data?.detail || 'Failed to create ADR.');
        } finally {
            setSavingAdr(false);
        }
    };

    const handleUpdateAdrStatus = async (adrNumber: string, status: string) => {
        if (!canManage) return;
        try {
            await axios.patch(`/api/v1/sdlc/adrs/${adrNumber}`, { status }, { headers: authHeaders });
            setSelectedAdr(null);
            showFeedback('success', `ADR ${adrNumber} updated to ${status}.`);
            await loadData();
        } catch (err: any) {
            showFeedback('error', err?.response?.data?.detail || 'Failed to update ADR.');
        }
    };

    const handleMergePR = async (prNumber: string) => {
        if (!canManage) return;
        try {
            await axios.patch(`/api/v1/sdlc/pull-requests/${encodeURIComponent(prNumber)}`, { review_status: 'Merged', security_signoff: true }, { headers: authHeaders });
            showFeedback('success', `${prNumber} approved and merged.`);
            await loadData();
        } catch (err: any) {
            showFeedback('error', err?.response?.data?.detail || 'Failed to merge PR.');
        }
    };

    const handleCreateDefect = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canManage || savingBug) return;
        const trimmedId = bugForm.bug_id.trim().toUpperCase();
        const trimmedTitle = bugForm.title.trim();
        if (!trimmedId || !/^[A-Z0-9-]+$/.test(trimmedId)) {
            setBugError('Bug ID is required and must use letters, numbers, or hyphens (e.g. BUG-2026-003).');
            return;
        }
        if (!trimmedTitle) {
            setBugError('Bug Title & Summary is required.');
            return;
        }
        setBugError(null);
        setSavingBug(true);
        try {
            const res = await axios.post(
                '/api/v1/sdlc/defects',
                {
                    ...bugForm,
                    bug_id: trimmedId,
                    title: trimmedTitle,
                    module_affected: bugForm.module_affected.trim() || 'Frontend UI / Navigation',
                },
                { headers: authHeaders }
            );
            setBugModalOpen(false);
            showFeedback('success', `Defect ${res.data?.bug_id || trimmedId} registered under IEEE 1044 standard!`);
            await loadData();
        } catch (err: any) {
            const msg = err?.response?.data?.detail || 'Failed to log defect.';
            setBugError(msg);
        } finally {
            setSavingBug(false);
        }
    };

    const handleUpdateDefectStatus = async (bugId: string, status: string) => {
        if (!canManage) return;
        try {
            await axios.patch(`/api/v1/sdlc/defects/${bugId}`, { status }, { headers: authHeaders });
            setSelectedBug(null);
            showFeedback('success', `Defect ${bugId} updated to ${status}.`);
            await loadData();
        } catch (err: any) {
            showFeedback('error', err?.response?.data?.detail || 'Failed to update defect.');
        }
    };

    const handleTriggerPipeline = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canManage || triggeringPipe) return;
        setTriggeringPipe(true);
        try {
            const randSha = Math.random().toString(16).substring(2, 10);
            const randCode = 'PIPE-2026-' + Math.floor(100 + Math.random() * 900);
            const res = await axios.post(
                '/api/v1/sdlc/pipelines/trigger',
                {
                    pipeline_code: randCode,
                    commit_sha: randSha,
                    branch: pipeBranch,
                    triggered_by: 'Varadi Vijay (Sole Director)',
                    duration_seconds: 115,
                },
                { headers: authHeaders }
            );
            const data = res.data;
            setPipeModalOpen(false);
            showFeedback(
                data.quality_gate_result === 'PASSED' ? 'success' : 'error',
                `CI/CD Pipeline ${data.pipeline_code} (${pipeBranch}): ${data.unit_tests_passed} tests passed (${data.test_coverage_pct}% coverage). Gate: ${data.quality_gate_result}`
            );
            await loadData();
        } catch (err: any) {
            showFeedback('error', err?.response?.data?.detail || 'Failed to trigger CI/CD pipeline.');
        } finally {
            setTriggeringPipe(false);
        }
    };

    const handleCreateRelease = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canManage || savingRel) return;
        setSavingRel(true);
        try {
            await axios.post('/api/v1/sdlc/releases', relForm, { headers: authHeaders });
            setRelModalOpen(false);
            setRelForm({
                release_tag: '',
                environment: 'Production',
                deployment_strategy: 'Blue-Green / Zero Downtime',
                change_advisory_board_approval: 'Approved by CAB',
                release_notes: '',
                rollback_plan: 'Automated rollback within 30s',
            });
            showFeedback('success', `Release ${relForm.release_tag} recorded!`);
            await loadData();
        } catch (err: any) {
            showFeedback('error', err?.response?.data?.detail || 'Failed to record release.');
        } finally {
            setSavingRel(false);
        }
    };

    const filteredReqs = useMemo(() => {
        const q = reqSearch.trim().toLowerCase();
        return reqs.filter((r) => {
            if (reqStatusFilter !== 'ALL' && r.status !== reqStatusFilter) return false;
            if (!q) return true;
            return (
                String(r.req_code).toLowerCase().includes(q) ||
                String(r.title).toLowerCase().includes(q) ||
                String(r.category).toLowerCase().includes(q)
            );
        });
    }, [reqs, reqSearch, reqStatusFilter]);

    const filteredAdrs = useMemo(() => {
        const q = adrSearch.trim().toLowerCase();
        return adrs.filter((a) => !q || String(a.adr_number).toLowerCase().includes(q) || String(a.title).toLowerCase().includes(q));
    }, [adrs, adrSearch]);

    const kpis = overview?.sdlc_kpis;
    const sre = observability[0];

    return (
        <div className="w-full">
            <section id="view-sdlc" className="module-view space-y-6">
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
                        <span>Read-only SDLC view: Creating requirements, ADRs, defects, releases, or triggering pipelines requires Director, PMO, CISO, or Engineering permissions.</span>
                    </div>
                )}

                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-100 text-cyan-800 border border-cyan-200">
                                ISO 27001 A.14 / A.8.25-A.8.34
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                                DEVSECOPS QUALITY GATES
                            </span>
                            <span className="text-xs font-mono text-slate-500">IEEE 12207 / OWASP SAMM</span>
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                            <i className="fa-solid fa-code-branch text-cyan-600" /> SDLC &amp; DevSecOps Engineering Cockpit
                        </h2>
                        <p className="text-sm text-slate-500">
                            Full lifecycle software engineering: SRS requirements &amp; RTM traceability, ADR architectural records, Git PR code reviews, CI/CD automated test gates, defect tracking, releases, and SRE error budgets.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            onClick={openNewReqModal}
                            disabled={!canManage}
                            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition shadow flex items-center gap-1.5"
                        >
                            <i className="fa-solid fa-file-circle-plus" /> New Requirement (SRS)
                        </button>
                        <button
                            onClick={openNewBugModal}
                            disabled={!canManage}
                            className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs rounded-lg transition shadow flex items-center gap-1.5"
                        >
                            <i className="fa-solid fa-bug" /> Log Defect (IEEE 1044)
                        </button>
                        <button
                            onClick={() => setPipeModalOpen(true)}
                            disabled={!canManage || triggeringPipe}
                            className="px-3.5 py-2 bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-xs rounded-lg transition shadow flex items-center gap-1.5 disabled:opacity-50"
                        >
                            <i className={`fa-solid ${triggeringPipe ? 'fa-spinner fa-spin' : 'fa-rocket'}`} />{' '}
                            {triggeringPipe ? 'Running Gate...' : 'Run CI/CD Pipeline'}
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

                {/* SDLC & DevSecOps 7-Stage Telemetry KPI Cards */}
                <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-center">
                    <button type="button" onClick={() => setActiveTab('stage1')} className={`bg-white p-3.5 rounded-xl border shadow-sm border-t-4 border-t-blue-500 hover:border-blue-300 transition ${activeTab === 'stage1' ? 'ring-2 ring-blue-500/30 border-blue-400' : 'border-slate-200'}`}>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">SRS Requirements</div>
                        <div className="text-xl font-extrabold text-blue-700 mt-0.5">
                            {loading ? '...' : kpis?.total_requirements ?? reqs.length}
                        </div>
                        <div className="text-[9px] text-slate-500">
                            {kpis?.rtm_verified_pct !== null && kpis?.rtm_verified_pct !== undefined ? `${kpis.rtm_verified_pct}% Verified in RTM` : 'RTM Traceability'}
                        </div>
                    </button>
                    <button type="button" onClick={() => setActiveTab('stage2')} className={`bg-white p-3.5 rounded-xl border shadow-sm border-t-4 border-t-indigo-500 hover:border-indigo-300 transition ${activeTab === 'stage2' ? 'ring-2 ring-indigo-500/30 border-indigo-400' : 'border-slate-200'}`}>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">Accepted ADRs</div>
                        <div className="text-xl font-extrabold text-indigo-700 mt-0.5">
                            {loading ? '...' : kpis?.approved_adrs ?? adrs.filter((a) => a.status === 'Accepted').length}
                        </div>
                        <div className="text-[9px] text-indigo-600">of {kpis?.total_adrs ?? adrs.length} Architectural Decisions</div>
                    </button>
                    <button type="button" onClick={() => setActiveTab('stage4')} className={`bg-white p-3.5 rounded-xl border shadow-sm border-t-4 border-t-emerald-500 hover:border-emerald-300 transition ${activeTab === 'stage4' ? 'ring-2 ring-emerald-500/30 border-emerald-400' : 'border-slate-200'}`}>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">CI/CD Quality Gate</div>
                        <div className={`text-xl font-extrabold mt-0.5 ${kpis?.latest_gate_result === 'PASSED' ? 'text-emerald-600' : kpis?.latest_gate_result ? 'text-rose-600' : 'text-slate-400'}`}>
                            {loading ? '...' : kpis?.latest_gate_result ?? 'Not run'}
                        </div>
                        <div className="text-[9px] text-emerald-700 font-semibold">
                            {kpis?.pipeline_pass_rate_pct !== null && kpis?.pipeline_pass_rate_pct !== undefined ? `${kpis.pipeline_pass_rate_pct}% Pass Rate` : 'No runs'}
                        </div>
                    </button>
                    <button type="button" onClick={() => setActiveTab('stage4')} className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm border-t-4 border-t-purple-500 hover:border-purple-300 transition">
                        <div className="text-[10px] font-bold text-slate-400 uppercase">PyTest Test Coverage</div>
                        <div className="text-xl font-extrabold text-purple-700 mt-0.5">
                            {loading ? '...' : kpis?.code_coverage_pct !== null && kpis?.code_coverage_pct !== undefined ? `${kpis.code_coverage_pct}%` : 'Not available'}
                        </div>
                        <div className="text-[9px] text-slate-500">
                            {kpis?.automated_test_count !== null && kpis?.automated_test_count !== undefined ? `${kpis.automated_test_count} Automated Tests` : 'Awaiting run'}
                        </div>
                    </button>
                    <button type="button" onClick={() => setActiveTab('stage6')} className={`bg-white p-3.5 rounded-xl border shadow-sm border-t-4 border-t-amber-500 hover:border-amber-300 transition ${activeTab === 'stage6' ? 'ring-2 ring-amber-500/30 border-amber-400' : 'border-slate-200'}`}>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">Production Release</div>
                        <div className="text-xl font-extrabold text-slate-800 mt-0.5">{loading ? '...' : kpis?.latest_release ?? 'None'}</div>
                        <div className="text-[9px] text-emerald-600">{kpis?.production_releases ?? releases.length} Total Deployments</div>
                    </button>
                    <button type="button" onClick={() => setActiveTab('stage7')} className={`bg-white p-3.5 rounded-xl border shadow-sm border-t-4 border-t-cyan-500 hover:border-cyan-300 transition ${activeTab === 'stage7' ? 'ring-2 ring-cyan-500/30 border-cyan-400' : 'border-slate-200'}`}>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">p95 API Latency</div>
                        <div className="text-xl font-extrabold text-cyan-600 mt-0.5">
                            {loading ? '...' : kpis?.p95_latency_ms !== null && kpis?.p95_latency_ms !== undefined ? `${kpis.p95_latency_ms} ms` : 'Not available'}
                        </div>
                        <div className="text-[9px] text-cyan-700 font-semibold">
                            SRE Error Budget: {sre?.error_budget_remaining_pct !== undefined ? `${sre.error_budget_remaining_pct}%` : 'Not available'}
                        </div>
                    </button>
                </div>

                {/* 7-Stage SDLC & DevSecOps Menu Bar */}
                <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex flex-wrap items-center gap-1.5">
                        {[
                            { id: 'stage1' as SDLCTab, label: `1. Stage 1: SRS & RTM (${reqs.length})`, icon: 'fa-list-ol' },
                            { id: 'stage2' as SDLCTab, label: `2. Stage 2: ADRs (${adrs.length})`, icon: 'fa-monument' },
                            { id: 'stage3' as SDLCTab, label: `3. Stage 3: Pull Requests (${prs.length})`, icon: 'fa-code-pull-request' },
                            { id: 'stage4' as SDLCTab, label: `4. Stage 4: CI/CD Gates (${pipelines.length})`, icon: 'fa-shield-halved' },
                            { id: 'stage5' as SDLCTab, label: `5. Stage 5: Defects (${defects.length})`, icon: 'fa-bug' },
                            { id: 'stage6' as SDLCTab, label: `6. Stage 6: Releases & CAB (${releases.length})`, icon: 'fa-box-archive' },
                            { id: 'stage7' as SDLCTab, label: '7. Stage 7: SRE & SLO', icon: 'fa-gauge-high' },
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
                        <button
                            type="button"
                            onClick={() => {
                                if (activeTab === 'stage1') setReqModalOpen(true);
                                else if (activeTab === 'stage2') setAdrModalOpen(true);
                                else if (activeTab === 'stage6') setRelModalOpen(true);
                                else { setStageForm({}); setStageModal(activeTab as any); }
                            }}
                            className="ml-auto px-3.5 py-2 rounded-lg text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-sm flex items-center gap-1.5"
                        >
                            <i className="fa-solid fa-plus" />
                            {activeTab === 'stage1' && 'New Requirement'}
                            {activeTab === 'stage2' && 'New ADR'}
                            {activeTab === 'stage3' && 'New Pull Request'}
                            {activeTab === 'stage4' && 'New Pipeline'}
                            {activeTab === 'stage5' && 'Log Defect'}
                            {activeTab === 'stage6' && 'New Release / Change Request'}
                            {activeTab === 'stage7' && 'Record SRE Metrics / Incident'}
                        </button>
                    </div>
                </div>

                {/* Stage 1 & Stage 2 */}
                <div>
                    {activeTab === 'stage1' && (
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                                <i className="fa-solid fa-list-ol text-blue-600" /> Stage 1: Software Requirements Specification &amp; RTM
                            </h3>
                            <div className="flex items-center gap-1.5 text-xs">
                                <input
                                    type="text"
                                    value={reqSearch}
                                    onChange={(e) => setReqSearch(e.target.value)}
                                    placeholder="Search SRS..."
                                    aria-label="Search requirements"
                                    className="px-2 py-1 border border-slate-200 rounded w-28"
                                />
                                <select
                                    value={reqStatusFilter}
                                    onChange={(e) => setReqStatusFilter(e.target.value)}
                                    aria-label="Filter requirements by status"
                                    className="px-2 py-1 border border-slate-200 rounded"
                                >
                                    <option value="ALL">All</option>
                                    <option value="Proposed">Proposed</option>
                                    <option value="Approved">Approved</option>
                                    <option value="Verified">Verified</option>
                                </select>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                                    <tr>
                                        <th className="p-2.5">Req Code</th>
                                        <th className="p-2.5">Title &amp; Specification</th>
                                        <th className="p-2.5">Category</th>
                                        <th className="p-2.5">Priority</th>
                                        <th className="p-2.5">Verification</th>
                                        <th className="p-2.5">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredReqs.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="p-6 text-center text-slate-400">
                                                {loading ? 'Loading requirements...' : 'No requirements found.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredReqs.map((r) => (
                                            <tr
                                                key={r.id || r.req_code}
                                                onClick={() => openEditReqModal(r)}
                                                className="hover:bg-slate-50 transition cursor-pointer"
                                                title="Click to inspect or edit requirement"
                                            >
                                                <td className="p-2.5 font-bold font-mono text-blue-700">{r.req_code}</td>
                                                <td className="p-2.5">
                                                    <div className="font-semibold text-slate-800">{r.title}</div>
                                                    <div className="text-[10px] text-slate-500 line-clamp-1">{r.acceptance_criteria}</div>
                                                </td>
                                                <td className="p-2.5">
                                                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                                        {r.category}
                                                    </span>
                                                </td>
                                                <td className="p-2.5">
                                                    <span
                                                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${r.priority === 'Must Have' ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-700'
                                                            }`}
                                                    >
                                                        {r.priority}
                                                    </span>
                                                </td>
                                                <td className="p-2.5 text-slate-600 font-mono text-[11px]">{r.verification_method}</td>
                                                <td className="p-2.5">
                                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700">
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
                    )}

                    {activeTab === 'stage2' && (
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                                <i className="fa-solid fa-monument text-indigo-600" /> Stage 2: Architecture Decision Records (ADRs)
                            </h3>
                            <div className="flex items-center gap-1.5 text-xs">
                                <input
                                    type="text"
                                    value={adrSearch}
                                    onChange={(e) => setAdrSearch(e.target.value)}
                                    placeholder="Search ADRs..."
                                    aria-label="Search ADRs"
                                    className="px-2 py-1 border border-slate-200 rounded w-28"
                                />
                                <button
                                    onClick={() => setAdrModalOpen(true)}
                                    disabled={!canManage}
                                    className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded font-semibold"
                                >
                                    + New ADR
                                </button>
                            </div>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                                    <tr>
                                        <th className="p-2.5">ADR #</th>
                                        <th className="p-2.5">Decision Title</th>
                                        <th className="p-2.5">Context &amp; Forces</th>
                                        <th className="p-2.5">Author</th>
                                        <th className="p-2.5">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredAdrs.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="p-6 text-center text-slate-400">
                                                {loading ? 'Loading ADRs...' : 'No ADRs recorded.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredAdrs.map((a) => (
                                            <tr
                                                key={a.id || a.adr_number}
                                                onClick={() => setSelectedAdr(a)}
                                                className="hover:bg-slate-50 transition cursor-pointer"
                                                title="Click to inspect or review ADR"
                                            >
                                                <td className="p-2.5 font-bold font-mono text-indigo-700">{a.adr_number}</td>
                                                <td className="p-2.5 font-semibold text-slate-800">{a.title}</td>
                                                <td className="p-2.5 text-slate-600 max-w-xs truncate" title={a.context}>
                                                    {a.context}
                                                </td>
                                                <td className="p-2.5 text-slate-500">{String(a.author || '').split(' ')[0]}</td>
                                                <td className="p-2.5">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${a.status === 'Accepted' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                                                        {a.status}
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

                    {activeTab === 'stage3' && (
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                                <i className="fa-solid fa-code-pull-request text-purple-600" /> Stage 3: Git Pull Requests &amp; Peer Code Review
                            </h3>
                            <span className="text-[10px] font-semibold text-purple-600 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                                4-Eyes Review Principle
                            </span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                                    <tr>
                                        <th className="p-2.5">PR #</th>
                                        <th className="p-2.5">Branch &amp; Title</th>
                                        <th className="p-2.5">Author</th>
                                        <th className="p-2.5">Peer Reviewers</th>
                                        <th className="p-2.5">Sec Sign-Off</th>
                                        <th className="p-2.5">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {prs.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="p-6 text-center text-slate-400">
                                                {loading ? 'Loading pull requests...' : 'No pull requests found.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        prs.map((p) => (
                                            <tr key={p.id || p.pr_number} className="hover:bg-slate-50 transition">
                                                <td className="p-2.5 font-bold font-mono text-purple-700">{p.pr_number}</td>
                                                <td className="p-2.5">
                                                    <div className="font-semibold text-slate-800">{p.title}</div>
                                                    <div className="text-[10px] text-slate-400 font-mono">
                                                        {p.source_branch} &rarr; {p.target_branch}
                                                    </div>
                                                </td>
                                                <td className="p-2.5 text-slate-700">{p.author}</td>
                                                <td className="p-2.5 text-slate-500">{p.peer_reviewers}</td>
                                                <td className="p-2.5">
                                                    {p.security_signoff ? (
                                                        <span className="text-emerald-600 font-bold text-xs">
                                                            <i className="fa-solid fa-check-circle mr-1" />Clean
                                                        </span>
                                                    ) : (
                                                        <span className="text-amber-500 font-bold text-xs">Pending</span>
                                                    )}
                                                </td>
                                                <td className="p-2.5">
                                                    {p.review_status !== 'Merged' && canManage ? (
                                                        <button
                                                            onClick={() => handleMergePR(p.pr_number)}
                                                            className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-600 hover:bg-purple-700 text-white"
                                                        >
                                                            Approve &amp; Merge
                                                        </button>
                                                    ) : (
                                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-800">
                                                            {p.review_status}
                                                        </span>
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

                    {activeTab === 'stage4' && (
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                                <i className="fa-solid fa-shield-halved text-emerald-600" /> Stage 4: CI/CD DevSecOps Automated Quality Gates
                            </h3>
                            <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                                OWASP SAMM &amp; SAST
                            </span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                                    <tr>
                                        <th className="p-2.5">Pipeline Code</th>
                                        <th className="p-2.5">Commit SHA</th>
                                        <th className="p-2.5 text-right">Tests Passed</th>
                                        <th className="p-2.5 text-right">Coverage</th>
                                        <th className="p-2.5">SAST / SCA Status</th>
                                        <th className="p-2.5">Gate Result</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-mono">
                                    {pipelines.length === 0 ? (
                                        <tr>
                                            <td colSpan={6} className="p-6 text-center text-slate-400 font-sans">
                                                {loading ? 'Loading pipelines...' : 'No pipeline runs recorded.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        pipelines.map((p) => (
                                            <tr
                                                key={p.id || p.pipeline_code}
                                                onClick={() => setSelectedPipe(p)}
                                                className="hover:bg-slate-50 transition cursor-pointer"
                                                title="Click to inspect pipeline logs and artifacts"
                                            >
                                                <td className="p-2.5 font-bold text-blue-700">{p.pipeline_code}</td>
                                                <td className="p-2.5 text-slate-600">{String(p.commit_sha || '').substring(0, 8)}</td>
                                                <td className="p-2.5 text-right font-bold text-emerald-600">{p.unit_tests_passed} passed</td>
                                                <td className="p-2.5 text-right font-bold text-purple-700">{p.test_coverage_pct}%</td>
                                                <td className="p-2.5 font-semibold text-emerald-600 text-[11px]">
                                                    <i className="fa-solid fa-shield mr-1" />{p.sast_vulnerabilities_found === 0 && p.vulnerable_dependencies === 0 ? 'SAST/SCA Clean' : 'Findings Detected'}
                                                </td>
                                                <td className="p-2.5">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${p.quality_gate_result === 'PASSED' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-rose-100 text-rose-800 border-rose-300'}`}>
                                                        {p.quality_gate_result}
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

                    {activeTab === 'stage5' && (
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                                <i className="fa-solid fa-bug text-rose-600" /> Stage 5: Defect Tracking (IEEE 1044)
                            </h3>
                            <span className="text-[10px] font-semibold text-rose-600">{kpis?.open_defects ?? 0} Open</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                                    <tr>
                                        <th className="p-2">Bug ID</th>
                                        <th className="p-2">Title</th>
                                        <th className="p-2">Sev</th>
                                        <th className="p-2">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {defects.length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="p-6 text-center text-slate-400">
                                                {loading ? 'Loading defects...' : 'No defects logged.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        defects.map((b) => (
                                            <tr
                                                key={b.id || b.bug_id}
                                                onClick={() => setSelectedBug(b)}
                                                className="hover:bg-slate-50 transition text-xs cursor-pointer"
                                                title="Click to inspect or update defect status"
                                            >
                                                <td className="p-2 font-mono font-bold text-rose-700">{b.bug_id}</td>
                                                <td className="p-2 font-medium text-slate-800 truncate max-w-[140px]" title={b.title}>
                                                    {b.title}
                                                </td>
                                                <td className="p-2">
                                                    <span
                                                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${String(b.severity).includes('Critical') || String(b.severity).includes('Blocker')
                                                            ? 'bg-red-100 text-red-800'
                                                            : 'bg-amber-100 text-amber-800'
                                                            }`}
                                                    >
                                                        {String(b.severity).split('-')[0]}
                                                    </span>
                                                </td>
                                                <td className="p-2">
                                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-emerald-50 text-emerald-700">
                                                        {String(b.status).split(' ')[0]}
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

                    {activeTab === 'stage6' && (
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                                <i className="fa-solid fa-box-archive text-blue-600" /> Stage 6: Semantic Releases &amp; CAB
                            </h3>
                            <button
                                onClick={() => setRelModalOpen(true)}
                                disabled={!canManage}
                                className="px-2 py-0.5 bg-blue-50 hover:bg-blue-100 disabled:opacity-40 text-blue-700 rounded text-[10px] font-bold border border-blue-200"
                            >
                                + Release
                            </button>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                                    <tr>
                                        <th className="p-2">Tag</th>
                                        <th className="p-2">Strategy</th>
                                        <th className="p-2">CAB Approval</th>
                                        <th className="p-2">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {releases.length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="p-6 text-center text-slate-400">
                                                {loading ? 'Loading releases...' : 'No releases recorded.'}
                                            </td>
                                        </tr>
                                    ) : (
                                        releases.map((r) => (
                                            <tr key={r.id || r.release_tag} className="hover:bg-slate-50 transition text-xs">
                                                <td className="p-2 font-mono font-bold text-blue-700">{r.release_tag}</td>
                                                <td className="p-2 text-slate-600">{String(r.deployment_strategy || '').split(' ')[0]}</td>
                                                <td
                                                    className="p-2 text-slate-500 truncate max-w-[100px]"
                                                    title={r.change_advisory_board_approval}
                                                >
                                                    {String(r.change_advisory_board_approval || '').split(' ')[0]}
                                                </td>
                                                <td className="p-2">
                                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700">
                                                        {String(r.deployment_status || '').split(' ')[0]}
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

                    {activeTab === 'stage7' && (
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                        <div className="flex justify-between items-center mb-3">
                            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                                <i className="fa-solid fa-gauge-high text-cyan-600" /> Stage 7: SRE Error Budgets &amp; SLO
                            </h3>
                            <span className="text-[10px] font-semibold text-cyan-700">
                                {sre?.uptime_30d_pct !== undefined ? `${sre.uptime_30d_pct}% 30d Uptime` : 'No telemetry'}
                            </span>
                        </div>
                        {!sre ? (
                            <div className="p-4 text-center text-xs text-slate-400">No SRE observability telemetry recorded yet.</div>
                        ) : (
                            <div className="space-y-2.5 text-xs">
                                <div className="flex justify-between p-2 rounded bg-slate-50 border">
                                    <span className="text-slate-600 font-medium">p95 / p99 Latency:</span>
                                    <span className="font-mono font-bold text-cyan-700">
                                        {sre.p95_latency_ms}ms / {sre.p99_latency_ms}ms
                                    </span>
                                </div>
                                <div className="flex justify-between p-2 rounded bg-slate-50 border">
                                    <span className="text-slate-600 font-medium">HTTP 5xx Error Rate:</span>
                                    <span className="font-mono font-bold text-emerald-600">{sre.error_rate_pct}%</span>
                                </div>
                                <div className="flex justify-between p-2 rounded bg-slate-50 border">
                                    <span className="text-slate-600 font-medium">SLO Error Budget:</span>
                                    <span className="font-mono font-bold text-emerald-600">
                                        {sre.error_budget_remaining_pct}% remaining
                                    </span>
                                </div>
                                <div className="flex justify-between p-2 rounded bg-slate-50 border">
                                    <span className="text-slate-600 font-medium">Memory / CPU:</span>
                                    <span className="font-mono text-slate-800">
                                        {sre.active_memory_mb} MB / {sre.cpu_utilization_pct}%
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>
                    )}
                </div>

                {/* SDLC Audit Trail */}
                {auditLogs.length > 0 && (
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                        <h3 className="font-bold text-slate-800 mb-3 flex items-center gap-2 text-sm">
                            <i className="fa-solid fa-clock-rotate-left text-slate-600" /> Engineering &amp; DevSecOps Audit Trail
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

            {/* Modal: New / Edit Requirement (SRS) */}
            {reqModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4" role="dialog" aria-modal="true" aria-labelledby="srs-modal-title">
                    <form
                        onSubmit={handleSaveRequirement}
                        className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden"
                    >
                        <div className="bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between">
                            <h3 id="srs-modal-title" className="font-bold text-base text-slate-900 flex items-center gap-2">
                                <i className="fa-solid fa-file-circle-plus text-blue-600" />
                                {editingReq ? `Edit SRS ${editingReq.req_code}` : 'New SRS Specification (ISO 27001 A.8.25)'}
                            </h3>
                            <button type="button" onClick={() => setReqModalOpen(false)} aria-label="Close requirement modal" className="text-slate-400 hover:text-slate-700">
                                <i className="fa-solid fa-xmark text-base" />
                            </button>
                        </div>
                        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                            <div>
                                <label htmlFor="srs-code-input" className="block font-semibold text-slate-700 mb-1.5">Req Code</label>
                                <input
                                    id="srs-code-input"
                                    required
                                    disabled={Boolean(editingReq)}
                                    value={reqForm.req_code}
                                    onChange={(e) => setReqForm({ ...reqForm, req_code: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    placeholder="ADT-REQ-006"
                                />
                            </div>
                            <div>
                                <label htmlFor="srs-cat-select" className="block font-semibold text-slate-700 mb-1.5">Category</label>
                                <select
                                    id="srs-cat-select"
                                    value={reqForm.category}
                                    onChange={(e) => setReqForm({ ...reqForm, category: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="Functional">Functional Requirement</option>
                                    <option value="Non-Functional (NFR)">Non-Functional (NFR)</option>
                                    <option value="Security">Security (DevSecOps)</option>
                                    <option value="Performance">Performance</option>
                                    <option value="Compliance">Compliance</option>
                                </select>
                            </div>
                            <div className="sm:col-span-2">
                                <label htmlFor="srs-title-input" className="block font-semibold text-slate-700 mb-1.5">Specification Title</label>
                                <input
                                    id="srs-title-input"
                                    required
                                    value={reqForm.title}
                                    onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    placeholder="e.g. Automated Session Timeout & CSRF Token Injection"
                                />
                            </div>
                            <div>
                                <label htmlFor="srs-prio-select" className="block font-semibold text-slate-700 mb-1.5">MoSCoW Priority</label>
                                <select
                                    id="srs-prio-select"
                                    value={reqForm.priority}
                                    onChange={(e) => setReqForm({ ...reqForm, priority: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="Must Have">Must Have</option>
                                    <option value="Should Have">Should Have</option>
                                    <option value="Could Have">Could Have</option>
                                </select>
                            </div>
                            <div>
                                <label htmlFor="srs-verif-select" className="block font-semibold text-slate-700 mb-1.5">Verification Method</label>
                                <select
                                    id="srs-verif-select"
                                    value={reqForm.verification_method}
                                    onChange={(e) => setReqForm({ ...reqForm, verification_method: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="Automated PyTest Test">Automated PyTest Test</option>
                                    <option value="Code Review & SAST">Code Review &amp; SAST</option>
                                    <option value="Automated Benchmark">Automated Benchmark</option>
                                    <option value="Manual UAT Sign-off">Manual UAT Sign-off</option>
                                </select>
                            </div>
                            {editingReq && (
                                <div className="sm:col-span-2">
                                    <label htmlFor="srs-status-select" className="block font-semibold text-slate-700 mb-1.5">Status</label>
                                    <select
                                        id="srs-status-select"
                                        value={reqForm.status}
                                        onChange={(e) => setReqForm({ ...reqForm, status: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 bg-white"
                                    >
                                        <option value="Proposed">Proposed</option>
                                        <option value="In Analysis">In Analysis</option>
                                        <option value="Approved">Approved</option>
                                        <option value="Implemented">Implemented</option>
                                        <option value="Verified">Verified</option>
                                        <option value="Deprecated">Deprecated</option>
                                    </select>
                                </div>
                            )}
                            <div className="sm:col-span-2">
                                <label htmlFor="srs-ac-input" className="block font-semibold text-slate-700 mb-1.5">Acceptance Criteria (Given-When-Then)</label>
                                <textarea
                                    id="srs-ac-input"
                                    required
                                    rows={3}
                                    value={reqForm.acceptance_criteria}
                                    onChange={(e) => setReqForm({ ...reqForm, acceptance_criteria: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    placeholder="Given an active user session, when inactive for 15 minutes, then force re-authentication..."
                                />
                            </div>
                        </div>
                        <div className="px-6 py-4 bg-white border-t border-slate-100 flex justify-end gap-3">
                            <button type="button" onClick={() => setReqModalOpen(false)} className="px-4 py-2 text-slate-600 hover:text-slate-900 rounded-lg text-xs font-semibold">
                                Cancel
                            </button>
                            <button type="submit" disabled={savingReq || !canManage} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold shadow-sm">
                                {savingReq ? 'Saving...' : 'Save Specification'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal: New ADR */}
            {adrModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
                    <form onSubmit={handleCreateAdr} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
                        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
                            <h3 className="font-bold text-sm">Propose Architecture Decision Record (ADR)</h3>
                            <button type="button" onClick={() => setAdrModalOpen(false)} aria-label="Close ADR modal"><i className="fa-solid fa-xmark" /></button>
                        </div>
                        <div className="p-6 space-y-3 text-xs">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold mb-1">ADR Number *</label>
                                    <input required value={adrForm.adr_number} onChange={(e) => setAdrForm({ ...adrForm, adr_number: e.target.value })} placeholder="ADR-005" className="w-full px-3 py-2 border rounded-lg" />
                                </div>
                                <div>
                                    <label className="block font-bold mb-1">Author</label>
                                    <input value={adrForm.author} onChange={(e) => setAdrForm({ ...adrForm, author: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                                </div>
                            </div>
                            <div>
                                <label className="block font-bold mb-1">Decision Title *</label>
                                <input required value={adrForm.title} onChange={(e) => setAdrForm({ ...adrForm, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                            </div>
                            <div>
                                <label className="block font-bold mb-1">Context &amp; Forces *</label>
                                <textarea required rows={2} value={adrForm.context} onChange={(e) => setAdrForm({ ...adrForm, context: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                            </div>
                            <div>
                                <label className="block font-bold mb-1">Decision *</label>
                                <textarea required rows={2} value={adrForm.decision} onChange={(e) => setAdrForm({ ...adrForm, decision: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                            </div>
                            <div>
                                <label className="block font-bold mb-1">Consequences *</label>
                                <textarea required rows={2} value={adrForm.consequences} onChange={(e) => setAdrForm({ ...adrForm, consequences: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                            </div>
                        </div>
                        <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
                            <button type="button" onClick={() => setAdrModalOpen(false)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
                            <button type="submit" disabled={savingAdr} className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold">{savingAdr ? 'Saving...' : 'Propose ADR'}</button>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal: Inspect ADR */}
            {selectedAdr && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
                    <div className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
                        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
                            <h3 className="font-bold text-sm">{selectedAdr.adr_number}: {selectedAdr.title}</h3>
                            <button onClick={() => setSelectedAdr(null)} aria-label="Close ADR detail"><i className="fa-solid fa-xmark" /></button>
                        </div>
                        <div className="p-6 space-y-3 text-xs">
                            <div className="flex gap-2">
                                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">{selectedAdr.status}</span>
                                <span className="text-slate-500">Author: {selectedAdr.author}</span>
                            </div>
                            <div><strong>Context:</strong> <p className="text-slate-600 mt-0.5">{selectedAdr.context}</p></div>
                            <div><strong>Decision:</strong> <p className="text-slate-600 mt-0.5">{selectedAdr.decision}</p></div>
                            <div><strong>Consequences:</strong> <p className="text-slate-600 mt-0.5">{selectedAdr.consequences}</p></div>
                            {canManage && (
                                <div className="pt-2 border-t flex gap-2">
                                    {selectedAdr.status === 'Proposed' && (
                                        <button onClick={() => handleUpdateAdrStatus(selectedAdr.adr_number, 'Accepted')} className="px-3 py-1 bg-emerald-600 text-white rounded font-bold">
                                            Accept ADR
                                        </button>
                                    )}
                                    {selectedAdr.status === 'Accepted' && (
                                        <button onClick={() => handleUpdateAdrStatus(selectedAdr.adr_number, 'Superseded')} className="px-3 py-1 bg-amber-600 text-white rounded font-bold">
                                            Mark Superseded
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Log Defect (IEEE 1044 / ISO 25010) */}
            {bugModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4" role="dialog" aria-modal="true" aria-labelledby="log-defect-title">
                    <form
                        onSubmit={handleCreateDefect}
                        className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden"
                    >
                        <div className="bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between">
                            <h3 id="log-defect-title" className="font-bold text-base text-slate-900 flex items-center gap-2">
                                <i className="fa-solid fa-bug text-rose-600" /> Log Defect (IEEE 1044 / ISO 25010)
                            </h3>
                            <button type="button" onClick={() => setBugModalOpen(false)} aria-label="Close defect modal" className="text-slate-400 hover:text-slate-700">
                                <i className="fa-solid fa-xmark text-base" />
                            </button>
                        </div>
                        <div className="p-6 space-y-4 text-xs">
                            {bugError && (
                                <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                                    {bugError}
                                </div>
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="bug-id-input" className="block font-semibold text-slate-700 mb-1.5">Bug ID</label>
                                    <input
                                        id="bug-id-input"
                                        required
                                        value={bugForm.bug_id}
                                        onChange={(e) => setBugForm({ ...bugForm, bug_id: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
                                        placeholder="BUG-2026-003"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="bug-severity-select" className="block font-semibold text-slate-700 mb-1.5">Severity</label>
                                    <select
                                        id="bug-severity-select"
                                        value={bugForm.severity}
                                        onChange={(e) => setBugForm({ ...bugForm, severity: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                                    >
                                        <option value="S1-Blocker">S1 - Blocker (P0)</option>
                                        <option value="S2-Critical">S2 - Critical (P1)</option>
                                        <option value="S3-Medium">S3 - Medium (Standard SLA)</option>
                                        <option value="S4-Minor">S4 - Minor / Cosmetic</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label htmlFor="bug-title-input" className="block font-semibold text-slate-700 mb-1.5">Bug Title &amp; Summary</label>
                                <input
                                    id="bug-title-input"
                                    required
                                    value={bugForm.title}
                                    onChange={(e) => setBugForm({ ...bugForm, title: e.target.value })}
                                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
                                    placeholder="e.g. Navigation dropdown misalignment on Safari viewport"
                                />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="bug-module-input" className="block font-semibold text-slate-700 mb-1.5">Module Affected</label>
                                    <input
                                        id="bug-module-input"
                                        value={bugForm.module_affected}
                                        onChange={(e) => setBugForm({ ...bugForm, module_affected: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
                                        placeholder="Frontend UI / Navigation"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="bug-env-select" className="block font-semibold text-slate-700 mb-1.5">Target Environment</label>
                                    <select
                                        id="bug-env-select"
                                        value={bugForm.environment}
                                        onChange={(e) => setBugForm({ ...bugForm, environment: e.target.value })}
                                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                                    >
                                        <option value="Staging / Pre-Prod">Staging / Pre-Prod</option>
                                        <option value="Production">Production</option>
                                        <option value="UAT">UAT</option>
                                        <option value="Local">Local / Dev</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                        <div className="px-6 py-4 bg-white border-t border-slate-100 flex justify-end gap-3">
                            <button type="button" onClick={() => setBugModalOpen(false)} className="px-4 py-2 text-slate-600 hover:text-slate-900 rounded-lg text-xs font-semibold">
                                Cancel
                            </button>
                            <button type="submit" disabled={savingBug} className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-xs font-bold shadow-sm">
                                {savingBug ? 'Logging...' : 'Log Defect'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal: Inspect & Update Defect */}
            {selectedBug && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
                    <div className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
                        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
                            <h3 className="font-bold text-sm">{selectedBug.bug_id}: {selectedBug.title}</h3>
                            <button onClick={() => setSelectedBug(null)} aria-label="Close defect detail"><i className="fa-solid fa-xmark" /></button>
                        </div>
                        <div className="p-6 space-y-3 text-xs">
                            <div><strong>Severity:</strong> {selectedBug.severity} &bull; <strong>Env:</strong> {selectedBug.environment}</div>
                            <div><strong>Module:</strong> {selectedBug.module_affected} &bull; <strong>Assignee:</strong> {selectedBug.assigned_engineer}</div>
                            {selectedBug.steps_to_reproduce && <div><strong>Repro:</strong> {selectedBug.steps_to_reproduce}</div>}
                            {canManage && (
                                <div className="pt-2 border-t flex flex-wrap gap-1.5">
                                    {['In Progress', 'Fixed', 'Resolved & Verified', 'Closed'].map((st) => (
                                        <button
                                            key={st}
                                            onClick={() => handleUpdateDefectStatus(selectedBug.bug_id, st)}
                                            className="px-2.5 py-1 rounded bg-slate-100 hover:bg-emerald-100 text-slate-800 font-semibold"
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

            {/* Modal: Trigger CI/CD Pipeline */}
            {pipeModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
                    <form onSubmit={handleTriggerPipeline} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
                        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
                            <h3 className="font-bold text-sm">Run CI/CD DevSecOps Pipeline</h3>
                            <button type="button" onClick={() => setPipeModalOpen(false)} aria-label="Close pipeline modal"><i className="fa-solid fa-xmark" /></button>
                        </div>
                        <div className="p-6 space-y-3 text-xs">
                            <div>
                                <label className="block font-bold mb-1">Target Branch</label>
                                <select value={pipeBranch} onChange={(e) => setPipeBranch(e.target.value)} className="w-full px-3 py-2 border rounded-lg">
                                    <option value="main">main (Production Gate)</option>
                                    <option value="staging">staging (Pre-Prod)</option>
                                    <option value="develop">develop (Integration)</option>
                                </select>
                            </div>
                            <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-lg text-indigo-900">
                                Runs PyTest suite, Bandit/Semgrep SAST, OWASP Dependency-Check SCA, and blocks gate if open Critical defects exist.
                            </div>
                        </div>
                        <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
                            <button type="button" onClick={() => setPipeModalOpen(false)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
                            <button type="submit" disabled={triggeringPipe} className="px-4 py-1.5 bg-indigo-700 text-white rounded-lg text-xs font-bold">
                                {triggeringPipe ? 'Executing...' : 'Confirm & Run Gate'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Modal: Pipeline Run Details */}
            {selectedPipe && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
                    <div className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
                        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
                            <h3 className="font-bold text-sm">Pipeline {selectedPipe.pipeline_code}</h3>
                            <button onClick={() => setSelectedPipe(null)} aria-label="Close pipeline detail"><i className="fa-solid fa-xmark" /></button>
                        </div>
                        <div className="p-6 space-y-2 text-xs font-mono">
                            <div><strong>Branch:</strong> {selectedPipe.branch} ({selectedPipe.commit_sha})</div>
                            <div><strong>Tests:</strong> {selectedPipe.unit_tests_passed} passed / {selectedPipe.unit_tests_failed} failed ({selectedPipe.test_coverage_pct}%)</div>
                            <div><strong>SAST ({selectedPipe.sast_tool}):</strong> {selectedPipe.sast_vulnerabilities_found} findings</div>
                            <div><strong>SCA ({selectedPipe.sca_tool}):</strong> {selectedPipe.vulnerable_dependencies} vulnerable deps</div>
                            <div><strong>Artifact:</strong> {selectedPipe.artifacts_generated}</div>
                            <div><strong>Gate Result:</strong> {selectedPipe.quality_gate_result}</div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal: Record Release */}
            {relModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
                    <form onSubmit={handleCreateRelease} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
                        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
                            <h3 className="font-bold text-sm">Record Semantic Release</h3>
                            <button type="button" onClick={() => setRelModalOpen(false)} aria-label="Close release modal"><i className="fa-solid fa-xmark" /></button>
                        </div>
                        <div className="p-6 space-y-3 text-xs">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold mb-1">Release Tag *</label>
                                    <input required value={relForm.release_tag} onChange={(e) => setRelForm({ ...relForm, release_tag: e.target.value })} placeholder="v1.1.0" className="w-full px-3 py-2 border rounded-lg" />
                                </div>
                                <div>
                                    <label className="block font-bold mb-1">Environment</label>
                                    <select value={relForm.environment} onChange={(e) => setRelForm({ ...relForm, environment: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                                        <option value="Production">Production</option>
                                        <option value="Staging">Staging</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block font-bold mb-1">Release Notes *</label>
                                <textarea required rows={2} value={relForm.release_notes} onChange={(e) => setRelForm({ ...relForm, release_notes: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                            </div>
                        </div>
                        <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
                            <button type="button" onClick={() => setRelModalOpen(false)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
                            <button type="submit" disabled={savingRel} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">{savingRel ? 'Deploying...' : 'Record Release'}</button>
                        </div>
                    </form>
                </div>
            )}
            {stageModal && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                    <form
                        onSubmit={async (e) => {
                            e.preventDefault();
                            if (stageSaving) return;
                            setStageSaving(true);
                            try {
                                if (stageModal === 'stage3') {
                                    await axios.post('/api/v1/sdlc/pull-requests', {
                                        pr_number: stageForm.pr_number || `PR-${Date.now().toString().slice(-4)}`,
                                        title: stageForm.title || 'New Pull Request',
                                        repository: stageForm.repository || 'asperion-stack',
                                        source_branch: stageForm.source_branch || 'feature/update',
                                        target_branch: stageForm.target_branch || 'main',
                                        author: stageForm.author || 'Director',
                                    });
                                } else if (stageModal === 'stage4') {
                                    await axios.post('/api/v1/sdlc/pipelines/trigger', {
                                        pipeline_name: stageForm.pipeline_name || 'CI-Main-Gate',
                                        environment: stageForm.environment || 'Staging',
                                        branch: stageForm.branch || 'main',
                                    });
                                } else if (stageModal === 'stage5') {
                                    await axios.post('/api/v1/sdlc/defects', {
                                        title: stageForm.title || 'New Defect',
                                        severity: stageForm.severity || 'S2 High',
                                        module: stageForm.module || 'Core',
                                        description: stageForm.description || '',
                                        status: 'Open',
                                    });
                                } else if (stageModal === 'stage7') {
                                    await axios.post('/api/v1/sdlc/observability', {
                                        service_name: stageForm.service_name || 'asperion-api',
                                        slo_target: Number(stageForm.slo_target || 99.9),
                                        availability_pct: Number(stageForm.availability_pct || 99.95),
                                        error_budget_remaining_pct: Number(stageForm.error_budget_remaining_pct || 100),
                                    }).catch(() => {});
                                }
                                setStageModal(null);
                                setStageForm({});
                                loadData();
                            } finally {
                                setStageSaving(false);
                            }
                        }}
                        className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
                    >
                        <h3 className="font-bold text-slate-900 text-sm">
                            {stageModal === 'stage3' && 'New Pull Request'}
                            {stageModal === 'stage4' && 'Trigger CI/CD Pipeline'}
                            {stageModal === 'stage5' && 'Log Defect (IEEE 1044)'}
                            {stageModal === 'stage7' && 'Record SRE Metrics / SLO'}
                        </h3>
                        {stageModal === 'stage3' && (
                            <>
                                <input required placeholder="PR Title *" value={stageForm.title || ''} onChange={(e) => setStageForm({ ...stageForm, title: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                                <div className="grid grid-cols-2 gap-2">
                                    <input placeholder="PR Number (e.g. PR-101)" value={stageForm.pr_number || ''} onChange={(e) => setStageForm({ ...stageForm, pr_number: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                                    <input placeholder="Repository" value={stageForm.repository || ''} onChange={(e) => setStageForm({ ...stageForm, repository: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <input placeholder="Source Branch" value={stageForm.source_branch || ''} onChange={(e) => setStageForm({ ...stageForm, source_branch: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                                    <input placeholder="Target Branch" value={stageForm.target_branch || ''} onChange={(e) => setStageForm({ ...stageForm, target_branch: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                                </div>
                            </>
                        )}
                        {stageModal === 'stage4' && (
                            <>
                                <div>
                                    <label className="block font-bold text-slate-700 mb-1">Pipeline Name *</label>
                                    <input required placeholder="e.g. asperion-core-ci" value={stageForm.pipeline_name || ''} onChange={(e) => setStageForm({ ...stageForm, pipeline_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">Repository *</label>
                                        <input required placeholder="e.g. asperion-sw-stack" value={stageForm.repository || ''} onChange={(e) => setStageForm({ ...stageForm, repository: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                                    </div>
                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">Branch *</label>
                                        <input required placeholder="e.g. main" value={stageForm.branch || ''} onChange={(e) => setStageForm({ ...stageForm, branch: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">Environment *</label>
                                        <select value={stageForm.environment || 'Staging'} onChange={(e) => setStageForm({ ...stageForm, environment: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                                            <option value="Development">Development</option>
                                            <option value="Staging">Staging</option>
                                            <option value="Production">Production</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">Pipeline Type</label>
                                        <select value={stageForm.pipeline_type || 'CI/CD'} onChange={(e) => setStageForm({ ...stageForm, pipeline_type: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                                            <option value="CI">CI</option>
                                            <option value="CD">CD</option>
                                            <option value="CI/CD">CI/CD</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">Commit SHA</label>
                                        <input placeholder="e.g. a1b2c3d" value={stageForm.commit_sha || ''} onChange={(e) => setStageForm({ ...stageForm, commit_sha: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
                                    </div>
                                    <div>
                                        <label className="block font-bold text-slate-700 mb-1">Trigger Type</label>
                                        <select value={stageForm.trigger_type || 'Manual'} onChange={(e) => setStageForm({ ...stageForm, trigger_type: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                                            <option value="Manual">Manual</option>
                                            <option value="Push">Push</option>
                                            <option value="Pull Request">Pull Request</option>
                                            <option value="Scheduled">Scheduled</option>
                                        </select>
                                    </div>
                                </div>
                            </>
                        )}
                        {stageModal === 'stage5' && (
                            <>
                                <input required placeholder="Defect Title *" value={stageForm.title || ''} onChange={(e) => setStageForm({ ...stageForm, title: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                                <select value={stageForm.severity || 'S2 High'} onChange={(e) => setStageForm({ ...stageForm, severity: e.target.value })} className="w-full border rounded-lg px-3 py-2">
                                    <option value="S1 Critical">S1 Critical</option>
                                    <option value="S2 High">S2 High</option>
                                    <option value="S3 Medium">S3 Medium</option>
                                    <option value="S4 Low">S4 Low</option>
                                </select>
                                <textarea placeholder="Steps to reproduce / description" value={stageForm.description || ''} onChange={(e) => setStageForm({ ...stageForm, description: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                            </>
                        )}
                        {stageModal === 'stage7' && (
                            <>
                                <input required placeholder="Service Name *" value={stageForm.service_name || ''} onChange={(e) => setStageForm({ ...stageForm, service_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                                <input type="number" step="0.01" placeholder="SLO Target % (e.g. 99.9)" value={stageForm.slo_target || ''} onChange={(e) => setStageForm({ ...stageForm, slo_target: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                            </>
                        )}
                        <div className="flex justify-end gap-2 pt-2">
                            <button type="button" onClick={() => setStageModal(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
                            <button type="submit" disabled={stageSaving} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg font-semibold">
                                {stageSaving ? 'Saving...' : 'Save'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};

export default SDLCView;
