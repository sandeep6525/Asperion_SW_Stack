import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

type OpsTab = 'ledger' | 'bcp-dr' | 'dpdp' | 'telemetry';

export const OperationsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<OpsTab>('ledger');
  const [overview, setOverview] = useState<any>(null);
  const [ledger, setLedger] = useState<any[]>([]);
  const [aggFilter, setAggFilter] = useState<string>('');
  const [snapshots, setSnapshots] = useState<any[]>([]);
  const [consents, setConsents] = useState<any[]>([]);
  const [telemetry, setTelemetry] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [payloadModal, setPayloadModal] = useState<any>(null);
  const [snapshotModalOpen, setSnapshotModalOpen] = useState(false);
  const [consentModalOpen, setConsentModalOpen] = useState(false);

  const [snapForm, setSnapForm] = useState({
    backup_type: 'Automated Hot WAL',
    notes: 'Manual pre-release hot WAL snapshot initiated via Enterprise Operations Cockpit.',
  });

  const [consentForm, setConsentForm] = useState({
    data_principal_name: '',
    data_principal_type: 'Employee',
    principal_identifier: '',
    purpose_category: 'HR_PAYROLL_STATUTORY',
    notice_reference: 'ADT/DPDP/NOTICE/2026/V1',
    consent_status: 'Granted',
    audit_notes: 'Affirmative consent logged via Enterprise Operations Cockpit.',
  });

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rOv, rLed, rSnap, rCon, rTel] = await Promise.all([
        axios.get('/api/v1/operations/overview').catch(() => ({ data: null })),
        axios.get('/api/v1/operations/ledger', { params: { limit: 50, aggregate_type: aggFilter || undefined } }).catch(() => ({ data: [] })),
        axios.get('/api/v1/operations/bcp-dr/snapshots?limit=24').catch(() => ({ data: [] })),
        axios.get('/api/v1/operations/dpdp/consents?limit=50').catch(() => ({ data: [] })),
        axios.get('/api/v1/operations/telemetry/live').catch(() => ({ data: null })),
      ]);
      setOverview(rOv.data || null);
      setLedger(Array.isArray(rLed.data) ? rLed.data : []);
      setSnapshots(Array.isArray(rSnap.data) ? rSnap.data : []);
      setConsents(Array.isArray(rCon.data) ? rCon.data : []);
      setTelemetry(rTel.data || null);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load Enterprise Operations data.');
    } finally {
      setLoading(false);
    }
  }, [aggFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleVerifyLedger = async () => {
    setActionBusy(true);
    try {
      const res = await axios.post('/api/v1/operations/ledger/verify');
      showFeedback(
        res.data?.is_valid ? 'success' : 'error',
        res.data?.is_valid
          ? `Cryptographic Hash Chain Verified! ${res.data.verified_events ?? ''} blocks intact.`
          : `Integrity Alert: ${res.data?.message || 'Chain mismatch detected'}`
      );
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Ledger verification failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    try {
      await axios.post('/api/v1/operations/bcp-dr/snapshots/create', snapForm);
      setSnapshotModalOpen(false);
      showFeedback('success', 'AES-256 Encrypted Hot BCP Snapshot created successfully!');
      setActiveTab('bcp-dr');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Snapshot creation failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleTestRestore = async (snapshotId: number) => {
    setActionBusy(true);
    try {
      const res = await axios.post(`/api/v1/operations/bcp-dr/snapshots/${snapshotId}/test-restore`);
      showFeedback('success', res.data?.message || `DR Failover Drill verified for Snapshot #${snapshotId}!`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'DR Failover Drill failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRecordConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBusy(true);
    try {
      await axios.post('/api/v1/operations/dpdp/consents', consentForm);
      setConsentModalOpen(false);
      setConsentForm({
        data_principal_name: '',
        data_principal_type: 'Employee',
        principal_identifier: '',
        purpose_category: 'HR_PAYROLL_STATUTORY',
        notice_reference: 'ADT/DPDP/NOTICE/2026/V1',
        consent_status: 'Granted',
        audit_notes: 'Affirmative consent logged via Enterprise Operations Cockpit.',
      });
      showFeedback('success', 'DPDP Act 2023 Consent artifact recorded in immutable register.');
      setActiveTab('dpdp');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to record DPDP consent.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleVacuum = async () => {
    setActionBusy(true);
    try {
      const res = await axios.post('/api/v1/operations/telemetry/vacuum');
      showFeedback('success', res.data?.message || 'WAL Checkpoint & SQLite Vacuum completed!');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Database vacuum failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const ls = overview?.ledger_summary;
  const bcp = overview?.bcp_dr_summary;
  const dpdp = overview?.dpdp_summary;
  const tel = overview?.telemetry_summary;

  const formatBytes = (bytes?: number) => {
    if (!bytes) return '--';
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  const formatPayloadJson = (raw: any) => {
    if (!raw) return '{}';
    if (typeof raw === 'string') {
      try {
        return JSON.stringify(JSON.parse(raw), null, 2);
      } catch {
        return raw;
      }
    }
    return JSON.stringify(raw, null, 2);
  };

  return (
    <div className="w-full">
      <section id="view-operations" className="module-view space-y-6">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${
              feedback.type === 'success'
                ? 'bg-emerald-950/90 text-emerald-300 border-emerald-700'
                : 'bg-rose-950/90 text-rose-300 border-rose-700'
            }`}
          >
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white">
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}

        {/* Top Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-6 rounded-2xl border border-slate-700/80 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs uppercase tracking-wider mb-1">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              Core Engine &bull; Module 22 &bull; ISO 27001 A.12.4 &bull; SOC 2 CC7.2 &bull; DPDP Act 2023
            </div>
            <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
              <i className="fa-solid fa-cube text-cyan-400" /> Enterprise Operations, BCP/DR &amp; Cryptographic Event Ledger
            </h2>
            <p className="text-sm text-slate-300 mt-1 max-w-3xl">
              Tamper-evident SHA-256 event sourcing ledger, automated hot-standby BCP/DR restore drill simulators, statutory India DPDP Act 2023 consent records, and SRE database optimization watchdog.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleVerifyLedger}
              disabled={actionBusy}
              className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center gap-2 disabled:opacity-50"
            >
              <i className="fa-solid fa-shield-halved" /> Verify Cryptographic Chain
            </button>
            <button
              onClick={() => setSnapshotModalOpen(true)}
              className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition shadow-lg flex items-center gap-2"
            >
              <i className="fa-solid fa-cloud-arrow-up" /> Create Hot Snapshot
            </button>
            <button
              onClick={handleVacuum}
              disabled={actionBusy}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 disabled:opacity-50"
            >
              <i className="fa-solid fa-broom" /> Checkpoint &amp; Vacuum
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

        {/* 6 Dark KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Cryptographic Ledger</div>
            <div className="text-2xl font-black text-white mt-1">{loading ? '...' : ls?.total_events ?? ledger.length}</div>
            <div className={`text-[11px] font-mono mt-0.5 flex items-center gap-1 ${ls?.is_tamper_evident === false ? 'text-rose-400' : 'text-emerald-400'}`}>
              <i className={`fa-solid ${ls?.is_tamper_evident === false ? 'fa-triangle-exclamation' : 'fa-circle-check'}`} />
              {ls?.is_tamper_evident === false ? 'Tamper Detected!' : 'SHA-256 Chained'}
            </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Recovery Point (RPO)</div>
            <div className="text-2xl font-black text-cyan-400 mt-1">&lt; {bcp?.target_rpo_minutes ?? 15}m</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Continuous WAL Sync</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Recovery Time (RTO)</div>
            <div className="text-2xl font-black text-emerald-400 mt-1">&lt; {bcp?.target_rto_minutes ?? 5}m</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Automated Sandbox Mount</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total BCP Snapshots</div>
            <div className="text-2xl font-black text-indigo-400 mt-1">{loading ? '...' : bcp?.total_snapshots ?? snapshots.length}</div>
            <div className="text-[11px] text-slate-400 mt-0.5">AES-256 Encrypted</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">DPDP Consents</div>
            <div className="text-2xl font-black text-amber-400 mt-1">
              {loading ? '...' : dpdp ? `${dpdp.granted_consents}/${dpdp.total_consents}` : consents.length}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">India DPDP Act 2023</div>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl shadow">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">DB Size &amp; Latency</div>
            <div className="text-xl font-black text-white mt-1">{telemetry?.db_size_formatted || tel?.db_size_formatted || '--'}</div>
            <div className="text-[11px] font-mono text-purple-400 mt-0.5">
              Query: {telemetry?.db_query_latency_ms ?? tel?.query_latency_ms ?? '--'} ms
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex gap-2 overflow-x-auto">
            {[
              { id: 'ledger' as OpsTab, label: 'Event Ledger & Audit Chain', icon: 'fa-link' },
              { id: 'bcp-dr' as OpsTab, label: 'BCP/DR & Failover Drills', icon: 'fa-cloud-arrow-up' },
              { id: 'dpdp' as OpsTab, label: 'DPDP Consent Register', icon: 'fa-user-shield' },
              { id: 'telemetry' as OpsTab, label: 'SRE Telemetry & SLA Matrix', icon: 'fa-gauge-high' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2.5 text-xs font-bold border-b-2 whitespace-nowrap flex items-center gap-2 transition ${
                  activeTab === t.id ? 'border-cyan-600 text-cyan-700' : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <i className={`fa-solid ${t.icon}`} /> {t.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-mono text-slate-300 bg-slate-900 px-2.5 py-1 rounded border border-slate-800 self-start sm:self-auto">
            Latest Hash: {ls?.latest_hash ? `${String(ls.latest_hash).substring(0, 16)}...` : 'Genesis'}
          </span>
        </div>

        {/* TAB 1: CRYPTOGRAPHIC EVENT LEDGER (DARK TABLE) */}
        {activeTab === 'ledger' && (
          <div className="bg-slate-900 rounded-xl border border-slate-800 shadow-xl overflow-hidden">
            <div className="p-4 bg-slate-800/70 border-b border-slate-700 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div className="text-xs text-slate-300">
                <strong className="text-white">SHA-256 Hash Chain Integrity:</strong> Each block derives its signature from the previous block hash and immutable payload JSON.
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={aggFilter}
                  onChange={(e) => setAggFilter(e.target.value)}
                  className="text-xs border border-slate-700 bg-slate-950 text-slate-200 rounded-lg px-2.5 py-1.5"
                >
                  <option value="">All Pillars</option>
                  <option value="AUTH">AUTH</option>
                  <option value="FINANCE">FINANCE</option>
                  <option value="HRMS">HRMS</option>
                  <option value="BCP_DR">BCP_DR</option>
                  <option value="DPDP">DPDP</option>
                  <option value="GOVERNANCE">GOVERNANCE</option>
                  <option value="ITSM">ITSM</option>
                </select>
                <button
                  type="button"
                  onClick={loadData}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-lg text-xs"
                >
                  <i className={`fa-solid fa-arrows-rotate ${loading ? 'fa-spin' : ''}`} />
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                  <tr>
                    <th className="p-3">Event Code</th>
                    <th className="p-3">Module / Pillar</th>
                    <th className="p-3">Event Type</th>
                    <th className="p-3">Actor / Trigger</th>
                    <th className="p-3">Timestamp</th>
                    <th className="p-3">SHA-256</th>
                    <th className="p-3 text-right">View</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-slate-200">
                  {ledger.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-800/50 transition">
                      <td className="p-3 font-mono font-bold text-cyan-400 whitespace-nowrap">
                        {ev.event_code || `EVT-${ev.id}`}
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700 font-semibold text-[10px]">
                          {ev.aggregate_type}
                        </span>
                      </td>
                      <td className="p-3 font-mono font-semibold text-white">{ev.event_type}</td>
                      <td className="p-3 text-slate-300">
                        <div>{ev.actor_name || 'System'}</div>
                        <div className="text-[10px] text-slate-500">{ev.actor_role || ev.department || ''}</div>
                      </td>
                      <td className="p-3 font-mono text-slate-400 whitespace-nowrap">
                        {ev.timestamp ? new Date(ev.timestamp).toLocaleString('en-IN') : '--'}
                      </td>
                      <td className="p-3 font-mono text-[11px] text-emerald-400 whitespace-nowrap">
                        {ev.current_hash ? `${String(ev.current_hash).substring(0, 18)}...` : '--'}
                      </td>
                      <td className="p-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setPayloadModal(ev)}
                          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 rounded text-[11px] font-semibold"
                        >
                          Inspect JSON
                        </button>
                      </td>
                    </tr>
                  ))}
                  {ledger.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-500">
                        No cryptographic events found for the selected filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: BCP/DR SNAPSHOTS & FAILOVER DRILLS (DARK 3-COL GRID) */}
        {activeTab === 'bcp-dr' && (
          <div className="space-y-4">
            <div className="bg-slate-900 rounded-xl border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs text-slate-300">
                <strong className="text-white">Hot-Standby BCP/DR Snapshots:</strong> Automated AES-256-GCM encrypted SQLite WAL backups with SHA-256 verification and sandbox failover drills.
              </div>
              <button
                type="button"
                onClick={() => setSnapshotModalOpen(true)}
                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold self-start sm:self-auto"
              >
                + New Snapshot
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {snapshots.map((s) => (
                <div
                  key={s.id}
                  className="bg-slate-900 rounded-xl border border-slate-800 p-5 shadow-lg flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-xs font-bold text-cyan-400 flex items-center gap-1.5">
                          <i className="fa-solid fa-cloud-arrow-up" /> {s.snapshot_code || `SNAP-${s.id}`}
                        </div>
                        <div className="text-sm font-bold text-white mt-0.5">{s.backup_type}</div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[240px]">{s.notes || s.storage_path}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-700/60 shrink-0">
                        {s.is_verified ? 'VERIFIED' : s.restore_test_status || 'READY'}
                      </span>
                    </div>

                    <div className="bg-slate-950 rounded-lg p-3 border border-slate-800 space-y-1.5 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Storage Path</span>
                        <span className="font-mono text-slate-300 truncate max-w-[160px]">{s.storage_path}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Snapshot Size</span>
                        <span className="font-mono text-slate-200">{formatBytes(s.file_size_bytes)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">RPO / RTO SLA</span>
                        <span className="font-mono text-emerald-400">
                          {s.rpo_minutes ?? 15}m / {s.rto_minutes ?? 5}m
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">SHA-256</span>
                        <span className="font-mono text-cyan-400">
                          {s.sha256_checksum ? `${String(s.sha256_checksum).substring(0, 14)}...` : '--'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Last Drill</span>
                        <span className="text-slate-300">
                          {s.last_restore_test_at ? new Date(s.last_restore_test_at).toLocaleDateString('en-IN') : 'Pending'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                    <span className="text-[10px] font-mono text-slate-400">{s.encryption_algorithm || 'AES-256-GCM'}</span>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={() => handleTestRestore(s.id)}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[11px] font-bold flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <i className="fa-solid fa-play text-[9px]" /> Test Failover Drill
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: DPDP CONSENT REGISTER (DARK TABLE) */}
        {activeTab === 'dpdp' && (
          <div className="bg-slate-900 rounded-xl border border-slate-800 shadow-xl overflow-hidden">
            <div className="p-4 bg-slate-800/70 border-b border-slate-700 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div>
                <h3 className="font-bold text-white text-sm">India DPDP Act 2023 Statutory Consent Register</h3>
                <p className="text-[11px] text-slate-400">
                  Verifiable affirmative consent artifacts with DPO attestation and purpose limitation.
                </p>
              </div>
              <button
                onClick={() => setConsentModalOpen(true)}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold"
              >
                + Record DPDP Consent
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-950 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                  <tr>
                    <th className="p-3">Consent Ref</th>
                    <th className="p-3">Data Principal</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Purpose Category</th>
                    <th className="p-3">Notice Reference</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Granted At</th>
                    <th className="p-3">DPO</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 text-slate-200">
                  {consents.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-800/50 transition">
                      <td className="p-3 font-mono font-bold text-amber-400 whitespace-nowrap">{c.consent_ref}</td>
                      <td className="p-3">
                        <div className="font-semibold text-white">{c.data_principal_name}</div>
                        <div className="text-[10px] font-mono text-slate-400">{c.principal_identifier}</div>
                      </td>
                      <td className="p-3 text-slate-300">{c.data_principal_type}</td>
                      <td className="p-3 font-mono text-cyan-300">{c.purpose_category}</td>
                      <td className="p-3 font-mono text-slate-400">{c.notice_reference}</td>
                      <td className="p-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            (c.consent_status || '').toLowerCase() === 'granted'
                              ? 'bg-emerald-950 text-emerald-400 border-emerald-700/60'
                              : 'bg-rose-950 text-rose-400 border-rose-700/60'
                          }`}
                        >
                          {(c.consent_status || 'GRANTED').toUpperCase()}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-slate-400 whitespace-nowrap">
                        {c.granted_at ? new Date(c.granted_at).toLocaleString('en-IN') : '--'}
                      </td>
                      <td className="p-3 text-slate-300">{c.data_protection_officer}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: SRE TELEMETRY & MAINTENANCE */}
        {activeTab === 'telemetry' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="p-5 bg-slate-900 rounded-xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-white text-sm flex items-center gap-2">
                  <i className="fa-solid fa-database text-cyan-400" /> SQLite Core Memory &amp; Storage Engine
                </h3>
                <span className="text-[10px] font-mono text-emerald-400">LIVE</span>
              </div>
              <div className="space-y-2">
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 flex justify-between items-center">
                  <span className="text-slate-400">Primary SQLite Database Size</span>
                  <span className="font-mono font-bold text-white">{telemetry?.db_size_formatted || tel?.db_size_formatted || '--'}</span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 flex justify-between items-center">
                  <span className="text-slate-400">Write-Ahead Log (WAL) Buffer</span>
                  <span className="font-mono font-bold text-slate-200">{telemetry?.wal_size_formatted || tel?.wal_size_formatted || '--'}</span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 flex justify-between items-center">
                  <span className="text-slate-400">Active Journal Mode</span>
                  <span className="font-mono font-bold text-emerald-400">{telemetry?.wal_checkpoint_status || tel?.wal_status || 'OPTIMAL_WAL_MODE'}</span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 flex justify-between items-center">
                  <span className="text-slate-400">Live Query Execution Latency</span>
                  <span className="font-mono font-bold text-cyan-400">{telemetry?.db_query_latency_ms ?? tel?.query_latency_ms ?? '--'} ms</span>
                </div>
                <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 flex justify-between items-center">
                  <span className="text-slate-400">Process Working Set Memory (RSS)</span>
                  <span className="font-mono font-bold text-purple-300">{telemetry?.process_rss_mb ?? '--'} MB</span>
                </div>
              </div>
            </div>

            <div className="p-5 bg-slate-900 rounded-xl border border-slate-800 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-white text-sm flex items-center gap-2">
                    <i className="fa-solid fa-broom text-amber-400" /> WAL Checkpoint &amp; Storage Vacuum
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-700/60">
                    Health: {telemetry?.system_health_score ?? tel?.system_health_score ?? 99.8}%
                  </span>
                </div>
                <p className="text-slate-400 leading-relaxed">
                  Executes an immediate SQLite Write-Ahead Log (<code className="text-amber-300">PRAGMA wal_checkpoint(TRUNCATE)</code>) and storage compaction (<code className="text-amber-300">VACUUM</code>) to reclaim fragmented pages and keep query latency sub-millisecond.
                </p>
                <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 space-y-1 text-[11px]">
                  <div className="font-mono font-bold text-cyan-400">WAL CHECKPOINTING</div>
                  <div className="text-slate-400">
                    Active Connections: <strong className="text-white">{telemetry?.active_connection_count ?? 1}</strong> &bull; Timestamp:{' '}
                    <span className="font-mono text-slate-300">
                      {telemetry?.timestamp ? new Date(telemetry.timestamp).toLocaleTimeString('en-IN') : 'Live'}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleVacuum}
                className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 shadow disabled:opacity-50"
              >
                <i className="fa-solid fa-broom" />
                {actionBusy ? 'Executing Checkpoint & Vacuum...' : 'Execute WAL Checkpoint & SQLite Vacuum'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* MODAL: EVENT PAYLOAD VIEWER */}
      {payloadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4">
          <div className="bg-slate-900 rounded-2xl shadow-2xl border border-slate-700 max-w-xl w-full overflow-hidden">
            <div className="p-4 bg-gradient-to-r from-slate-950 via-slate-900 to-cyan-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <i className="fa-solid fa-code text-cyan-400" />
                <h3 className="font-bold text-sm">Cryptographic Event Payload</h3>
              </div>
              <button onClick={() => setPayloadModal(null)} className="text-slate-400 hover:text-white p-1">
                <i className="fa-solid fa-xmark text-sm" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span>
                  Event Code: <strong className="text-cyan-300 font-mono">{payloadModal.event_code || `#${payloadModal.id}`}</strong>
                </span>
                <span>
                  Actor: <strong className="text-slate-200">{payloadModal.actor_name || 'System'}</strong>
                </span>
              </div>
              <div className="font-mono text-[11px] text-emerald-400 break-all">
                SHA-256: {payloadModal.current_hash}
              </div>
              <pre className="p-4 bg-slate-950 rounded-xl border border-slate-800 text-cyan-300 font-mono text-xs overflow-x-auto max-h-80">
                {formatPayloadJson(payloadModal.payload_json)}
              </pre>
              <div className="flex justify-end pt-2">
                <button
                  onClick={() => setPayloadModal(null)}
                  className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE HOT SNAPSHOT */}
      {snapshotModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
          <form onSubmit={handleCreateSnapshot} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Create AES-256 Hot BCP Snapshot</h3>
              <button type="button" onClick={() => setSnapshotModalOpen(false)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Backup Type *</label>
                <select
                  value={snapForm.backup_type}
                  onChange={(e) => setSnapForm({ ...snapForm, backup_type: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg bg-slate-50"
                >
                  <option value="Automated Hot WAL">Automated Hot WAL</option>
                  <option value="Full Encrypted Snapshot">Full Encrypted Snapshot</option>
                  <option value="Pre-Release DR Checkpoint">Pre-Release DR Checkpoint</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Snapshot Notes</label>
                <textarea
                  rows={2}
                  value={snapForm.notes}
                  onChange={(e) => setSnapForm({ ...snapForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setSnapshotModalOpen(false)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={actionBusy} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">
                {actionBusy ? 'Creating...' : 'Create Snapshot'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: RECORD DPDP CONSENT */}
      {consentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
          <form onSubmit={handleRecordConsent} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Record DPDP Act 2023 Consent</h3>
              <button type="button" onClick={() => setConsentModalOpen(false)}>
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Data Principal Name *</label>
                <input
                  required
                  value={consentForm.data_principal_name}
                  onChange={(e) => setConsentForm({ ...consentForm, data_principal_name: e.target.value })}
                  placeholder="e.g. Arjun Sharma"
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Principal Identifier (Email / Code) *</label>
                <input
                  required
                  value={consentForm.principal_identifier}
                  onChange={(e) => setConsentForm({ ...consentForm, principal_identifier: e.target.value })}
                  placeholder="e.g. arjun.sharma@asperion.in"
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Purpose Category *</label>
                <input
                  required
                  value={consentForm.purpose_category}
                  onChange={(e) => setConsentForm({ ...consentForm, purpose_category: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setConsentModalOpen(false)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={actionBusy} className="px-4 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold">
                {actionBusy ? 'Recording...' : 'Record Consent'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default OperationsView;
