import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { formatDate } from '../utils/formatters';
import { downloadWithAuth } from '../utils/authenticatedDownload';

interface SecOpsViewProps {
  persona?: string;
}

type SecOpsTab =
  | 'incidents'
  | 'alerts'
  | 'evidence'
  | 'threat-intel'
  | 'playbooks'
  | 'vulns'
  | 'drills'
  | 'certin-reports';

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

function getCertInSlaState(inc: any): { label: string; badgeClass: string; key: 'BREACHED' | 'APPROACHING' | 'WITHIN' | 'SUBMITTED' | 'NONE' } {
  if (!inc?.cert_in_reporting_required) {
    return { label: 'Not Mandated', badgeClass: 'text-slate-400', key: 'NONE' };
  }
  if (inc.cert_in_status === 'Submitted') {
    return { label: 'Filing Completed', badgeClass: 'bg-emerald-100 text-emerald-800 border border-emerald-200', key: 'SUBMITTED' };
  }
  if (!inc.cert_in_deadline) {
    return { label: 'Deadline Missing', badgeClass: 'bg-amber-100 text-amber-800 border border-amber-200', key: 'APPROACHING' };
  }
  const raw = String(inc.cert_in_deadline);
  const deadlineMs = new Date(raw.endsWith('Z') ? raw : `${raw}Z`).getTime();
  if (Number.isNaN(deadlineMs)) {
    return { label: 'Invalid Deadline', badgeClass: 'bg-amber-100 text-amber-800 border border-amber-200', key: 'APPROACHING' };
  }
  const remainingMins = Math.floor((deadlineMs - Date.now()) / 60000);
  if (remainingMins <= 0) {
    return { label: 'SLA BREACHED', badgeClass: 'bg-rose-600 text-white border border-rose-700', key: 'BREACHED' };
  }
  if (remainingMins <= 60) {
    return { label: `Approaching (${remainingMins}m left)`, badgeClass: 'bg-amber-100 text-amber-800 border border-amber-200', key: 'APPROACHING' };
  }
  const hrs = Math.floor(remainingMins / 60);
  const mins = remainingMins % 60;
  return { label: `Within SLA (${hrs}h ${mins}m)`, badgeClass: 'bg-rose-50 text-rose-700 border border-rose-200', key: 'WITHIN' };
}

