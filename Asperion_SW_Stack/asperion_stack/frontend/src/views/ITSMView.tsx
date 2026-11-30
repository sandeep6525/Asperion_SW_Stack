import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { formatINR } from '../utils/formatters';

type ITSMTab = 'cmdb' | 'problems' | 'cab' | 'runbooks' | 'loi';

export const ITSMView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ITSMTab>('cmdb');
  const [metrics, setMetrics] = useState({
    nodes: '33 CIs',
    health: '100.0%',
    kedb: '28 Fixed',
    cab: '26 Sched',
    fixes: '62 Auto',
    loi: '₹6.52 Cr',
  });

  const [envFilter, setEnvFilter] = useState('ALL');
  const [catFilter, setCatFilter] = useState('ALL');
  const [cmdbNodes, setCmdbNodes] = useState<any[]>([]);
  const [topology, setTopology] = useState<any[]>([]);
  const [problems, setProblems] = useState<any[]>([]);
  const [changes, setChanges] = useState<any[]>([]);
  const [runbooks, setRunbooks] = useState<any[]>([]);
  const [lois, setLois] = useState<any[]>([]);
  const [slas, setSlas] = useState<any[]>([]);
  const [runbookLog, setRunbookLog] = useState<string[]>([
    '[ITSM Self-Healing Engine] Ready. Select a runbook to execute deterministic remediation.',
  ]);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [modal, setModal] = useState<'ci' | 'rfc' | 'loi' | null>(null);
  const [previewLoi, setPreviewLoi] = useState<{ id: number; loi_number: string; vendor_name: string } | null>(null);
  const [ciForm, setCiForm] = useState({
    ci_code: '',
    ci_name: '',
    ci_type: 'Kubernetes Cluster',
    tier: 'Tier-0 Mission Critical',
    environment: 'Production',
    ip_address: '10.0.1.42',
    fqdn: 'eks-prod-ap-south-1.asperion.in',
    cloud_provider: 'AWS (ap-south-1)',
  });
  const [rfcForm, setRfcForm] = useState({
    cr_code: '',
    title: '',
    change_type: 'Normal',
    impact_scope: 'Core API Gateway & SQLite WAL Shard',
    risk_level: 'Medium',
    reason_for_change: '',
    implementation_plan: '',
    backout_rollback_plan: '',
    test_validation_procedure: 'Automated smoke test + health probe verification',
  });
  const [loiForm, setLoiForm] = useState({
    loi_number: '',
    vendor_name: '',
    vendor_address: 'VSB, Mahatma Gandhi Road, Fort, Mumbai - 400001, Maharashtra',
    vendor_contact_person: '',
    vendor_email: '',
    asset_category: 'Tier-4 Datacenter Colocation & Dark Fiber',
    scope_of_procurement: '',
    equipment_specifications: '',
    estimated_contract_value_inr: '1800000',
    delivery_sla_weeks: '3',
    valid_until_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  });

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadOverview = useCallback(async () => {
    try {
      const res = await axios.get('/api/v1/itsm/overview');
      if (res.data?.metrics) {
        const m = res.data.metrics;
        setMetrics({
          nodes: `${m.total_configuration_items || 0} CIs`,
          health: `${m.cmdb_health_index_pct || 100.0}%`,
          kedb: `${m.kedb_published_solutions || 0} Fixed`,
          cab: `${m.approved_scheduled_changes || 0} Sched`,
          fixes: `${m.automated_self_healing_executions || 0} Auto`,
          loi: formatINR(m.total_procurement_pipeline_inr || 0),
        });
      }
    } catch {
      // ignore
    }
  }, []);

  const loadTabContent = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'cmdb') {
        const [nRes, tRes] = await Promise.all([
          axios.get('/api/v1/itsm/cmdb/nodes', { params: { environment: envFilter, category: catFilter } }),
          axios.get('/api/v1/itsm/cmdb/topology'),
        ]);
        setCmdbNodes(Array.isArray(nRes.data) ? nRes.data : []);
        setTopology(Array.isArray(tRes.data?.nodes) ? tRes.data.nodes : []);
      } else if (activeTab === 'problems') {
        const res = await axios.get('/api/v1/itsm/problems');
        setProblems(Array.isArray(res.data) ? res.data : []);
      } else if (activeTab === 'cab') {
        const res = await axios.get('/api/v1/itsm/changes');
        setChanges(Array.isArray(res.data) ? res.data : []);
      } else if (activeTab === 'runbooks') {
        const res = await axios.get('/api/v1/itsm/runbook-fixes');
        setRunbooks(Array.isArray(res.data) ? res.data : []);
      } else if (activeTab === 'loi') {
        const [lRes, sRes] = await Promise.all([
          axios.get('/api/v1/itsm/procurement-lois'),
          axios.get('/api/v1/itsm/sla-contracts'),
        ]);
        setLois(Array.isArray(lRes.data) ? lRes.data : []);
        setSlas(Array.isArray(sRes.data) ? sRes.data : []);
      }
    } catch (err: any) {
      setError(err?.response?.data?.detail || `Failed to load ITSM ${activeTab} data.`);
    } finally {
      setLoading(false);
    }
  }, [activeTab, envFilter, catFilter]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    loadTabContent();
  }, [loadTabContent]);

  const handleExecuteRunbook = async (fixId: number, nodeCode: string) => {
    setBusy(true);
    try {
      const res = await axios.post(`/api/v1/itsm/runbook-fixes/${fixId}/execute`, null, {
        params: { target_node: nodeCode },
      });
      const msg = res.data?.message || `Self-healing runbook executed on ${nodeCode}.`;
      setRunbookLog((prev) => [`[${new Date().toLocaleTimeString('en-IN')}] ${msg}`, ...prev].slice(0, 12));
      showFeedback('success', msg);
      await Promise.all([loadOverview(), loadTabContent()]);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Runbook execution failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCABReview = async (changeId: number, action: 'Approve' | 'Reject') => {
    setBusy(true);
    try {
      await axios.post(`/api/v1/itsm/changes/${changeId}/cab-review`, {
        action: action.toUpperCase(),
        reviewer_name: 'Varadi Vijay',
        reviewer_role: 'CAB Chair & Sole Director',
        review_notes: `${action}d via ITSM Control Tower`,
      });
      showFeedback('success', `Change Request #${changeId} ${action}d by CAB.`);
      await Promise.all([loadOverview(), loadTabContent()]);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'CAB review failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCI = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/itsm/cmdb/nodes', ciForm);
      setModal(null);
      showFeedback('success', `Configuration Item ${ciForm.ci_code} registered in CMDB!`);
      await Promise.all([loadOverview(), loadTabContent()]);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to register CI node.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateRFC = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const start = new Date();
      const end = new Date(start.getTime() + 2 * 3600 * 1000);
      await axios.post('/api/v1/itsm/changes', {
        ...rfcForm,
        scheduled_start_time: start.toISOString(),
        scheduled_end_time: end.toISOString(),
      });
      setModal(null);
      showFeedback('success', `CAB Change Request ${rfcForm.cr_code} submitted!`);
      setActiveTab('cab');
      await Promise.all([loadOverview(), loadTabContent()]);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to create Change Request.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateLOI = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/itsm/procurement-lois', {
        ...loiForm,
        estimated_contract_value_inr: parseFloat(loiForm.estimated_contract_value_inr) || 0,
        delivery_sla_weeks: parseInt(loiForm.delivery_sla_weeks, 10) || 3,
      });
      setModal(null);
      showFeedback('success', `Procurement LOI ${loiForm.loi_number} drafted!`);
      setActiveTab('loi');
      await Promise.all([loadOverview(), loadTabContent()]);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to draft LOI.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full">
      <section id="view-itsm" className="module-view space-y-6">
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

        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-gradient-to-r from-slate-900 via-cyan-950 to-slate-900 p-6 rounded-2xl border border-slate-800 text-white shadow-xl">
          <div className="flex items-center gap-4">
            <div className="w-13 h-13 rounded-2xl bg-cyan-500/20 border-2 border-cyan-400/40 shadow-lg flex items-center justify-center text-cyan-300 text-2xl shrink-0 p-3">
              <i className="fa-solid fa-network-wired" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono tracking-wider">
                  ITIL v4 &amp; ISO 20000
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  99.98% Service Uptime
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  Zero-Outage Architecture
                </span>
              </div>
              <h2 className="text-xl font-bold tracking-tight text-white">ITSM &amp; CMDB Operations Control Tower</h2>
              <p className="text-xs text-slate-300 mt-0.5">
                <strong>ASPERION DIGITAL TECHNOLOGIES (OPC) PRIVATE LIMITED</strong> &bull; Founder &amp; Sole Director:{' '}
                <strong>Varadi Vijay</strong> &bull; CIN: <span className="font-mono text-cyan-300">U85500KA2026OPC222069</span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setModal('ci')} className="px-3 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5 shadow">
              <i className="fa-solid fa-plus" /> Register CI Node
            </button>
            <button onClick={() => setModal('rfc')} className="px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5 shadow">
              <i className="fa-solid fa-code-compare" /> New Change Request
            </button>
            <button onClick={() => setModal('loi')} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold transition flex items-center gap-1.5 shadow">
              <i className="fa-solid fa-file-signature" /> Draft Procurement LOI
            </button>
            <button
              onClick={() => {
                loadOverview();
                loadTabContent();
              }}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
              title="Refresh ITSM"
            >
              <i className={`fa-solid fa-arrows-rotate ${loading ? 'fa-spin' : ''}`} />
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadTabContent} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">Retry</button>
          </div>
        )}

        {/* 6 KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">CMDB Active Nodes</div>
            <div className="text-xl font-bold font-mono text-slate-900 mt-1">{metrics.nodes}</div>
            <div className="text-[10px] text-emerald-600 mt-0.5"><i className="fa-solid fa-circle text-[7px] mr-1" />100% Tracked</div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">CMDB Health Index</div>
            <div className="text-xl font-bold font-mono text-emerald-600 mt-1">{metrics.health}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Telemetry Normalized</div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">KEDB Solutions</div>
            <div className="text-xl font-bold font-mono text-blue-600 mt-1">{metrics.kedb}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Known Error Database</div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">CAB Changes</div>
            <div className="text-xl font-bold font-mono text-blue-600 mt-1">{metrics.cab}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Approved &amp; Tested</div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Self-Healing Runs</div>
            <div className="text-xl font-bold font-mono text-purple-600 mt-1">{metrics.fixes}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">MTTR: 18.5 Mins</div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Procurement LOIs</div>
            <div className="text-xl font-bold font-mono text-teal-600 mt-1">{metrics.loi}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Active Commitments</div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex border-b border-slate-200 gap-2 overflow-x-auto text-xs">
          {[
            { id: 'cmdb' as ITSMTab, label: 'CMDB Nodes & Topology', icon: 'fa-server text-cyan-600' },
            { id: 'problems' as ITSMTab, label: 'Problem KEDB & 5-Whys', icon: 'fa-triangle-exclamation text-amber-500' },
            { id: 'cab' as ITSMTab, label: 'CAB Change Enablement', icon: 'fa-code-compare text-blue-600' },
            { id: 'runbooks' as ITSMTab, label: 'Self-Healing Runbooks', icon: 'fa-wand-magic-sparkles text-purple-600' },
            { id: 'loi' as ITSMTab, label: 'Procurement LOIs & SLAs', icon: 'fa-file-signature text-emerald-600' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2.5 border-b-2 flex items-center gap-2 whitespace-nowrap transition ${activeTab === t.id
                ? 'border-cyan-600 text-slate-900 font-bold bg-cyan-50/50 rounded-t-lg'
                : 'border-transparent text-slate-500 hover:text-slate-800 font-medium'
                }`}
            >
              <i className={`fa-solid ${t.icon}`} /> {t.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {loading ? (
          <div className="bg-white p-10 rounded-xl border border-slate-200 text-center text-xs text-slate-400">
            <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading ITSM data...
          </div>
        ) : (
          <>
            {activeTab === 'cmdb' && (
              <div className="space-y-5">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <i className="fa-solid fa-server text-cyan-600" /> Configuration Management Database (CMDB) Node Inventory
                      </h3>
                      <p className="text-xs text-slate-500">Live operational topology tracking compute servers, databases, microservices, and network firewalls.</p>
                    </div>
                    <div className="flex gap-2 text-xs">
                      <select value={envFilter} onChange={(e) => setEnvFilter(e.target.value)} className="border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 font-medium text-slate-700">
                        <option value="ALL">All Environments</option>
                        <option value="Production">Production</option>
                        <option value="Staging">Staging</option>
                        <option value="Disaster Recovery">Disaster Recovery</option>
                      </select>
                      <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 font-medium text-slate-700">
                        <option value="ALL">All Categories</option>
                        <option value="Compute">Compute</option>
                        <option value="Database">Database</option>
                        <option value="Network">Network</option>
                        <option value="Storage">Storage</option>
                        <option value="Security">Security</option>
                      </select>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">CI Code &amp; Name</th>
                          <th className="p-3">Type &amp; Tier</th>
                          <th className="p-3">IP / FQDN</th>
                          <th className="p-3">Cloud Region</th>
                          <th className="p-3">Utilization (CPU/RAM)</th>
                          <th className="p-3">Health Score</th>
                          <th className="p-3">Status</th>
                          <th className="p-3 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {cmdbNodes.map((c) => (
                          <tr key={c.ci_code} className="hover:bg-slate-50 transition">
                            <td className="p-3">
                              <div className="font-bold text-slate-900">{c.ci_name}</div>
                              <div className="text-[10px] text-cyan-700 font-mono font-bold">{c.ci_code}</div>
                            </td>
                            <td className="p-3">
                              <div className="font-medium text-slate-800">{c.ci_type}</div>
                              <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold border ${String(c.tier || '').includes('Tier-0')
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-blue-50 text-blue-700 border-blue-200'
                                }`}>
                                {c.tier}
                              </span>
                            </td>
                            <td className="p-3 font-mono text-[11px]">
                              <div className="text-slate-800">{c.ip_address}</div>
                              <div className="text-[10px] text-slate-400">{c.fqdn}</div>
                            </td>
                            <td className="p-3 text-slate-600">{c.cloud_provider}</td>
                            <td className="p-3 font-mono text-[10px]">
                              <div className="text-slate-700">CPU: <strong>{c.cpu_utilization_pct}%</strong> &bull; RAM: <strong>{c.memory_utilization_pct}%</strong></div>
                              <div className="w-28 h-1.5 bg-slate-100 rounded-full overflow-hidden mt-1">
                                <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${Math.min(100, Number(c.cpu_utilization_pct || 0))}%` }} />
                              </div>
                            </td>
                            <td className="p-3 font-mono font-bold text-emerald-600">{c.health_score}%</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                {c.status}
                              </span>
                            </td>
                            <td className="p-3 text-center">
                              <button
                                onClick={() => handleExecuteRunbook(1, c.ci_code)}
                                disabled={busy}
                                className="px-2.5 py-1 bg-cyan-50 hover:bg-cyan-100 text-cyan-700 border border-cyan-200 rounded text-[10px] font-bold transition inline-flex items-center gap-1"
                              >
                                <i className="fa-solid fa-stethoscope" /> Diagnose
                              </button>
                            </td>
                          </tr>
                        ))}
                        {cmdbNodes.length === 0 && (
                          <tr><td colSpan={8} className="p-6 text-center text-slate-400">No CMDB nodes match the selected filters.</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {topology.length > 0 && (
                  <div className="bg-slate-900 p-5 rounded-xl border border-slate-800">
                    <h4 className="font-bold text-white text-xs mb-3 uppercase tracking-wider">Live Service Dependency Topology</h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                      {topology.map((n) => (
                        <div key={n.id} className="p-3 bg-slate-800/80 rounded-xl border border-slate-700">
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-mono text-cyan-400 font-bold text-[10px]">{n.id}</span>
                            <span className={`w-2 h-2 rounded-full ${n.status === 'Operational' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                          </div>
                          <div className="font-bold text-white text-[11px] truncate">{n.label}</div>
                          <div className="text-[9px] text-slate-400 mt-1">{n.type}</div>
                          <div className="mt-2 text-[10px] flex justify-between font-mono text-slate-300 border-t border-slate-700 pt-1">
                            <span className="text-emerald-400">Health: {n.health_score}%</span>
                            <span>CPU: {n.cpu_pct}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'problems' && (
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <i className="fa-solid fa-triangle-exclamation text-amber-500" /> Known Error Database (KEDB) &amp; 5-Whys Root Cause Investigations
                    </h3>
                    <p className="text-xs text-slate-500">Documented root causes, validated temporary workarounds, and permanent architectural fixes.</p>
                  </div>
                  <span className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded text-xs font-bold font-mono">
                    ITIL Problem Registry
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Problem Code &amp; Title</th>
                        <th className="p-3">Category</th>
                        <th className="p-3">Priority</th>
                        <th className="p-3">Root Cause Analysis (5-Whys)</th>
                        <th className="p-3">Workaround / Permanent Fix</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-center">KEDB</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {problems.map((p) => (
                        <tr key={p.id || p.problem_code} className="hover:bg-slate-50 transition">
                          <td className="p-3">
                            <div className="font-mono font-bold text-amber-700 text-[11px]">{p.problem_code}</div>
                            <div className="font-bold text-slate-900 mt-0.5">{p.title}</div>
                            <div className="text-[10px] text-slate-400 font-mono">Impact: {p.impacted_ci_code || 'CI-PROD-01'}</div>
                          </td>
                          <td className="p-3 text-slate-700">{p.category}</td>
                          <td className="p-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              {p.priority || 'P2-High'}
                            </span>
                          </td>
                          <td className="p-3 text-slate-600 max-w-xs">{p.root_cause_analysis}</td>
                          <td className="p-3 max-w-sm">
                            {p.temporary_workaround && (
                              <div className="text-emerald-700 font-semibold text-[11px]">Workaround: {p.temporary_workaround}</div>
                            )}
                            {p.permanent_fix_plan && (
                              <div className="text-slate-500 text-[11px] mt-0.5">Fix: {p.permanent_fix_plan}</div>
                            )}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-[10px]">
                              {p.status}
                            </span>
                          </td>
                          <td className="p-3 text-center whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${p.kedb_published ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                              {p.kedb_published ? '✓ KEDB' : 'Draft'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'cab' && (
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                      <i className="fa-solid fa-code-compare text-blue-600" /> Change Advisory Board (CAB) &amp; Release Governance
                    </h3>
                    <p className="text-xs text-slate-500">Formal review and authorization of production changes with mandatory rollback plans.</p>
                  </div>
                  <button onClick={() => setModal('rfc')} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shadow">
                    <i className="fa-solid fa-plus" /> Submit CR
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">CR Code &amp; Title</th>
                        <th className="p-3">Type</th>
                        <th className="p-3">Impact Scope</th>
                        <th className="p-3">Risk Level</th>
                        <th className="p-3">Scheduled Window</th>
                        <th className="p-3">Rollback Plan</th>
                        <th className="p-3">CAB Status</th>
                        <th className="p-3 text-center">CAB Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {changes.map((ch) => (
                        <tr key={ch.id} className="hover:bg-slate-50 transition">
                          <td className="p-3">
                            <div className="font-mono font-bold text-purple-700">{ch.cr_code}</div>
                            <div className="font-bold text-slate-900 mt-0.5">{ch.title}</div>
                          </td>
                          <td className="p-3 text-slate-700">{ch.change_type}</td>
                          <td className="p-3 text-slate-600 max-w-xs">{ch.impact_scope}</td>
                          <td className="p-3 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${ch.risk_level === 'High' || ch.risk_level === 'Critical'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-800'
                              }`}>
                              {ch.risk_level}
                            </span>
                          </td>
                          <td className="p-3 font-mono text-[10px] text-slate-500 whitespace-nowrap">
                            {ch.scheduled_start_time ? new Date(ch.scheduled_start_time).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : '--'}
                          </td>
                          <td className="p-3 text-slate-600 max-w-xs truncate" title={ch.backout_rollback_plan}>
                            {ch.backout_rollback_plan || '--'}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 font-bold text-[10px]">{ch.cab_status}</span>
                          </td>
                          <td className="p-3 text-center space-x-1.5 whitespace-nowrap">
                            <button onClick={() => handleCABReview(ch.id, 'Approve')} disabled={busy} className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-[10px]">
                              Approve
                            </button>
                            <button onClick={() => handleCABReview(ch.id, 'Reject')} disabled={busy} className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded font-bold text-[10px]">
                              Reject
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'runbooks' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {runbooks.map((rb) => (
                    <div key={rb.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-purple-700">{rb.fix_code}</span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            {rb.execution_type || 'AUTOMATED'}
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-sm">{rb.fix_name}</h4>
                        <div className="text-[11px] text-slate-500">
                          Target: <strong className="text-slate-700">{rb.target_ci_type}</strong>
                        </div>
                        <div className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded border border-slate-100">
                          Trigger: <span className="font-mono">{rb.trigger_alert_pattern}</span>
                        </div>
                        <div className="flex justify-between text-[11px] text-slate-500 pt-1">
                          <span>Success: <strong className="text-emerald-600">{rb.success_rate_pct ?? 99}%</strong></span>
                          <span>Runs: <strong className="font-mono text-slate-800">{rb.execution_count ?? 0}</strong></span>
                        </div>
                      </div>
                      <button
                        onClick={() => handleExecuteRunbook(rb.id, 'CI-PROD-01')}
                        disabled={busy}
                        className="w-full py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5"
                      >
                        <i className="fa-solid fa-bolt" /> Execute Self-Healing
                      </button>
                    </div>
                  ))}
                </div>
                <div className="bg-slate-950 text-emerald-400 rounded-xl p-4 font-mono text-[11px] border border-slate-800 space-y-1 max-h-48 overflow-y-auto">
                  {runbookLog.map((line, idx) => (
                    <div key={idx}>{line}</div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'loi' && (
              <div className="space-y-5">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <i className="fa-solid fa-file-signature text-emerald-600" /> IT Infrastructure Letters of Intent (LOIs)
                      </h3>
                      <p className="text-xs text-slate-500">Official legal procurement commitments, hardware reservations, and commercial milestones.</p>
                    </div>
                    <button onClick={() => setModal('loi')} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1 shadow">
                      <i className="fa-solid fa-plus" /> Draft New LOI
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">LOI Number</th>
                          <th className="p-3">Vendor Name</th>
                          <th className="p-3">Asset Category</th>
                          <th className="p-3">Contract Value</th>
                          <th className="p-3">Delivery SLA</th>
                          <th className="p-3">Valid Until</th>
                          <th className="p-3">Signatory</th>
                          <th className="p-3">Status</th>
                          <th className="p-3 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {lois.map((l) => (
                          <tr key={l.id} className="hover:bg-slate-50 transition">
                            <td className="p-3 font-mono font-bold text-emerald-700 whitespace-nowrap">{l.loi_number}</td>
                            <td className="p-3">
                              <div className="font-bold text-slate-900">{l.vendor_name}</div>
                              <div className="text-[10px] text-slate-400">
                                {l.vendor_contact_person} {l.vendor_email ? `(${l.vendor_email})` : ''}
                              </div>
                            </td>
                            <td className="p-3 text-slate-700 text-xs">{l.asset_category || l.scope_of_procurement}</td>
                            <td className="p-3 font-mono font-bold text-slate-900 whitespace-nowrap">{formatINR(l.estimated_contract_value_inr ?? 0)}</td>
                            <td className="p-3 text-slate-600 font-mono whitespace-nowrap">{l.delivery_sla_weeks ?? 3} Weeks</td>
                            <td className="p-3 font-mono text-slate-600 whitespace-nowrap">
                              {l.valid_until_date ? new Date(l.valid_until_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '--'}
                            </td>
                            <td className="p-3">
                              <div className="font-bold text-slate-800 text-[11px]">{l.director_signatory || 'Varadi Vijay'}</div>
                              <div className="text-[9px] text-slate-400 font-mono">{l.company_cin || 'U85500KA2026OPC222069'}</div>
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                {l.status}
                              </span>
                            </td>
                            <td className="p-3 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setPreviewLoi({ id: l.id, loi_number: l.loi_number, vendor_name: l.vendor_name })}
                                  className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded text-[10px] font-bold transition inline-flex items-center gap-1"
                                >
                                  <i className="fa-solid fa-eye" /> View Formal LOI
                                </button>
                                <a
                                  href={`/api/v1/itsm/procurement-lois/${l.id}/html`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded text-[10px] font-bold transition inline-flex items-center gap-1"
                                >
                                  <i className="fa-solid fa-arrow-up-right-from-square" /> Open Tab
                                </a>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <i className="fa-solid fa-handshake-angle text-blue-600" /> Operational Service Level Agreements (SLAs)
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">Service Code &amp; Name</th>
                          <th className="p-3">Tier</th>
                          <th className="p-3">Uptime Target</th>
                          <th className="p-3">Current Month</th>
                          <th className="p-3">P1 Resolution SLA</th>
                          <th className="p-3">P2 Resolution SLA</th>
                          <th className="p-3">Penalty / Remedy Clause</th>
                          <th className="p-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {slas.map((s, idx) => (
                          <tr key={s.service_code || idx} className="hover:bg-slate-50 transition">
                            <td className="p-3">
                              <div className="font-mono font-bold text-cyan-700 text-[11px]">{s.service_code}</div>
                              <div className="font-bold text-slate-900">{s.service_name}</div>
                            </td>
                            <td className="p-3 text-slate-700">{s.service_tier || 'Tier-0 Mission Critical'}</td>
                            <td className="p-3 font-mono">{s.target_uptime_pct}%</td>
                            <td className="p-3 font-mono font-bold text-emerald-600">{s.current_monthly_uptime_pct}%</td>
                            <td className="p-3 font-mono text-slate-700">{s.p1_resolution_hours ?? 2} hrs</td>
                            <td className="p-3 font-mono text-slate-700">{s.p2_resolution_hours ?? 6} hrs</td>
                            <td className="p-3 text-slate-500 max-w-xs">{s.sla_penalty_clause || '5% service credit per 0.1% breach'}</td>
                            <td className="p-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-[10px]">
                                {s.status || 'Active'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Modals */}
      {modal === 'ci' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleCreateCI} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Register Configuration Item (CI Node)</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">CI Code *</label>
                <input required value={ciForm.ci_code} onChange={(e) => setCiForm({ ...ciForm, ci_code: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="CI-PROD-09" />
              </div>
              <div>
                <label className="block font-bold mb-1">CI Name *</label>
                <input required value={ciForm.ci_name} onChange={(e) => setCiForm({ ...ciForm, ci_name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">IP Address</label>
                <input value={ciForm.ip_address} onChange={(e) => setCiForm({ ...ciForm, ip_address: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Cloud Provider</label>
                <input value={ciForm.cloud_provider} onChange={(e) => setCiForm({ ...ciForm, cloud_provider: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-cyan-600 text-white rounded-lg text-xs font-bold">Register CI</button>
            </div>
          </form>
        </div>
      )}

      {modal === 'rfc' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleCreateRFC} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-blue-700 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Submit Change Request to CAB</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">CR Code *</label>
                  <input required value={rfcForm.cr_code} onChange={(e) => setRfcForm({ ...rfcForm, cr_code: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="CR-2026-09" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Change Type</label>
                  <select value={rfcForm.change_type} onChange={(e) => setRfcForm({ ...rfcForm, change_type: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="Normal">Normal (CAB Review)</option>
                    <option value="Standard">Standard (Pre-Approved)</option>
                    <option value="Emergency">Emergency (Fast-Track)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Title *</label>
                <input required value={rfcForm.title} onChange={(e) => setRfcForm({ ...rfcForm, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="Apply TLS 1.3 cipher suite hardening" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Impact Scope *</label>
                  <input required value={rfcForm.impact_scope} onChange={(e) => setRfcForm({ ...rfcForm, impact_scope: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Risk Level</label>
                  <select value={rfcForm.risk_level} onChange={(e) => setRfcForm({ ...rfcForm, risk_level: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Reason for Change *</label>
                <textarea required rows={2} value={rfcForm.reason_for_change} onChange={(e) => setRfcForm({ ...rfcForm, reason_for_change: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Step-by-Step Implementation Plan *</label>
                <textarea required rows={2} value={rfcForm.implementation_plan} onChange={(e) => setRfcForm({ ...rfcForm, implementation_plan: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Backout &amp; Rollback Plan *</label>
                <textarea required rows={2} value={rfcForm.backout_rollback_plan} onChange={(e) => setRfcForm({ ...rfcForm, backout_rollback_plan: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">Submit to CAB</button>
            </div>
          </form>
        </div>
      )}

      {modal === 'loi' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleCreateLOI} className="bg-white rounded-2xl shadow-2xl border max-w-2xl w-full overflow-hidden max-h-[92vh] flex flex-col">
            <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white px-6 py-4 flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2.5">
                <i className="fa-solid fa-file-signature text-emerald-400" />
                <h3 className="font-bold text-sm">Draft IT Procurement Letter of Intent (LOI)</h3>
              </div>
              <button type="button" onClick={() => setModal(null)} className="text-slate-300 hover:text-white"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">LOI Reference Number *</label>
                  <input required value={loiForm.loi_number} onChange={(e) => setLoiForm({ ...loiForm, loi_number: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" placeholder="LOI-IT-2026-003" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Vendor Enterprise Name *</label>
                  <input required value={loiForm.vendor_name} onChange={(e) => setLoiForm({ ...loiForm, vendor_name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Tata Communications Ltd" />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Vendor Contact Person *</label>
                  <input required value={loiForm.vendor_contact_person} onChange={(e) => setLoiForm({ ...loiForm, vendor_contact_person: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Amit Saxena (Key Account Director)" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Vendor Official Email *</label>
                  <input required type="email" value={loiForm.vendor_email} onChange={(e) => setLoiForm({ ...loiForm, vendor_email: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="amit.saxena@tatacommunications.com" />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Vendor Registered Address</label>
                <input value={loiForm.vendor_address} onChange={(e) => setLoiForm({ ...loiForm, vendor_address: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="VSB, Mahatma Gandhi Road, Fort, Mumbai - 400001, Maharashtra" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Asset Category</label>
                  <input value={loiForm.asset_category} onChange={(e) => setLoiForm({ ...loiForm, asset_category: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Tier-4 Datacenter Colocation & Dark Fiber" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Estimated Value (INR) *</label>
                  <input required type="number" value={loiForm.estimated_contract_value_inr} onChange={(e) => setLoiForm({ ...loiForm, estimated_contract_value_inr: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Scope of Procurement *</label>
                <textarea required rows={2} value={loiForm.scope_of_procurement} onChange={(e) => setLoiForm({ ...loiForm, scope_of_procurement: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Lease of 2x Dedicated Server Racks (42U, 12kW redundant A+B power feeds) with 10Gbps cross-connect dark fiber link to Horamavu HQ." />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Equipment Specifications *</label>
                <textarea required rows={2} value={loiForm.equipment_specifications} onChange={(e) => setLoiForm({ ...loiForm, equipment_specifications: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono text-[11px]" placeholder="2x 42U Server Racks, Dual 32A PDU feeds, 99.999% power uptime SLA, 10Gbps dedicated point-to-point dark fiber loop." />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Delivery SLA (Weeks)</label>
                  <input type="number" min={1} value={loiForm.delivery_sla_weeks} onChange={(e) => setLoiForm({ ...loiForm, delivery_sla_weeks: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">LOI Valid Through Date</label>
                  <input type="date" value={loiForm.valid_until_date} onChange={(e) => setLoiForm({ ...loiForm, valid_until_date: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
                </div>
              </div>
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-900">
                <strong>Corporate Signatory:</strong> Varadi Vijay, Founder &amp; Sole Director &bull; CIN: <span className="font-mono">U85500KA2026OPC222069</span>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2 shrink-0">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-200/60">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow">Generate LOI</button>
            </div>
          </form>
        </div>
      )}

      {previewLoi && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-4xl w-full h-[88vh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-3 flex justify-between items-center shrink-0">
              <div>
                <h3 className="font-bold text-sm">{previewLoi.loi_number} &mdash; {previewLoi.vendor_name}</h3>
                <p className="text-[11px] text-slate-400">Formal Legal Procurement Letter of Intent</p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/api/v1/itsm/procurement-lois/${previewLoi.id}/html`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold"
                >
                  Open Full Tab
                </a>
                <button type="button" onClick={() => setPreviewLoi(null)} className="text-slate-300 hover:text-white px-2">
                  <i className="fa-solid fa-xmark" />
                </button>
              </div>
            </div>
            <iframe
              title={`LOI-${previewLoi.loi_number}`}
              src={`/api/v1/itsm/procurement-lois/${previewLoi.id}/html`}
              className="w-full flex-1 bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ITSMView;
