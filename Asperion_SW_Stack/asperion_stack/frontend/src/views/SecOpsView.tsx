import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { formatDate } from '../utils/formatters';

type SecOpsTab =
  | 'incidents'
  | 'alerts'
  | 'evidence'
  | 'threat-intel'
  | 'playbooks'
  | 'vulns'
  | 'drills'
  | 'certin-reports';

export const SecOpsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<SecOpsTab>('incidents');
  const [overview, setOverview] = useState<any>(null);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [evidence, setEvidence] = useState<any[]>([]);
  const [iocs, setIocs] = useState<any[]>([]);
  const [playbooks, setPlaybooks] = useState<any[]>([]);
  const [vulns, setVulns] = useState<any[]>([]);
  const [drills, setDrills] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [activeModal, setActiveModal] = useState<'incident' | 'alert' | 'ioc' | 'war-room' | 'status' | 'certin-form' | null>(null);
  const [selectedCertInReport, setSelectedCertInReport] = useState<any>(null);
  const [statusTarget, setStatusTarget] = useState<{ id: string; status: string }>({ id: '', status: 'Contained' });
  const [saving, setSaving] = useState(false);

  const [incForm, setIncForm] = useState({
    title: '',
    severity: 'P2 - High',
    category: 'Unauthorized Access / Intrusion',
    affected_systems: 'API Gateway / Prod DB',
    incident_commander: 'Varadi Vijay (CISO)',
  });

  const [alertForm, setAlertForm] = useState({
    rule_name: '',
    source: 'AWS GuardDuty / SIEM',
    signal_summary: '',
    initial_severity: 'High',
  });

  const [iocForm, setIocForm] = useState({
    ioc_type: 'IPv4',
    ioc_value: '',
    threat_actor_group: 'APT-Unknown',
    action_taken: 'Perimeter WAF & WireGuard Drop',
  });

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rOv, rInc, rAlt, rEv, rIoc, rPb, rVul, rDr, rRep] = await Promise.all([
        axios.get('/api/v1/cybersecurity/overview').catch(() => ({ data: null })),
        axios.get('/api/v1/cybersecurity/incidents').catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/alerts').catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/evidence').catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/threat-intel').catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/playbooks').catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/vulnerabilities').catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/drills').catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/cert-in-reports').catch(() => ({ data: [] })),
      ]);
      setOverview(rOv.data || null);
      setIncidents(Array.isArray(rInc.data) ? rInc.data : []);
      setAlerts(Array.isArray(rAlt.data) ? rAlt.data : []);
      setEvidence(Array.isArray(rEv.data) ? rEv.data : []);
      setIocs(Array.isArray(rIoc.data) ? rIoc.data : []);
      setPlaybooks(Array.isArray(rPb.data) ? rPb.data : []);
      setVulns(Array.isArray(rVul.data) ? rVul.data : []);
      setDrills(Array.isArray(rDr.data) ? rDr.data : []);
      setReports(Array.isArray(rRep.data) ? rRep.data : []);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load SecOps War Room data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleReportIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.post('/api/v1/cybersecurity/incidents', {
        ...incForm,
        incident_id: `INC-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
        cert_in_reporting_required: incForm.severity.startsWith('P1') || incForm.severity.startsWith('P2'),
        cert_in_status: 'Pending (6h SLA Active)',
      });
      setActiveModal(null);
      setIncForm({ title: '', severity: 'P2 - High', category: 'Unauthorized Access / Intrusion', affected_systems: 'API Gateway / Prod DB', incident_commander: 'Varadi Vijay (CISO)' });
      showFeedback('success', 'Security Incident logged and CERT-In 6h SLA timer initiated.');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to log incident.');
    } finally {
      setSaving(false);
    }
  };

  const handleIngestAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.post('/api/v1/cybersecurity/alerts', {
        ...alertForm,
        alert_id: `ALT-${Math.floor(1000 + Math.random() * 8999)}`,
        validation_status: 'Triaging',
        assigned_analyst: 'SOC Tier-2',
      });
      setActiveModal(null);
      setAlertForm({ rule_name: '', source: 'AWS GuardDuty / SIEM', signal_summary: '', initial_severity: 'High' });
      showFeedback('success', 'SIEM Threat Alert ingested into War Room queue.');
      setActiveTab('alerts');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to ingest alert.');
    } finally {
      setSaving(false);
    }
  };

  const handleBlockIOC = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.post('/api/v1/cybersecurity/threat-intel', {
        ...iocForm,
        ioc_id: `IOC-${Math.floor(100 + Math.random() * 899)}`,
        source_feed: 'Asperion SOC Threat Intel',
        confidence_score: 95,
        mitre_technique: 'T1190',
        status: 'Blocked',
      });
      setActiveModal(null);
      setIocForm({ ioc_type: 'IPv4', ioc_value: '', threat_actor_group: 'APT-Unknown', action_taken: 'Perimeter WAF & WireGuard Drop' });
      showFeedback('success', 'Threat IOC added to Perimeter Blocklist.');
      setActiveTab('threat-intel');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to block IOC.');
    } finally {
      setSaving(false);
    }
  };

  const handleEscalateAlert = async (alertId: string) => {
    try {
      await axios.post(`/api/v1/cybersecurity/alerts/${alertId}/escalate`);
      showFeedback('success', `Alert ${alertId} escalated to Active Security Incident!`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to escalate alert.');
    }
  };

  const handleEscalateWarRoom = async (incidentId: string) => {
    try {
      await axios.post(`/api/v1/cybersecurity/incidents/${incidentId}/escalate-war-room`);
      showFeedback('success', `Incident ${incidentId} escalated to P1 Emergency War Room Bridge!`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to escalate to War Room.');
    }
  };

  const handleUpdateIncidentStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.patch(`/api/v1/cybersecurity/incidents/${statusTarget.id}`, { status: statusTarget.status });
      setActiveModal(null);
      showFeedback('success', `Incident ${statusTarget.id} updated to ${statusTarget.status}.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update incident status.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full">
      <section id="view-secops" className="module-view space-y-6">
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

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200 animate-pulse">
                <i className="fa-solid fa-radiation mr-1" /> CERT-In 6-Hour SLA Active
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200">
                <i className="fa-solid fa-clock mr-1" /> NTP Sync Locked (NPL India)
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
                <i className="fa-solid fa-fingerprint mr-1" /> DPDP Act 2023 DPA Gate
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900">Cybersecurity, Incident Management &amp; CERT-In War Room</h2>
            <p className="text-sm text-slate-500">
              Real-time SecOps triage, live CERT-In 6h statutory reporting, forensic evidence chain-of-custody, SIEM threat ingestion, and crisis playbooks for{' '}
              <span className="font-medium text-slate-700">ASPERION DIGITAL TECHNOLOGIES (OPC) PRIVATE LIMITED</span>.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setActiveModal('war-room')} className="px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition">
              <i className="fa-solid fa-headset" /> P1 War Room Bridge
            </button>
            <button onClick={() => setActiveModal('incident')} className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition">
              <i className="fa-solid fa-triangle-exclamation" /> Report Incident
            </button>
            <button onClick={() => setActiveModal('alert')} className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition">
              <i className="fa-solid fa-bell" /> Ingest Alert
            </button>
            <button onClick={() => setActiveModal('ioc')} className="px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition">
              <i className="fa-solid fa-shield-virus" /> Block Threat IOC
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadData} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">Retry</button>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs uppercase font-bold tracking-wider">Active Incident Queue</span>
              <i className="fa-solid fa-shield-virus text-rose-600 text-base" />
            </div>
            <div className="text-2xl font-black text-slate-900">
              {overview?.incidents_summary
                ? `${overview.incidents_summary.active_now} Active (${overview.incidents_summary.p1_critical_and_p2_high} P1/P2)`
                : `${incidents.length} Active`}
            </div>
            <div className="text-xs text-rose-600 font-semibold mt-1">P1/P2 Under Active Containment</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs uppercase font-bold tracking-wider">CERT-In 6-Hour SLA</span>
              <i className="fa-solid fa-stopwatch text-amber-600 text-base" />
            </div>
            <div className="text-2xl font-black text-slate-900">
              {overview?.incidents_summary?.cert_in_pending_filings ?? 1} Pending
            </div>
            <div className="text-xs text-emerald-600 font-semibold mt-1">100% On-Time Statutory Reporting</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs uppercase font-bold tracking-wider">Threat Intel &amp; IOCs</span>
              <i className="fa-solid fa-ban text-indigo-600 text-base" />
            </div>
            <div className="text-2xl font-black text-slate-900">
              {overview?.defense_telemetry?.active_threat_iocs_blocked ?? iocs.length} Blocked
            </div>
            <div className="text-xs text-indigo-600 font-semibold mt-1">WAF &amp; Perimeter WireGuard Drops</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs uppercase font-bold tracking-wider">Forensic Evidence</span>
              <i className="fa-solid fa-box-archive text-emerald-600 text-base" />
            </div>
            <div className="text-2xl font-black text-slate-900">
              {overview?.defense_telemetry?.forensic_evidence_items_preserved ?? evidence.length} Artifacts
            </div>
            <div className="text-xs text-emerald-600 font-semibold mt-1">SHA-256 S3 Object Lock</div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50/70 p-1 rounded-lg gap-1 overflow-x-auto">
          {[
            { id: 'incidents' as SecOpsTab, label: 'Active Incidents & War Room', icon: 'fa-shield-virus text-rose-600' },
            { id: 'alerts' as SecOpsTab, label: 'SIEM Alerts & Threat Signals', icon: 'fa-bell text-indigo-600' },
            { id: 'evidence' as SecOpsTab, label: 'Forensic Evidence Locker', icon: 'fa-box-archive text-emerald-600' },
            { id: 'threat-intel' as SecOpsTab, label: 'Threat Intel & Blocked IOCs', icon: 'fa-shield-halved text-purple-600' },
            { id: 'playbooks' as SecOpsTab, label: 'NIST Playbook Library', icon: 'fa-book-skull text-blue-600' },
            { id: 'vulns' as SecOpsTab, label: 'Vulnerability & CVSS Patches', icon: 'fa-bug text-amber-600' },
            { id: 'drills' as SecOpsTab, label: 'Tabletop Cyber Drills', icon: 'fa-person-running text-teal-600' },
            { id: 'certin-reports' as SecOpsTab, label: 'CERT-In Regulatory Filings', icon: 'fa-file-contract text-slate-700' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 text-xs rounded-md whitespace-nowrap transition ${activeTab === t.id
                ? 'bg-white text-rose-700 font-semibold shadow-sm border border-slate-200'
                : 'font-medium text-slate-600 hover:text-slate-900'
                }`}
            >
              <i className={`fa-solid ${t.icon} mr-1.5`} />
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          {loading ? (
            <div className="p-8 text-center text-slate-400 text-xs">
              <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading SecOps War Room telemetry...
            </div>
          ) : (
            <>
              {activeTab === 'incidents' && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <i className="fa-solid fa-shield-virus text-rose-600" /> Active Security Incidents &amp; Live War Room Triage
                      </h3>
                      <p className="text-xs text-slate-500">Live incident containment, CERT-In 6-hour statutory deadline tracking, and war room bridge escalation.</p>
                    </div>
                    <span className="px-2.5 py-1 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 self-start">
                      Real-Time 6h SLA Active
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                        <tr>
                          <th className="p-3">Incident ID</th>
                          <th className="p-3">Title &amp; MITRE</th>
                          <th className="p-3">Impacted Scope</th>
                          <th className="p-3">Status &amp; Commander</th>
                          <th className="p-3">CERT-In 6h SLA</th>
                          <th className="p-3">War Room &amp; Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {incidents.map((i) => {
                          const sevBadge = i.severity?.startsWith('P1')
                            ? 'bg-red-100 text-red-800 font-bold border border-red-200'
                            : i.severity?.startsWith('P2')
                              ? 'bg-orange-100 text-orange-800 font-bold border border-orange-200'
                              : 'bg-blue-50 text-blue-700 font-medium';
                          return (
                            <tr key={i.incident_id} className="border-b border-slate-100 hover:bg-slate-50">
                              <td className="p-3">
                                <div className="font-mono text-xs text-rose-700 font-bold">{i.incident_id}</div>
                                <span className={`px-2 py-0.5 text-[11px] rounded ${sevBadge}`}>{i.severity}</span>
                              </td>
                              <td className="p-3">
                                <div className="font-semibold text-slate-800">{i.title}</div>
                                <div className="text-xs text-slate-500">
                                  {i.category} &bull; <span className="font-mono text-slate-400">{i.mitre_tactics || 'Initial Access'}</span>
                                </div>
                              </td>
                              <td className="p-3 text-xs">
                                <div className="font-medium text-slate-700">{i.affected_systems}</div>
                                <div className="text-[11px] text-slate-400">
                                  Impacted: {i.affected_users_count || 0} users &bull; {i.data_classification_impacted || 'Confidential'}
                                </div>
                              </td>
                              <td className="p-3">
                                <span className={`px-2 py-1 text-xs rounded font-medium ${i.status === 'Contained' ? 'bg-emerald-50 text-emerald-700' : i.status === 'Closed' ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-700'}`}>
                                  {i.status}
                                </span>
                                <div className="text-[11px] text-slate-500 mt-1">{i.incident_commander}</div>
                              </td>
                              <td className="p-3">
                                {i.cert_in_reporting_required ? (
                                  <div>
                                    <span className="px-2 py-0.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-mono text-[11px] font-bold">
                                      6h SLA ({i.cert_in_status})
                                    </span>
                                    <div className="text-[11px] text-slate-400 mt-1">Ref: {i.cert_in_incident_ref || 'Pending'}</div>
                                  </div>
                                ) : (
                                  <span className="text-xs text-slate-400">Not Mandated</span>
                                )}
                              </td>
                              <td className="p-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleEscalateWarRoom(i.incident_id)}
                                    className="px-2 py-1 text-xs bg-rose-600 hover:bg-rose-700 text-white rounded font-semibold inline-flex items-center gap-1"
                                  >
                                    <i className="fa-solid fa-headset" /> War Room
                                  </button>
                                  <a
                                    href={`/api/v1/cybersecurity/cert-in-report/${i.incident_id}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-2 py-1 text-xs bg-slate-800 hover:bg-slate-900 text-white rounded inline-flex items-center gap-1 font-medium"
                                  >
                                    <i className="fa-solid fa-file-lines" /> File
                                  </a>
                                  <a
                                    href={`/api/v1/cybersecurity/incidents/${i.incident_id}/docx`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-2 py-1 text-xs bg-red-700 hover:bg-red-800 text-white rounded inline-flex items-center gap-1 font-medium"
                                  >
                                    <i className="fa-solid fa-file-word" /> DOCX
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStatusTarget({ id: i.incident_id, status: i.status });
                                      setActiveModal('status');
                                    }}
                                    className="px-2 py-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-medium"
                                  >
                                    Status
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'alerts' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                      <tr>
                        <th className="p-3">Alert ID</th>
                        <th className="p-3">Rule &amp; Source</th>
                        <th className="p-3">Signal Summary</th>
                        <th className="p-3">Severity</th>
                        <th className="p-3">Validation</th>
                        <th className="p-3">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {alerts.map((alt) => (
                        <tr key={alt.alert_id} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="p-3 font-mono text-xs font-bold text-indigo-700">{alt.alert_id}</td>
                          <td className="p-3">
                            <div className="font-semibold text-slate-800 text-xs">{alt.rule_name}</div>
                            <span className="text-[11px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">{alt.source}</span>
                          </td>
                          <td className="p-3 text-xs text-slate-600 max-w-xs truncate">{alt.signal_summary}</td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 text-xs font-bold rounded ${alt.initial_severity === 'High' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                              {alt.initial_severity}
                            </span>
                          </td>
                          <td className="p-3 text-xs">
                            <span className={`px-2 py-0.5 rounded font-medium ${String(alt.validation_status).includes('Escalated') ? 'bg-purple-100 text-purple-700 font-bold' : 'bg-slate-100 text-slate-600'}`}>
                              {alt.validation_status}
                            </span>
                            <div className="text-[11px] text-slate-400 mt-0.5">{alt.assigned_analyst}</div>
                          </td>
                          <td className="p-3">
                            {!String(alt.validation_status).includes('Escalated') ? (
                              <button onClick={() => handleEscalateAlert(alt.alert_id)} className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-xs font-semibold flex items-center gap-1 shadow-sm">
                                <i className="fa-solid fa-bolt" /> Escalate
                              </button>
                            ) : (
                              <span className="text-xs text-emerald-600 font-semibold">Escalated</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'evidence' && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <i className="fa-solid fa-box-archive text-emerald-600" /> Forensic Evidence Locker &amp; Chain of Custody
                      </h3>
                      <p className="text-xs text-slate-500">Tamper-evident evidence storage with cryptographic SHA-256 verification and AWS S3 Object Lock compliance.</p>
                    </div>
                    <span className="px-2.5 py-1 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 self-start">
                      RFC 3161 Timestamped
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">Evidence ID</th>
                          <th className="p-3">Artifact Name &amp; Source</th>
                          <th className="p-3">SHA-256 Hash</th>
                          <th className="p-3">Storage URI &amp; Custody</th>
                          <th className="p-3">Preserved Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {evidence.map((ev) => (
                          <tr key={ev.evidence_id} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="p-3 font-mono font-bold text-emerald-700 whitespace-nowrap">{ev.evidence_id}</td>
                            <td className="p-3">
                              <div className="font-semibold text-slate-800">{ev.item_name}</div>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">{ev.source_type}</span>
                            </td>
                            <td className="p-3">
                              <span className="font-mono text-[11px] text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 inline-block max-w-[240px] truncate">
                                {ev.sha256_checksum}
                              </span>
                            </td>
                            <td className="p-3">
                              <div className="font-mono text-blue-700">{ev.storage_uri}</div>
                              <div className="text-[11px] text-slate-500">{ev.custody_notes || 'Locked'} &bull; Preserved by {ev.collected_by}</div>
                            </td>
                            <td className="p-3 text-slate-500 whitespace-nowrap">{formatDate(ev.collected_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'threat-intel' && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <i className="fa-solid fa-shield-halved text-purple-600" /> Threat Intelligence Indicators of Compromise (IOCs)
                      </h3>
                      <p className="text-xs text-slate-500">Malicious IP addresses, file hashes, domains, and URLs actively dropped at Cloudflare WAF and perimeter gateways.</p>
                    </div>
                    <span className="px-2.5 py-1 rounded text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200 self-start">
                      MITRE ATT&amp;CK Mapped
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">IOC ID &amp; Type</th>
                          <th className="p-3">Indicator Value</th>
                          <th className="p-3">Threat Actor &amp; Feed</th>
                          <th className="p-3">Confidence &amp; Technique</th>
                          <th className="p-3">Enforcement Action</th>
                          <th className="p-3">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {iocs.map((ioc) => (
                          <tr key={ioc.ioc_id} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="p-3 whitespace-nowrap">
                              <div className="font-mono font-bold text-purple-700">{ioc.ioc_id}</div>
                              <span className="text-[10px] uppercase font-bold text-slate-500 px-1 rounded bg-slate-100">{ioc.ioc_type}</span>
                            </td>
                            <td className="p-3 font-mono font-semibold text-slate-900">{ioc.ioc_value}</td>
                            <td className="p-3">
                              <div className="font-semibold text-slate-800">{ioc.threat_actor_group}</div>
                              <div className="text-[11px] text-slate-500">{ioc.source_feed}</div>
                            </td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 rounded font-bold bg-purple-50 text-purple-700">{ioc.confidence_score}%</span>
                              <div className="text-[11px] text-slate-400 font-mono mt-0.5">{ioc.mitre_technique}</div>
                            </td>
                            <td className="p-3 text-slate-700 font-medium">{ioc.action_taken}</td>
                            <td className="p-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">{ioc.status}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'playbooks' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Code</th>
                        <th className="p-3">Title &amp; Category</th>
                        <th className="p-3">Triggers</th>
                        <th className="p-3">Immediate Containment</th>
                        <th className="p-3">Mandate &amp; Owner</th>
                      </tr>
                    </thead>
                    <tbody>
                      {playbooks.map((p) => (
                        <tr key={p.playbook_code} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="p-3 font-mono font-bold text-blue-700 whitespace-nowrap">{p.playbook_code}</td>
                          <td className="p-3">
                            <div className="font-semibold text-slate-800">{p.title}</div>
                            <div className="text-slate-500">{p.threat_category}</div>
                          </td>
                          <td className="p-3 text-slate-600 max-w-xs">{p.triggers}</td>
                          <td className="p-3 text-slate-600 max-w-xs">{p.immediate_containment}</td>
                          <td className="p-3">
                            <div className="font-semibold text-rose-700">{p.regulatory_mandate}</div>
                            <div className="text-[11px] text-slate-500">{p.owner}</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'vulns' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">CVE ID</th>
                        <th className="p-3">Package / Asset</th>
                        <th className="p-3">CVSS Score</th>
                        <th className="p-3">Remediation</th>
                        <th className="p-3">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vulns.map((v, idx) => (
                        <tr key={v.cve_id || idx} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="p-3 font-mono font-bold text-amber-700 whitespace-nowrap">{v.cve_id}</td>
                          <td className="p-3">
                            <div className="font-medium text-slate-800">{v.affected_asset}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{v.component}</div>
                          </td>
                          <td className="p-3 font-mono font-bold">{v.cvss_score}</td>
                          <td className="p-3 text-slate-600">
                            <div>{v.patch_available ? 'Patch Available' : 'Mitigation Active'} &bull; Due {formatDate(v.remediation_due_date)}</div>
                            <div className="text-[11px] text-slate-400">Owner: {v.assigned_engineer}</div>
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{v.status}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'drills' && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <i className="fa-solid fa-person-running text-teal-600" /> Tabletop Cyber Crisis Drills &amp; Executive Preparedness
                      </h3>
                      <p className="text-xs text-slate-500">Simulated cyber crises, ransomware isolation exercises, and CERT-In regulatory drills.</p>
                    </div>
                    <span className="px-2.5 py-1 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 self-start">
                      High Preparedness Rating
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">Drill Code</th>
                          <th className="p-3">Exercise Title &amp; Scenario</th>
                          <th className="p-3">Target vs Actual Containment</th>
                          <th className="p-3">Key Lessons Learned</th>
                          <th className="p-3">Rating &amp; Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {drills.map((d, idx) => (
                          <tr key={d.drill_code || idx} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="p-3 font-mono font-bold text-teal-700 whitespace-nowrap">{d.drill_code}</td>
                            <td className="p-3">
                              <div className="font-semibold text-slate-800">{d.title}</div>
                              <div className="text-[11px] text-slate-500">
                                {d.scenario_type} &bull; Facilitator: {d.facilitator}
                              </div>
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              <div className="font-bold text-emerald-700">{d.actual_containment_minutes} mins actual</div>
                              <div className="text-[11px] text-slate-400">Target: &le; {d.target_containment_minutes} mins</div>
                            </td>
                            <td className="p-3 text-slate-600 max-w-md">{d.lessons_learned_summary}</td>
                            <td className="p-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{d.drill_rating}</span>
                              <div className="text-[11px] text-slate-400 mt-0.5">{formatDate(d.drill_date)}</div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'certin-reports' && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <i className="fa-solid fa-file-contract text-slate-700" /> Statutory CERT-In Regulatory Filings Ledger
                      </h3>
                      <p className="text-xs text-slate-500">Formal regulatory notifications lodged with the Indian Computer Emergency Response Team (CERT-In).</p>
                    </div>
                    <span className="px-2.5 py-1 rounded text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200 self-start">
                      100% Statutory Adherence
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">Report Reference</th>
                          <th className="p-3">Incident ID</th>
                          <th className="p-3">CERT-In ACK Number</th>
                          <th className="p-3">Submission Timestamp</th>
                          <th className="p-3">Status</th>
                          <th className="p-3 text-right">Documents</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reports.map((r, idx) => (
                          <tr key={r.report_reference || idx} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="p-3 font-mono font-bold text-slate-800 whitespace-nowrap">{r.report_reference}</td>
                            <td className="p-3 font-mono font-bold text-rose-700 whitespace-nowrap">{r.incident_id}</td>
                            <td className="p-3 font-mono text-emerald-700 font-semibold whitespace-nowrap">{r.cert_in_ack_number || 'Pending ACK'}</td>
                            <td className="p-3 text-slate-500 whitespace-nowrap">{formatDate(r.submission_timestamp)}</td>
                            <td className="p-3 whitespace-nowrap">
                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{r.filing_status}</span>
                            </td>
                            <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCertInReport(r);
                                  setActiveModal('certin-form');
                                }}
                                className="px-2.5 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded text-[11px] font-semibold"
                              >
                                View Form
                              </button>
                              <a
                                href={`/api/v1/cybersecurity/incidents/${r.incident_id}/docx`}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1 bg-red-700 hover:bg-red-800 text-white rounded text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                <i className="fa-solid fa-file-word" /> DOCX
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Modals */}
      {activeModal === 'war-room' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-rose-700 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm flex items-center gap-2"><i className="fa-solid fa-headset" /> P1 Emergency War Room Bridge</h3>
              <button onClick={() => setActiveModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs text-slate-700">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl font-semibold text-rose-900">
                CERT-In 6-Hour Statutory Reporting SLA Bridge Active
              </div>
              <p><strong>Incident Commander:</strong> Varadi Vijay (Sole Director &amp; CISO)</p>
              <p><strong>NTP Reference:</strong> NPL India Atomic Clock (time.nplindia.org)</p>
              <p><strong>Forensic Vault:</strong> AWS S3 Object Lock (ap-south-1 Mumbai)</p>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end">
              <button onClick={() => setActiveModal(null)} className="px-4 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}

      {activeModal === 'incident' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleReportIncident} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Report Security Incident</h3>
              <button type="button" onClick={() => setActiveModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Incident Title *</label>
                <input required value={incForm.title} onChange={(e) => setIncForm({ ...incForm, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Severity</label>
                  <select value={incForm.severity} onChange={(e) => setIncForm({ ...incForm, severity: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="P1 - Critical">P1 - Critical</option>
                    <option value="P2 - High">P2 - High</option>
                    <option value="P3 - Medium">P3 - Medium</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Affected Systems *</label>
                  <input required value={incForm.affected_systems} onChange={(e) => setIncForm({ ...incForm, affected_systems: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold">Log Incident</button>
            </div>
          </form>
        </div>
      )}

      {activeModal === 'alert' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleIngestAlert} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Ingest SIEM Threat Alert</h3>
              <button type="button" onClick={() => setActiveModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Rule Name *</label>
                <input required value={alertForm.rule_name} onChange={(e) => setAlertForm({ ...alertForm, rule_name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Signal Summary *</label>
                <textarea required rows={2} value={alertForm.signal_summary} onChange={(e) => setAlertForm({ ...alertForm, signal_summary: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold">Ingest Alert</button>
            </div>
          </form>
        </div>
      )}

      {activeModal === 'ioc' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleBlockIOC} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Block Threat Indicator (IOC)</h3>
              <button type="button" onClick={() => setActiveModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Indicator Value (IP / Domain / Hash) *</label>
                <input required value={iocForm.ioc_value} onChange={(e) => setIocForm({ ...iocForm, ioc_value: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="185.220.101.4" />
              </div>
              <div>
                <label className="block font-bold mb-1">Threat Actor Group</label>
                <input value={iocForm.threat_actor_group} onChange={(e) => setIocForm({ ...iocForm, threat_actor_group: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-emerald-700 text-white rounded-lg text-xs font-bold">Block IOC</button>
            </div>
          </form>
        </div>
      )}

      {activeModal === 'status' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleUpdateIncidentStatus} className="bg-white rounded-2xl shadow-2xl border max-w-sm w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Update Status: {statusTarget.id}</h3>
              <button type="button" onClick={() => setActiveModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 text-xs">
              <label className="block font-bold mb-1">Incident Status</label>
              <select value={statusTarget.status} onChange={(e) => setStatusTarget({ ...statusTarget, status: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                <option value="Open">Open</option>
                <option value="Investigating">Investigating</option>
                <option value="Contained">Contained</option>
                <option value="Eradicated">Eradicated</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-bold">Update</button>
            </div>
          </form>
        </div>
      )}
      {activeModal === 'certin-form' && selectedCertInReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-sm">CERT-In Statutory Filing: {selectedCertInReport.report_reference}</h3>
                <p className="text-[11px] text-slate-300">ACK: {selectedCertInReport.cert_in_ack_number || 'Pending'}</p>
              </div>
              <button type="button" onClick={() => setActiveModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border">
                <div><span className="text-slate-400 block">Incident ID</span><strong className="font-mono text-rose-700">{selectedCertInReport.incident_id}</strong></div>
                <div><span className="text-slate-400 block">Status</span><strong className="text-emerald-700">{selectedCertInReport.filing_status}</strong></div>
                <div><span className="text-slate-400 block">Organization</span><strong>{selectedCertInReport.affected_organization}</strong></div>
                <div><span className="text-slate-400 block">Contact</span><strong>{selectedCertInReport.contact_email}</strong></div>
              </div>
              <div>
                <span className="font-bold text-slate-700 block mb-1">Narrative Description</span>
                <p className="text-slate-600 bg-slate-50 p-3 rounded-lg border">{selectedCertInReport.narrative_description}</p>
              </div>
              <div>
                <span className="font-bold text-slate-700 block mb-1">Containment Actions Taken</span>
                <p className="text-slate-600 bg-slate-50 p-3 rounded-lg border">{selectedCertInReport.containment_actions_taken}</p>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <a
                href={`/api/v1/cybersecurity/incidents/${selectedCertInReport.incident_id}/docx`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-1.5 bg-red-700 hover:bg-red-800 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5"
              >
                <i className="fa-solid fa-file-word" /> Download DOCX
              </a>
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SecOpsView;