export const SecOpsView: React.FC<SecOpsViewProps> = ({ persona = 'director' }) => {
  const userEmail = personaToEmail(persona);
  const canManage = persona.toLowerCase() !== 'employee';
  const authHeaders = useMemo(() => ({ 'X-User-Email': userEmail }), [userEmail]);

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

  // Filters
  const [incSearch, setIncSearch] = useState('');
  const [incSevFilter, setIncSevFilter] = useState('ALL');
  const [incStatusFilter, setIncStatusFilter] = useState('ALL');
  const [incSlaFilter, setIncSlaFilter] = useState('ALL');
  const [tabSearch, setTabSearch] = useState('');
  const [iocTypeFilter, setIocTypeFilter] = useState('ALL');

  // Modals
  const [activeModal, setActiveModal] = useState<
    'incident' | 'alert' | 'ioc' | 'war-room' | 'incident-war-room' | 'status' | 'certin-form' | 'lodge-certin' | 'playbook' | 'create-playbook' | 'evidence' | 'vuln' | 'drill' | null
  >(null);
  const [pbForm, setPbForm] = useState({
    playbook_code: '',
    title: '',
    threat_category: 'NIST SP 800-61 Containment',
    triggers: '',
    immediate_containment: '',
    investigation_steps: 'Collect volatile memory, audit IAM/CloudTrail logs, and preserve SHA-256 evidence.',
    eradication_and_recovery: 'Revoke compromised credentials, patch root cause, and restore from clean snapshot.',
    regulatory_mandate: 'CERT-In Cybersecurity Directions 2022',
    owner: 'CISO / IT Security Lead',
    last_reviewed_date: new Date().toISOString().slice(0, 10),
  });
  const [evForm, setEvForm] = useState({
    incident_id: '',
    evidence_type: 'Log Export',
    title: '',
    sha256_hash: '',
    collected_by: 'Priya Nair (SecOps Lead)',
    storage_location: 's3://asperion-forensic-locker/object-lock/',
    chain_of_custody: '',
    description: '',
  });
  const [vulnForm, setVulnForm] = useState({
    cve_id: '',
    title: '',
    affected_package_or_asset: '',
    cvss_score: 7.5,
    severity: 'High',
    remediation_action: '',
    patch_version: '',
    assigned_engineer: '',
    target_date: '',
    status: 'Open',
  });
  const [drillForm, setDrillForm] = useState({
    drill_name: '',
    scenario_type: 'Ransomware Isolation',
    objective: '',
    conducted_at: new Date().toISOString().slice(0, 16),
    participants: '',
    coordinator: '',
    outcome_status: 'Passed',
    lessons_learned: '',
  });
  const [selectedCertInReport, setSelectedCertInReport] = useState<any>(null);
  const [selectedPlaybook, setSelectedPlaybook] = useState<any>(null);
  const [warRoomIncident, setWarRoomIncident] = useState<any>(null);
  const [warRoomNotes, setWarRoomNotes] = useState<any[]>([]);
  const [newWarRoomNote, setNewWarRoomNote] = useState('');
  const [statusTarget, setStatusTarget] = useState<{ id: string; status: string; incident_commander: string; containment_summary: string }>({
    id: '',
    status: 'Contained',
    incident_commander: '',
    containment_summary: '',
  });
  const [saving, setSaving] = useState(false);

  const [incForm, setIncForm] = useState({
    title: '',
    severity: 'P2-High',
    category: 'Unauthorized Cloud Access',
    affected_systems: 'API Gateway / Prod DB',
    data_classification: 'Confidential',
    estimated_impacted_users: 0,
    incident_commander: 'Priya Nair (SecOps Lead)',
    mitre_tactics: 'Initial Access, Defense Evasion',
    containment_summary: '',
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
    confirmed: false,
  });

  const [certInForm, setCertInForm] = useState({
    report_reference: `CERTIN-FILING-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
    incident_id: '',
    cert_in_ack_number: '',
    affected_organization: 'ASPERION DIGITAL TECHNOLOGIES (OPC) PRIVATE LIMITED',
    contact_email: 'ciso@asperion.in',
    narrative_description: '',
    containment_actions_taken: '',
    filing_status: 'Submitted',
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
        axios.get('/api/v1/cybersecurity/overview', { headers: authHeaders }).catch(() => ({ data: null })),
        axios.get('/api/v1/cybersecurity/incidents', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/alerts', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/evidence', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/threat-intel', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/playbooks', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/vulnerabilities', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/drills', { headers: authHeaders }).catch(() => ({ data: [] })),
        axios.get('/api/v1/cybersecurity/cert-in-reports', { headers: authHeaders }).catch(() => ({ data: [] })),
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
  }, [authHeaders]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openIncidentWarRoom = async (inc: any) => {
    setWarRoomIncident(inc);
    setActiveModal('incident-war-room');
    setNewWarRoomNote('');
    try {
      const res = await axios.get(`/api/v1/cybersecurity/incidents/${inc.incident_id}/notes`, { headers: authHeaders });
      setWarRoomNotes(Array.isArray(res.data) ? res.data : []);
    } catch {
      setWarRoomNotes([]);
    }
  };

  const handleAddWarRoomNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !warRoomIncident || !newWarRoomNote.trim() || saving) return;
    setSaving(true);
    try {
      await axios.post(
        `/api/v1/cybersecurity/incidents/${warRoomIncident.incident_id}/notes`,
        { note_text: newWarRoomNote.trim() },
        { headers: authHeaders }
      );
      setNewWarRoomNote('');
      const res = await axios.get(`/api/v1/cybersecurity/incidents/${warRoomIncident.incident_id}/notes`, { headers: authHeaders });
      setWarRoomNotes(Array.isArray(res.data) ? res.data : []);
      showFeedback('success', `Response note logged for ${warRoomIncident.incident_id}.`);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to add war room note.');
    } finally {
      setSaving(false);
    }
  };

  const handleReportIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || saving) return;
    setSaving(true);
    try {
      const res = await axios.post(
        '/api/v1/cybersecurity/incidents',
        {
          title: incForm.title.trim(),
          severity: incForm.severity,
          category: incForm.category,
          affected_systems: incForm.affected_systems.trim(),
          data_classification: incForm.data_classification,
          is_customer_facing: Number(incForm.estimated_impacted_users) > 0,
          estimated_impacted_users: Number(incForm.estimated_impacted_users) || 0,
          incident_commander: incForm.incident_commander.trim(),
          mitre_tactics: incForm.mitre_tactics.trim(),
          containment_summary: incForm.containment_summary.trim() || undefined,
        },
        { headers: authHeaders }
      );
      setActiveModal(null);
      setIncForm({
        title: '',
        severity: 'P2-High',
        category: 'Unauthorized Cloud Access',
        affected_systems: 'API Gateway / Prod DB',
        data_classification: 'Confidential',
        estimated_impacted_users: 0,
        incident_commander: 'Priya Nair (SecOps Lead)',
        mitre_tactics: 'Initial Access, Defense Evasion',
        containment_summary: '',
      });
      showFeedback('success', `Incident ${res.data?.incident_id || ''} logged and CERT-In 6h SLA timer initiated.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to log incident.');
    } finally {
      setSaving(false);
    }
  };

  const handleIngestAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || saving) return;
    setSaving(true);
    try {
      await axios.post(
        '/api/v1/cybersecurity/alerts',
        {
          rule_name: alertForm.rule_name.trim(),
          source: alertForm.source.trim(),
          signal_summary: alertForm.signal_summary.trim(),
          initial_severity: alertForm.initial_severity,
          alert_id: `ALT-${Math.floor(1000 + Math.random() * 8999)}`,
          validation_status: 'Under Investigation',
          assigned_analyst: 'SOC Tier-2',
        },
        { headers: authHeaders }
      );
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
    if (!canManage || saving) return;
    if (!iocForm.confirmed) {
      showFeedback('error', 'Please confirm perimeter blocking enforcement before submitting.');
      return;
    }
    setSaving(true);
    try {
      await axios.post(
        '/api/v1/cybersecurity/threat-intel',
        {
          ioc_type: iocForm.ioc_type,
          ioc_value: iocForm.ioc_value.trim(),
          threat_actor_group: iocForm.threat_actor_group.trim(),
          action_taken: iocForm.action_taken.trim(),
          ioc_id: `IOC-${Math.floor(100 + Math.random() * 899)}`,
          source_feed: 'Asperion SOC Threat Intel',
          confidence_score: 95,
          mitre_technique: 'T1190',
          status: 'Active_Blocked',
        },
        { headers: authHeaders }
      );
      setActiveModal(null);
      setIocForm({ ioc_type: 'IPv4', ioc_value: '', threat_actor_group: 'APT-Unknown', action_taken: 'Perimeter WAF & WireGuard Drop', confirmed: false });
      showFeedback('success', 'Threat IOC added to Perimeter Blocklist.');
      setActiveTab('threat-intel');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to block IOC.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleIocStatus = async (ioc: any) => {
    if (!canManage) return;
    const nextStatus = ioc.status === 'Active_Blocked' ? 'Unblocked' : 'Active_Blocked';
    try {
      await axios.patch(`/api/v1/cybersecurity/threat-intel/${ioc.ioc_id}`, { status: nextStatus }, { headers: authHeaders });
      showFeedback('success', `IOC ${ioc.ioc_id} updated to ${nextStatus}.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update IOC status.');
    }
  };

  const handleEscalateAlert = async (alertId: string) => {
    if (!canManage) return;
    try {
      await axios.post(`/api/v1/cybersecurity/alerts/${alertId}/escalate`, {}, { headers: authHeaders });
      showFeedback('success', `Alert ${alertId} escalated to Active Security Incident!`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to escalate alert.');
    }
  };

  const handleDismissAlert = async (alertId: string) => {
    if (!canManage) return;
    try {
      await axios.patch(`/api/v1/cybersecurity/alerts/${alertId}/dismiss`, {}, { headers: authHeaders });
      showFeedback('success', `Alert ${alertId} marked as False Positive.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to dismiss alert.');
    }
  };

  const handleEscalateWarRoom = async (incidentId: string) => {
    if (!canManage) return;
    try {
      const res = await axios.post(`/api/v1/cybersecurity/incidents/${incidentId}/escalate-war-room`, {}, { headers: authHeaders });
      setWarRoomIncident(res.data);
      showFeedback('success', `Incident ${incidentId} escalated to P1 Emergency War Room Bridge!`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to escalate to War Room.');
    }
  };

  const handleUpdateIncidentStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || saving) return;
    setSaving(true);
    try {
      await axios.patch(
        `/api/v1/cybersecurity/incidents/${statusTarget.id}`,
        {
          status: statusTarget.status,
          incident_commander: statusTarget.incident_commander,
          containment_summary: statusTarget.containment_summary,
        },
        { headers: authHeaders }
      );
      setActiveModal(null);
      showFeedback('success', `Incident ${statusTarget.id} updated to ${statusTarget.status}.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update incident status.');
    } finally {
      setSaving(false);
    }
  };

  const handleVerifyEvidence = async (evidenceId: string) => {
    try {
      const res = await axios.post(`/api/v1/cybersecurity/evidence/${evidenceId}/verify`, {}, { headers: authHeaders });
      showFeedback(
        res.data?.format_valid ? 'success' : 'error',
        res.data?.format_valid
          ? `Evidence ${evidenceId} SHA-256 checksum verified.`
          : `Evidence ${evidenceId} checksum format invalid.`
      );
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to verify evidence.');
    }
  };

  const handleMarkVulnPatched = async (cveId: string) => {
    if (!canManage) return;
    try {
      await axios.patch(`/api/v1/cybersecurity/vulnerabilities/${cveId}`, { status: 'Patched' }, { headers: authHeaders });
      showFeedback('success', `Vulnerability ${cveId} marked as Patched.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update vulnerability status.');
    }
  };

  const handleSubmitCertInFiling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || saving) return;
    setSaving(true);
    try {
      await axios.post('/api/v1/cybersecurity/cert-in-reports', certInForm, { headers: authHeaders });
      setActiveModal(null);
      showFeedback('success', `CERT-In filing submitted for ${certInForm.incident_id}.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to submit CERT-In filing.');
    } finally {
      setSaving(false);
    }
  };

  // Filtered datasets
  const filteredIncidents = useMemo(() => {
    const q = incSearch.trim().toLowerCase();
    return incidents.filter((i) => {
      if (incSevFilter !== 'ALL' && i.severity !== incSevFilter) return false;
      if (incStatusFilter !== 'ALL' && i.status !== incStatusFilter) return false;
      if (incSlaFilter !== 'ALL' && getCertInSlaState(i).key !== incSlaFilter) return false;
      if (!q) return true;
      return (
        String(i.incident_id).toLowerCase().includes(q) ||
        String(i.title).toLowerCase().includes(q) ||
        String(i.affected_systems).toLowerCase().includes(q) ||
        String(i.incident_commander).toLowerCase().includes(q)
      );
    });
  }, [incidents, incSearch, incSevFilter, incStatusFilter, incSlaFilter]);

  const activeP1P2Incidents = useMemo(
    () => incidents.filter((i) => i.status !== 'Closed' && (String(i.severity).startsWith('P1') || String(i.severity).startsWith('P2'))),
    [incidents]
  );

  const ntpLocked = overview?.ntp_synchronization?.status?.includes('LOCKED');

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
            <button onClick={() => setFeedback(null)} aria-label="Dismiss notification" className="text-slate-400 hover:text-slate-700">
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}

        {!canManage && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2">
            <i className="fa-solid fa-lock" />
            <span>Read-only SecOps view: Incident reporting, IOC blocking, and War Room escalations require CISO, Director, or PMO permissions.</span>
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                <i className="fa-solid fa-radiation mr-1" /> CERT-In 6-Hour SLA Active
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${ntpLocked ? 'bg-indigo-100 text-indigo-800 border-indigo-200' : 'bg-amber-100 text-amber-800 border-amber-200'}`}>
                <i className="fa-solid fa-clock mr-1" /> {ntpLocked ? 'NTP Sync Locked (NPL India)' : 'NTP Sync Checking'}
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
            <button
              onClick={() => setActiveModal('incident')}
              disabled={!canManage}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
            >
              <i className="fa-solid fa-triangle-exclamation" /> Report Incident
            </button>
            <button
              onClick={() => setActiveModal('alert')}
              disabled={!canManage}
              className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
            >
              <i className="fa-solid fa-bell" /> Ingest Alert
            </button>
            <button
              onClick={() => setActiveModal('ioc')}
              disabled={!canManage}
              className="px-3 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
            >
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
          <button
            type="button"
            onClick={() => setActiveTab('incidents')}
            className="text-left bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-rose-300 transition"
          >
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs uppercase font-bold tracking-wider">Active Incident Queue</span>
              <i className="fa-solid fa-shield-virus text-rose-600 text-base" />
            </div>
            <div className="text-2xl font-black text-slate-900">
              {loading ? '...' : overview?.incidents_summary
                ? `${overview.incidents_summary.active_now} Active (${overview.incidents_summary.p1_critical_and_p2_high} P1/P2)`
                : `${incidents.filter((i) => i.status !== 'Closed').length} Active`}
            </div>
            <div className="text-xs text-rose-600 font-semibold mt-1">P1/P2 Under Active Containment</div>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('certin-reports')}
            className="text-left bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-amber-300 transition"
          >
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs uppercase font-bold tracking-wider">CERT-In 6-Hour SLA</span>
              <i className="fa-solid fa-stopwatch text-amber-600 text-base" />
            </div>
            <div className="text-2xl font-black text-slate-900">
              {loading ? '...' : `${overview?.incidents_summary?.cert_in_pending_filings ?? 0} Pending`}
            </div>
            <div className={`text-xs font-semibold mt-1 ${(overview?.incidents_summary?.cert_in_breached ?? 0) > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
              {(overview?.incidents_summary?.cert_in_breached ?? 0) > 0
                ? `${overview.incidents_summary.cert_in_breached} SLA Breached — File Immediately`
                : 'Within 6h Statutory Reporting Window'}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('threat-intel')}
            className="text-left bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-indigo-300 transition"
          >
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs uppercase font-bold tracking-wider">Threat Intel &amp; IOCs</span>
              <i className="fa-solid fa-ban text-indigo-600 text-base" />
            </div>
            <div className="text-2xl font-black text-slate-900">
              {loading ? '...' : `${overview?.defense_telemetry?.active_threat_iocs_blocked ?? iocs.filter((x) => x.status === 'Active_Blocked').length} Blocked`}
            </div>
            <div className="text-xs text-indigo-600 font-semibold mt-1">WAF &amp; Perimeter WireGuard Drops</div>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('evidence')}
            className="text-left bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:border-emerald-300 transition"
          >
            <div className="flex items-center justify-between text-slate-500 mb-2">
              <span className="text-xs uppercase font-bold tracking-wider">Forensic Evidence</span>
              <i className="fa-solid fa-box-archive text-emerald-600 text-base" />
            </div>
            <div className="text-2xl font-black text-slate-900">
              {loading ? '...' : `${overview?.defense_telemetry?.forensic_evidence_items_preserved ?? evidence.length} Artifacts`}
            </div>
            <div className="text-xs text-emerald-600 font-semibold mt-1">SHA-256 S3 Object Lock</div>
          </button>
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
              onClick={() => {
                setActiveTab(t.id);
                setTabSearch('');
              }}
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
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <i className="fa-solid fa-shield-virus text-rose-600" /> Active Security Incidents Queue &amp; Statutory Triage
                      </h3>
                      <p className="text-xs text-slate-500">Real-time incident response queue, mandatory 6-hour CERT-In countdown, and War Room video bridge.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <input
                        type="text"
                        value={incSearch}
                        onChange={(e) => setIncSearch(e.target.value)}
                        placeholder="Search ID, title, system..."
                        aria-label="Search incidents"
                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg w-44"
                      />
                      <select
                        value={incSevFilter}
                        onChange={(e) => setIncSevFilter(e.target.value)}
                        aria-label="Filter by severity"
                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
                      >
                        <option value="ALL">All Severities</option>
                        <option value="P1-Critical">P1-Critical</option>
                        <option value="P2-High">P2-High</option>
                        <option value="P3-Medium">P3-Medium</option>
                      </select>
                      <select
                        value={incStatusFilter}
                        onChange={(e) => setIncStatusFilter(e.target.value)}
                        aria-label="Filter by status"
                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="Triage">Triage</option>
                        <option value="Investigating">Investigating</option>
                        <option value="Contained">Contained</option>
                        <option value="Eradicated">Eradicated</option>
                        <option value="Closed">Closed</option>
                      </select>
                      <select
                        value={incSlaFilter}
                        onChange={(e) => setIncSlaFilter(e.target.value)}
                        aria-label="Filter by SLA state"
                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
                      >
                        <option value="ALL">All SLA States</option>
                        <option value="BREACHED">SLA Breached</option>
                        <option value="APPROACHING">Approaching (&lt;60m)</option>
                        <option value="WITHIN">Within SLA</option>
                        <option value="SUBMITTED">Filing Completed</option>
                      </select>
                      {(incSearch || incSevFilter !== 'ALL' || incStatusFilter !== 'ALL' || incSlaFilter !== 'ALL') && (
                        <button
                          onClick={() => {
                            setIncSearch('');
                            setIncSevFilter('ALL');
                            setIncStatusFilter('ALL');
                            setIncSlaFilter('ALL');
                          }}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg font-semibold text-slate-600"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                        <tr>
                          <th className="p-3">Incident ID &amp; Severity</th>
                          <th className="p-3">Title &amp; Category</th>
                          <th className="p-3">Affected Systems &amp; Ingress</th>
                          <th className="p-3">Status &amp; Commander</th>
                          <th className="p-3">CERT-In 6H SLA</th>
                          <th className="p-3">War Room &amp; Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredIncidents.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="p-6 text-center text-slate-400 text-xs">
                              No security incidents match the current filters.
                            </td>
                          </tr>
                        ) : (
                          filteredIncidents.map((i) => {
                            const sevBadge = i.severity?.startsWith('P1')
                              ? 'bg-red-100 text-red-800 font-bold border border-red-200'
                              : i.severity?.startsWith('P2')
                                ? 'bg-orange-100 text-orange-800 font-bold border border-orange-200'
                                : 'bg-blue-50 text-blue-700 font-medium';
                            const sla = getCertInSlaState(i);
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
                                      <span className={`px-2 py-0.5 rounded font-mono text-[11px] font-bold ${sla.badgeClass}`}>
                                        {sla.label}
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
                                      onClick={() => openIncidentWarRoom(i)}
                                      className="px-2 py-1 text-xs bg-rose-600 hover:bg-rose-700 text-white rounded font-semibold inline-flex items-center gap-1"
                                    >
                                      <i className="fa-solid fa-headset" /> War Room
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => downloadWithAuth(`/api/v1/cybersecurity/cert-in-report/${i.incident_id}`, undefined, true).catch(() => {})}
                                      className="px-2 py-1 text-xs bg-slate-800 hover:bg-slate-900 text-white rounded inline-flex items-center gap-1 font-medium"
                                    >
                                      <i className="fa-solid fa-file-lines" /> Form
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => downloadWithAuth(`/api/v1/cybersecurity/incidents/${i.incident_id}/docx`, `CERTIn_${i.incident_id}.docx`).catch(() => {})}
                                      className="px-2 py-1 text-xs bg-red-700 hover:bg-red-800 text-white rounded inline-flex items-center gap-1 font-medium"
                                    >
                                      <i className="fa-solid fa-file-word" /> DOCX
                                    </button>
                                    <button
                                      type="button"
                                      disabled={!canManage}
                                      onClick={() => {
                                        setStatusTarget({
                                          id: i.incident_id,
                                          status: i.status,
                                          incident_commander: i.incident_commander,
                                          containment_summary: i.containment_summary || '',
                                        });
                                        setActiveModal('status');
                                      }}
                                      className="px-2 py-1 text-xs bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 rounded font-medium"
                                    >
                                      Status
                                    </button>
                                  </div>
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

              {activeTab === 'alerts' && (
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-slate-900 text-sm">SIEM Alerts &amp; Threat Signals</h3>
                    <input
                      type="text"
                      value={tabSearch}
                      onChange={(e) => setTabSearch(e.target.value)}
                      placeholder="Search alerts..."
                      className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs w-48"
                    />
                  </div>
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
                        {alerts
                          .filter((a) => !tabSearch || `${a.alert_id} ${a.rule_name} ${a.source}`.toLowerCase().includes(tabSearch.toLowerCase()))
                          .map((alt) => (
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
                                {!String(alt.validation_status).includes('Escalated') && !String(alt.validation_status).includes('Dismissed') ? (
                                  <div className="flex gap-1.5">
                                    <button
                                      onClick={() => handleEscalateAlert(alt.alert_id)}
                                      disabled={!canManage}
                                      className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white rounded text-xs font-semibold flex items-center gap-1 shadow-sm"
                                    >
                                      <i className="fa-solid fa-bolt" /> Escalate
                                    </button>
                                    <button
                                      onClick={() => handleDismissAlert(alt.alert_id)}
                                      disabled={!canManage}
                                      className="px-2 py-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 rounded text-xs font-semibold"
                                    >
                                      Dismiss
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-xs text-emerald-600 font-semibold">{String(alt.validation_status).includes('Escalated') ? 'Escalated' : 'Dismissed'}</span>
                                )}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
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
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={tabSearch}
                        onChange={(e) => setTabSearch(e.target.value)}
                        placeholder="Search evidence..."
                        className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setActiveModal('evidence')}
                        className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shadow-sm whitespace-nowrap"
                      >
                        <i className="fa-solid fa-plus mr-1" /> Add Forensic Evidence
                      </button>
                    </div>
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
                          <th className="p-3 text-right">Integrity</th>
                        </tr>
                      </thead>
                      <tbody>
                        {evidence
                          .filter((ev) => !tabSearch || `${ev.evidence_id} ${ev.item_name} ${ev.collected_by}`.toLowerCase().includes(tabSearch.toLowerCase()))
                          .map((ev) => (
                            <tr key={ev.evidence_id} className="border-b border-slate-100 hover:bg-slate-50">
                              <td className="p-3 font-mono font-bold text-emerald-700 whitespace-nowrap">{ev.evidence_id}</td>
                              <td className="p-3">
                                <div className="font-semibold text-slate-800">{ev.item_name}</div>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">{ev.source_type}</span>
                              </td>
                              <td className="p-3">
                                <span className="font-mono text-[11px] text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 inline-block max-w-[220px] truncate">
                                  {ev.sha256_checksum}
                                </span>
                              </td>
                              <td className="p-3">
                                <div className="font-mono text-blue-700">{ev.storage_uri}</div>
                                <div className="text-[11px] text-slate-500">{ev.custody_notes || 'Locked'} &bull; Preserved by {ev.collected_by}</div>
                              </td>
                              <td className="p-3 text-slate-500 whitespace-nowrap">{formatDate(ev.collected_at)}</td>
                              <td className="p-3 text-right">
                                <button
                                  onClick={() => handleVerifyEvidence(ev.evidence_id)}
                                  className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold border border-emerald-200"
                                >
                                  Verify SHA-256
                                </button>
                              </td>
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
                    <div className="flex gap-2 text-xs">
                      <input
                        type="text"
                        value={tabSearch}
                        onChange={(e) => setTabSearch(e.target.value)}
                        placeholder="Search IOC..."
                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg w-40"
                      />
                      <select
                        value={iocTypeFilter}
                        onChange={(e) => setIocTypeFilter(e.target.value)}
                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
                      >
                        <option value="ALL">All Types</option>
                        <option value="IPv4">IPv4</option>
                        <option value="Domain">Domain</option>
                        <option value="URL">URL</option>
                        <option value="SHA256">SHA256</option>
                      </select>
                    </div>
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
                          <th className="p-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {iocs
                          .filter((ioc) => (iocTypeFilter === 'ALL' || ioc.ioc_type === iocTypeFilter) && (!tabSearch || `${ioc.ioc_id} ${ioc.ioc_value} ${ioc.threat_actor_group}`.toLowerCase().includes(tabSearch.toLowerCase())))
                          .map((ioc) => (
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
                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${ioc.status === 'Active_Blocked' ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                                  {ioc.status}
                                </span>
                              </td>
                              <td className="p-3 text-right">
                                <button
                                  onClick={() => handleToggleIocStatus(ioc)}
                                  disabled={!canManage}
                                  className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-slate-700 font-semibold"
                                >
                                  {ioc.status === 'Active_Blocked' ? 'Unblock' : 'Re-Block'}
                                </button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'playbooks' && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <i className="fa-solid fa-book-medical text-indigo-600" /> NIST SP 800-61 Playbook Library
                      </h3>
                      <p className="text-xs text-slate-500">Standardized incident response runbooks, trigger conditions, and immediate containment steps.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveModal('create-playbook')}
                      className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition shadow-sm whitespace-nowrap"
                    >
                      <i className="fa-solid fa-plus mr-1" /> Add / Create Playbook
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Code</th>
                        <th className="p-3">Title &amp; Category</th>
                        <th className="p-3">Triggers</th>
                        <th className="p-3">Immediate Containment</th>
                        <th className="p-3">Mandate &amp; Owner</th>
                        <th className="p-3 text-right">Runbook</th>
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
                          <td className="p-3 text-right">
                            <button
                              onClick={() => {
                                setSelectedPlaybook(p);
                                setActiveModal('playbook');
                              }}
                              className="px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold"
                            >
                              View Steps
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </div>
              )}

              {activeTab === 'vulns' && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <i className="fa-solid fa-shield-virus text-amber-600" /> Vulnerability &amp; CVSS Patch Management
                      </h3>
                      <p className="text-xs text-slate-500">Track CVEs, CVSS scores, affected assets, and remediation patch status.</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveModal('vuln')}
                      className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold transition shadow-sm whitespace-nowrap"
                    >
                      <i className="fa-solid fa-plus mr-1" /> Add Vulnerability / Patch Record
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">CVE ID</th>
                        <th className="p-3">Package / Asset</th>
                        <th className="p-3">CVSS Score</th>
                        <th className="p-3">Remediation</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {vulns.map((v) => (
                        <tr key={v.cve_id} className="border-b border-slate-100 hover:bg-slate-50">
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
                            <span className={`px-2 py-0.5 rounded font-bold ${v.status === 'Patched' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{v.status}</span>
                          </td>
                          <td className="p-3 text-right">
                            {v.status !== 'Patched' && (
                              <button
                                onClick={() => handleMarkVulnPatched(v.cve_id)}
                                disabled={!canManage}
                                className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-semibold"
                              >
                                Mark Patched
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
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
                    <button
                      type="button"
                      onClick={() => setActiveModal('drill')}
                      className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-bold transition shadow-sm whitespace-nowrap"
                    >
                      <i className="fa-solid fa-plus mr-1" /> Create Cyber Drill
                    </button>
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
                        {drills.map((d) => (
                          <tr key={d.drill_code} className="border-b border-slate-100 hover:bg-slate-50">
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
                    <button
                      onClick={() => setActiveModal('lodge-certin')}
                      disabled={!canManage}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-40 text-white rounded-lg text-xs font-semibold"
                    >
                      + Lodge CERT-In Filing
                    </button>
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
                        {reports.map((r) => (
                          <tr key={r.report_reference} className="border-b border-slate-100 hover:bg-slate-50">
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
                              <button
                                type="button"
                                onClick={() => downloadWithAuth(`/api/v1/cybersecurity/incidents/${r.incident_id}/docx`, `CERTIn_${r.incident_id}.docx`).catch(() => {})}
                                className="px-2.5 py-1 bg-red-700 hover:bg-red-800 text-white rounded text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                <i className="fa-solid fa-file-word" /> DOCX
                              </button>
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

      {/* Modal: P1 Emergency War Room Bridge Directory */}
      {activeModal === 'war-room' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-rose-700 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm flex items-center gap-2"><i className="fa-solid fa-headset" /> P1 Emergency War Room Bridge</h3>
              <button onClick={() => setActiveModal(null)} aria-label="Close bridge modal"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs text-slate-700 max-h-[70vh] overflow-y-auto">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl font-semibold text-rose-900">
                CERT-In 6-Hour Statutory Reporting SLA Bridge • NTP: {overview?.ntp_synchronization?.primary_source || 'time.nplindia.org'}
              </div>
              <div className="font-bold text-slate-800">Active P1/P2 Incidents ({activeP1P2Incidents.length})</div>
              {activeP1P2Incidents.slice(0, 6).map((inc) => (
                <div key={inc.incident_id} className="p-3 border rounded-xl flex items-center justify-between gap-2 bg-slate-50">
                  <div>
                    <div className="font-mono font-bold text-rose-700">{inc.incident_id} ({inc.severity})</div>
                    <div className="font-medium text-slate-800">{inc.title}</div>
                  </div>
                  <button
                    onClick={() => openIncidentWarRoom(inc)}
                    className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold shrink-0"
                  >
                    Open War Room
                  </button>
                </div>
              ))}
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end">
              <button onClick={() => setActiveModal(null)} className="px-4 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Incident-Specific War Room */}
      {activeModal === 'incident-war-room' && warRoomIncident && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-2xl w-full overflow-hidden">
            <div className="bg-rose-700 text-white px-6 py-4 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <i className="fa-solid fa-headset" /> War Room — {warRoomIncident.incident_id} ({warRoomIncident.severity})
                </h3>
                <p className="text-[11px] text-rose-100">{warRoomIncident.title}</p>
              </div>
              <button onClick={() => setActiveModal(null)} aria-label="Close incident war room"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-xl border">
                <div><span className="text-slate-400 block">Status</span><strong className="text-slate-900">{warRoomIncident.status}</strong></div>
                <div><span className="text-slate-400 block">Commander</span><strong className="text-slate-900">{warRoomIncident.incident_commander}</strong></div>
                <div><span className="text-slate-400 block">Systems</span><strong className="text-slate-900">{warRoomIncident.affected_systems}</strong></div>
                <div><span className="text-slate-400 block">CERT-In SLA</span><strong className="text-rose-700">{getCertInSlaState(warRoomIncident).label}</strong></div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {warRoomIncident.war_room_url ? (
                  <a
                    href={warRoomIncident.war_room_url}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold inline-flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-video" /> Join Live Bridge
                  </a>
                ) : (
                  <button
                    onClick={() => handleEscalateWarRoom(warRoomIncident.incident_id)}
                    disabled={!canManage}
                    className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white rounded-lg font-bold"
                  >
                    Provision P1 War Room Bridge
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => downloadWithAuth(`/api/v1/cybersecurity/cert-in-report/${warRoomIncident.incident_id}`, undefined, true).catch(() => {})}
                  className="px-3 py-1.5 bg-slate-800 text-white rounded-lg font-semibold"
                >
                  View CERT-In Form
                </button>
                <button
                  type="button"
                  onClick={() => downloadWithAuth(`/api/v1/cybersecurity/incidents/${warRoomIncident.incident_id}/docx`, `CERTIn_${warRoomIncident.incident_id}.docx`).catch(() => {})}
                  className="px-3 py-1.5 bg-red-700 text-white rounded-lg font-semibold"
                >
                  Download DOCX
                </button>
              </div>
              <div>
                <div className="font-bold text-slate-800 mb-2">War Room Timeline &amp; Response Notes</div>
                <div className="space-y-2 max-h-40 overflow-y-auto border rounded-xl p-3 bg-slate-50">
                  {warRoomNotes.length === 0 ? (
                    <p className="text-slate-400">No response notes logged yet.</p>
                  ) : (
                    warRoomNotes.map((n) => (
                      <div key={n.id} className="border-b border-slate-200 pb-1.5 last:border-b-0">
                        <div className="font-semibold text-slate-800">{n.author_name} ({n.author_role})</div>
                        <div className="text-slate-600">{n.note_text}</div>
                      </div>
                    ))
                  )}
                </div>
                {canManage && (
                  <form onSubmit={handleAddWarRoomNote} className="mt-2 flex gap-2">
                    <input
                      value={newWarRoomNote}
                      onChange={(e) => setNewWarRoomNote(e.target.value)}
                      placeholder="Log containment action or triage update..."
                      className="flex-1 px-3 py-1.5 border rounded-lg"
                    />
                    <button type="submit" disabled={saving} className="px-3 py-1.5 bg-slate-900 text-white rounded-lg font-bold">
                      Post Note
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Report Incident */}
      {activeModal === 'incident' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleReportIncident} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Report Security Incident</h3>
              <button type="button" onClick={() => setActiveModal(null)} aria-label="Close report incident modal"><i className="fa-solid fa-xmark" /></button>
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
                    <option value="P1-Critical">P1-Critical</option>
                    <option value="P2-High">P2-High</option>
                    <option value="P3-Medium">P3-Medium</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Category</label>
                  <input value={incForm.category} onChange={(e) => setIncForm({ ...incForm, category: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Affected Systems *</label>
                  <input required value={incForm.affected_systems} onChange={(e) => setIncForm({ ...incForm, affected_systems: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Incident Commander</label>
                  <input value={incForm.incident_commander} onChange={(e) => setIncForm({ ...incForm, incident_commander: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Containment Summary / Details</label>
                <textarea rows={2} value={incForm.containment_summary} onChange={(e) => setIncForm({ ...incForm, containment_summary: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold">{saving ? 'Logging...' : 'Log Incident'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Ingest Alert */}
      {activeModal === 'alert' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleIngestAlert} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Ingest SIEM Threat Alert</h3>
              <button type="button" onClick={() => setActiveModal(null)} aria-label="Close alert modal"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Rule Name *</label>
                <input required value={alertForm.rule_name} onChange={(e) => setAlertForm({ ...alertForm, rule_name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">SIEM Source</label>
                  <input value={alertForm.source} onChange={(e) => setAlertForm({ ...alertForm, source: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Severity</label>
                  <select value={alertForm.initial_severity} onChange={(e) => setAlertForm({ ...alertForm, initial_severity: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Signal Summary *</label>
                <textarea required rows={2} value={alertForm.signal_summary} onChange={(e) => setAlertForm({ ...alertForm, signal_summary: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold">{saving ? 'Ingesting...' : 'Ingest Alert'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Block IOC */}
      {activeModal === 'ioc' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleBlockIOC} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Block Threat Indicator (IOC)</h3>
              <button type="button" onClick={() => setActiveModal(null)} aria-label="Close IOC modal"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">IOC Type</label>
                <select value={iocForm.ioc_type} onChange={(e) => setIocForm({ ...iocForm, ioc_type: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  <option value="IPv4">IPv4</option>
                  <option value="Domain">Domain</option>
                  <option value="URL">URL</option>
                  <option value="SHA256">SHA256</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Indicator Value *</label>
                <input required value={iocForm.ioc_value} onChange={(e) => setIocForm({ ...iocForm, ioc_value: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="185.220.101.4" />
              </div>
              <div>
                <label className="block font-bold mb-1">Threat Actor Group</label>
                <input value={iocForm.threat_actor_group} onChange={(e) => setIocForm({ ...iocForm, threat_actor_group: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <label className="flex items-center gap-2 text-rose-700 font-semibold cursor-pointer">
                <input type="checkbox" checked={iocForm.confirmed} onChange={(e) => setIocForm({ ...iocForm, confirmed: e.target.checked })} />
                <span>Confirm perimeter WAF &amp; WireGuard block enforcement</span>
              </label>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-emerald-700 text-white rounded-lg text-xs font-bold">{saving ? 'Blocking...' : 'Block IOC'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Update Incident Status & Commander */}
      {activeModal === 'status' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleUpdateIncidentStatus} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Update Incident: {statusTarget.id}</h3>
              <button type="button" onClick={() => setActiveModal(null)} aria-label="Close status modal"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Incident Status</label>
                <select value={statusTarget.status} onChange={(e) => setStatusTarget({ ...statusTarget, status: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  <option value="Triage">Triage</option>
                  <option value="Investigating">Investigating</option>
                  <option value="Contained">Contained</option>
                  <option value="Eradicated">Eradicated</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Incident Commander</label>
                <input value={statusTarget.incident_commander} onChange={(e) => setStatusTarget({ ...statusTarget, incident_commander: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Containment Summary</label>
                <textarea rows={2} value={statusTarget.containment_summary} onChange={(e) => setStatusTarget({ ...statusTarget, containment_summary: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-bold">Update</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: View Playbook Steps */}
      {activeModal === 'playbook' && selectedPlaybook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">{selectedPlaybook.playbook_code}: {selectedPlaybook.title}</h3>
              <button onClick={() => setActiveModal(null)} aria-label="Close playbook modal"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs max-h-[70vh] overflow-y-auto">
              <div><strong>Triggers:</strong> <p className="text-slate-600 mt-0.5">{selectedPlaybook.triggers}</p></div>
              <div><strong>Immediate Containment:</strong> <p className="text-slate-600 mt-0.5">{selectedPlaybook.immediate_containment}</p></div>
              <div><strong>Investigation Steps:</strong> <p className="text-slate-600 mt-0.5">{selectedPlaybook.investigation_steps}</p></div>
              <div><strong>Eradication &amp; Recovery:</strong> <p className="text-slate-600 mt-0.5">{selectedPlaybook.eradication_and_recovery}</p></div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Lodge CERT-In Filing */}
      {activeModal === 'lodge-certin' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleSubmitCertInFiling} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Lodge CERT-In Statutory Filing</h3>
              <button type="button" onClick={() => setActiveModal(null)} aria-label="Close CERT-In modal"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Incident ID *</label>
                  <input required value={certInForm.incident_id} onChange={(e) => setCertInForm({ ...certInForm, incident_id: e.target.value })} placeholder="ADT-SEC-2026-127" className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold mb-1">CERT-In ACK Number</label>
                  <input value={certInForm.cert_in_ack_number} onChange={(e) => setCertInForm({ ...certInForm, cert_in_ack_number: e.target.value })} placeholder="CERTIN/ACK/2026/..." className="w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Narrative Description *</label>
                <textarea required rows={2} value={certInForm.narrative_description} onChange={(e) => setCertInForm({ ...certInForm, narrative_description: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Containment Actions Taken *</label>
                <textarea required rows={2} value={certInForm.containment_actions_taken} onChange={(e) => setCertInForm({ ...certInForm, containment_actions_taken: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold">{saving ? 'Submitting...' : 'Submit Filing'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: View CERT-In Filing */}
      {activeModal === 'certin-form' && selectedCertInReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-sm">CERT-In Statutory Filing: {selectedCertInReport.report_reference}</h3>
                <p className="text-[11px] text-slate-300">ACK: {selectedCertInReport.cert_in_ack_number || 'Pending'}</p>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} aria-label="Close filing detail"><i className="fa-solid fa-xmark" /></button>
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
              <button
                type="button"
                onClick={() => downloadWithAuth(`/api/v1/cybersecurity/incidents/${selectedCertInReport.incident_id}/docx`, `CERTIn_${selectedCertInReport.incident_id}.docx`).catch(() => {})}
                className="px-4 py-1.5 bg-red-700 hover:bg-red-800 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5"
              >
                <i className="fa-solid fa-file-word" /> Download DOCX
              </button>
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}
      {/* Modal: Add Forensic Evidence */}
      {activeModal === 'evidence' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await axios.post('/api/v1/cybersecurity/evidence', evForm, { headers: authHeaders });
                setActiveModal(null);
                await loadData();
              } catch (err: any) {
                console.error(err);
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                  <i className="fa-solid fa-box-archive text-emerald-400" /> Add Forensic Evidence
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">Register tamper-evident forensic artifacts with SHA-256 integrity hash and chain of custody.</p>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-slate-300 hover:text-white p-1">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Evidence Title *</label>
                <input required value={evForm.title} onChange={(e) => setEvForm({ ...evForm, title: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="e.g. CloudTrail IAM Privilege Escalation Logs" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Related Incident ID</label>
                <input value={evForm.incident_id} onChange={(e) => setEvForm({ ...evForm, incident_id: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="e.g. INC-2026-001" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Evidence Type *</label>
                <select value={evForm.evidence_type} onChange={(e) => setEvForm({ ...evForm, evidence_type: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Log Export">Log Export</option>
                  <option value="Memory Dump">Memory Dump</option>
                  <option value="Disk Image">Disk Image</option>
                  <option value="PCAP Network Capture">PCAP Network Capture</option>
                  <option value="Malware Sample">Malware Sample</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">SHA-256 Hash *</label>
                <input required value={evForm.sha256_hash} onChange={(e) => setEvForm({ ...evForm, sha256_hash: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" placeholder="64-character SHA-256 digest" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Collected By *</label>
                <input required value={evForm.collected_by} onChange={(e) => setEvForm({ ...evForm, collected_by: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Storage Location *</label>
                <input required value={evForm.storage_location} onChange={(e) => setEvForm({ ...evForm, storage_location: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Chain-of-Custody Details</label>
                <textarea rows={2} value={evForm.chain_of_custody} onChange={(e) => setEvForm({ ...evForm, chain_of_custody: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold disabled:opacity-50">{saving ? 'Saving...' : 'Save Evidence'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add Vulnerability / Patch Record */}
      {activeModal === 'vuln' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await axios.post('/api/v1/cybersecurity/vulnerabilities', vulnForm, { headers: authHeaders });
                setActiveModal(null);
                await loadData();
              } catch (err: any) {
                console.error(err);
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                  <i className="fa-solid fa-shield-virus text-amber-400" /> Add Vulnerability / Patch Record
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">Log CVE details, CVSS score, affected assets, and remediation patch plan.</p>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-slate-300 hover:text-white p-1">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Vulnerability ID / CVE *</label>
                <input required value={vulnForm.cve_id} onChange={(e) => setVulnForm({ ...vulnForm, cve_id: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" placeholder="e.g. CVE-2026-12345" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">CVSS Score *</label>
                <input type="number" step="0.1" min={0} max={10} required value={vulnForm.cvss_score} onChange={(e) => setVulnForm({ ...vulnForm, cvss_score: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Affected Asset / Package *</label>
                <input required value={vulnForm.affected_package_or_asset} onChange={(e) => setVulnForm({ ...vulnForm, affected_package_or_asset: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="e.g. openssl 3.0.11 / prod-api-gateway" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Severity</label>
                <select value={vulnForm.severity} onChange={(e) => setVulnForm({ ...vulnForm, severity: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Verification Status</label>
                <select value={vulnForm.status} onChange={(e) => setVulnForm({ ...vulnForm, status: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Open">Open</option>
                  <option value="Patched">Patched</option>
                  <option value="Mitigated">Mitigated</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Remediation Steps *</label>
                <textarea rows={2} required value={vulnForm.remediation_action} onChange={(e) => setVulnForm({ ...vulnForm, remediation_action: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Upgrade to patched version and restart ingress..." />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold disabled:opacity-50">{saving ? 'Saving...' : 'Save Vulnerability'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Create Cyber Drill */}
      {activeModal === 'drill' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await axios.post('/api/v1/cybersecurity/drills', drillForm, { headers: authHeaders });
                setActiveModal(null);
                await loadData();
              } catch (err: any) {
                console.error(err);
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                  <i className="fa-solid fa-person-running text-teal-400" /> Create Cyber Drill
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">Schedule or record a tabletop cyber crisis drill and lessons learned.</p>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-slate-300 hover:text-white p-1">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Drill Title *</label>
                <input required value={drillForm.drill_name} onChange={(e) => setDrillForm({ ...drillForm, drill_name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="e.g. Q4 Ransomware Containment & CERT-In 6h Drill" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Scenario Category *</label>
                <select value={drillForm.scenario_type} onChange={(e) => setDrillForm({ ...drillForm, scenario_type: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Ransomware Isolation">Ransomware Isolation</option>
                  <option value="Cloud Credential Leak">Cloud Credential Leak</option>
                  <option value="DDoS Mitigation">DDoS Mitigation</option>
                  <option value="CERT-In 6h Reporting">CERT-In 6h Reporting</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Result</label>
                <select value={drillForm.outcome_status} onChange={(e) => setDrillForm({ ...drillForm, outcome_status: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Passed">Passed</option>
                  <option value="Passed with Observations">Passed with Observations</option>
                  <option value="Needs Remediation">Needs Remediation</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Participants</label>
                <input value={drillForm.participants} onChange={(e) => setDrillForm({ ...drillForm, participants: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="SecOps, SRE, Legal, Director" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Exercise Coordinator</label>
                <input value={drillForm.coordinator} onChange={(e) => setDrillForm({ ...drillForm, coordinator: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Lessons Learned</label>
                <textarea rows={2} value={drillForm.lessons_learned} onChange={(e) => setDrillForm({ ...drillForm, lessons_learned: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-lg text-xs font-bold disabled:opacity-50">{saving ? 'Saving...' : 'Save Drill'}</button>
            </div>
          </form>
        </div>
      )}
      {/* Modal: Add / Create Playbook */}
      {activeModal === 'create-playbook' && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              try {
                await axios.post('/api/v1/cybersecurity/playbooks', pbForm, { headers: authHeaders });
                setActiveModal(null);
                await loadData();
              } catch (err: any) {
                console.error(err);
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                  <i className="fa-solid fa-book-medical text-indigo-400" /> Add / Create NIST Playbook
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">Define incident response trigger conditions, containment steps, and escalation mandates.</p>
              </div>
              <button type="button" onClick={() => setActiveModal(null)} className="text-slate-300 hover:text-white p-1">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Playbook ID / Code *</label>
                <input required value={pbForm.playbook_code} onChange={(e) => setPbForm({ ...pbForm, playbook_code: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" placeholder="e.g. PB-NIST-001" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">NIST Category *</label>
                <select value={pbForm.threat_category} onChange={(e) => setPbForm({ ...pbForm, threat_category: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="NIST SP 800-61 Containment">NIST SP 800-61 Containment</option>
                  <option value="Ransomware & Malware">Ransomware &amp; Malware</option>
                  <option value="Cloud & IAM Compromise">Cloud &amp; IAM Compromise</option>
                  <option value="Data Exfiltration & DPDP">Data Exfiltration &amp; DPDP</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Playbook Name / Title *</label>
                <input required value={pbForm.title} onChange={(e) => setPbForm({ ...pbForm, title: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="e.g. Ransomware Endpoint Isolation & CERT-In 6h Escalation" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Trigger Conditions *</label>
                <textarea rows={2} required value={pbForm.triggers} onChange={(e) => setPbForm({ ...pbForm, triggers: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="EDR ransomware detection or anomalous mass file encryption..." />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Immediate Containment Steps *</label>
                <textarea rows={2} required value={pbForm.immediate_containment} onChange={(e) => setPbForm({ ...pbForm, immediate_containment: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Isolate host via EDR, revoke IAM sessions, snapshot memory..." />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Investigation Steps *</label>
                <textarea rows={2} required value={pbForm.investigation_steps} onChange={(e) => setPbForm({ ...pbForm, investigation_steps: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Eradication &amp; Recovery *</label>
                <textarea rows={2} required value={pbForm.eradication_and_recovery} onChange={(e) => setPbForm({ ...pbForm, eradication_and_recovery: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Regulatory Mandate</label>
                <input value={pbForm.regulatory_mandate} onChange={(e) => setPbForm({ ...pbForm, regulatory_mandate: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Responsible Team / Owner</label>
                <input value={pbForm.owner} onChange={(e) => setPbForm({ ...pbForm, owner: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Last Reviewed Date *</label>
                <input type="date" required value={pbForm.last_reviewed_date} onChange={(e) => setPbForm({ ...pbForm, last_reviewed_date: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold disabled:opacity-50">{saving ? 'Saving...' : 'Save Playbook'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default SecOpsView;
