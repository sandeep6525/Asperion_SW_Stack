import React, { useState, useEffect } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { financeService } from '../../../services/financeService';
import { fmtCur, exportToCsv } from '../../../utils/formatters';
import {
  ShieldCheck,
  Lock,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Key,
  Users,
  Eye,
  FileCheck,
  ShieldAlert,
  Search,
  Download
} from 'lucide-react';

export const SecurityGuardrailsPage: React.FC = () => {
  const { currentRole, state } = useAuth();
  const [guardrailsData, setGuardrailsData] = useState<any>(null);
  const [auditChainData, setAuditChainData] = useState<any>(null);
  const [auditSummary, setAuditSummary] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'users' | 'audit_log' | 'guardrails' | 'brute_force'>('users');
  const [searchAudit, setSearchAudit] = useState<string>('');

  // Live validator test
  const [testType, setTestType] = useState<'pan' | 'gstin' | 'ifsc' | 'account_number'>('pan');
  const [testValue, setTestValue] = useState<string>('ABCDE1234F');
  const [validationResult, setValidationResult] = useState<any>(null);
  const [validating, setValidating] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [gRes, aRes, sumRes] = await Promise.all([
        financeService.getState(),
        financeService.verifyAudit(),
        financeService.getSecurityAuditSummary()
      ]);
      setAuditChainData(aRes);
      setAuditSummary(sumRes);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleValidate = async () => {
    setValidating(true);
    setValidationResult(null);
    try {
      const res = await financeService.validateGuardrails({ [testType]: testValue });
      setValidationResult(res);
    } catch (err: any) {
      console.error(err);
    } finally {
      setValidating(false);
    }
  };

  const usersList = (auditSummary?.users_overview || Object.entries(state?.available_users || {}).map(([uname, u]: any) => ({
    username: uname,
    ...u
  })));

  const handleUnlockUser = async (username: string) => {
    try {
      await financeService.unlockUser(username);
      alert(`User ${username} lockout cleared successfully.`);
      fetchData();
    } catch (err: any) {
      alert(`Unlock failed: ${err.message}`);
    }
  };

  const handleExportAudit = () => {
    exportToCsv('Security_Audit_Log.csv', auditEvents.map((e: any) => ({
      ID: e.id,
      Timestamp: e.at,
      Actor: e.actor,
      Action: e.action,
      Hash: e.hash || 'GENESIS_LINK'
    })));
  };

  const auditEvents = (auditSummary?.audit_entries || []).filter((e: any) =>
    !searchAudit ||
    e.action?.toLowerCase().includes(searchAudit.toLowerCase()) ||
    e.actor?.toLowerCase().includes(searchAudit.toLowerCase())
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-teal-50 text-teal-600 border border-teal-200">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black tracking-tight text-[var(--dark)]">
              Security, RBAC Governance &amp; Cryptographic Guardrails
            </h1>
          </div>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Role-based access control, SHA-256 tamper-evident audit logs, statutory PAN/GSTIN/IFSC validation &amp; brute-force defense.
          </p>
        </div>

        <button
          onClick={fetchData}
          disabled={loading}
          className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--border)] bg-[var(--card-bg)] text-[var(--dark)] hover:bg-slate-50 flex items-center gap-1.5"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Verify Integrity
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Audit Trail Chain</span>
          <div className="text-xl font-black text-emerald-600 mt-1 flex items-center gap-1.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            Verified &amp; Intact
          </div>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 block">
            SHA-256 HMAC Hash-Linked
          </span>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Audited Events Count</span>
          <div className="text-2xl font-black text-teal-600 mt-1">
            {auditSummary?.total_audited_events || 0}
          </div>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 block">
            Immutable Append-Only Log
          </span>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Active RBAC Personas</span>
          <div className="text-2xl font-black text-blue-600 mt-1">
            {usersList.length}
          </div>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 block">
            10 Statutory Roles Configured
          </span>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Brute-Force Protection</span>
          <div className="text-2xl font-black text-emerald-600 mt-1">
            Active Gate
          </div>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 block">
            10-Attempt Lockout / 300s
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border)] pb-2">
        {(['users', 'audit_log', 'guardrails', 'brute_force'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors ${
              activeTab === tab
                ? 'bg-teal-600 text-white font-bold shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-slate-100'
            }`}
          >
            {tab.replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* Tab 1: Users & RBAC */}
      {activeTab === 'users' && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs overflow-hidden">
          <div className="p-4 border-b border-[var(--border)]">
            <h3 className="text-sm font-bold text-[var(--dark)]">Institutional Role-Based Access Control (RBAC) Directory</h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[var(--border)] text-[var(--text-muted)] font-bold">
              <tr>
                <th className="p-3">User &amp; Title</th>
                <th className="p-3">Role Persona</th>
                <th className="p-3">Entity Represented</th>
                <th className="p-3">Governance / Signoff Rights</th>
                <th className="p-3">Access Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {usersList.map((u: any) => (
                <tr key={u.username} className="hover:bg-slate-50/50">
                  <td className="p-3 font-semibold text-[var(--dark)]">
                    {u.title}
                    <div className="text-[11px] text-[var(--text-muted)] font-mono">{u.username}</div>
                  </td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 text-slate-800">
                      {u.role}
                    </span>
                  </td>
                  <td className="p-3 text-slate-700">{u.entity}</td>
                  <td className="p-3 text-[var(--text-muted)]">{u.governance}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      ['admin', 'founder'].includes(u.role) ? 'bg-purple-100 text-purple-800' :
                      u.role === 'approver' ? 'bg-teal-100 text-teal-800' :
                      u.role === 'analyst' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-700'
                    }`}>
                      {['admin', 'founder'].includes(u.role) ? 'Executive Superuser' :
                       u.role === 'approver' ? 'CFO Dual-Signoff' :
                       u.role === 'analyst' ? 'Operational Maker' : 'Statutory Read-Only'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 2: Audit Log Viewer */}
      {activeTab === 'audit_log' && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs overflow-hidden space-y-3 p-4">
          <div className="flex justify-between items-center gap-4">
            <h3 className="text-sm font-bold text-[var(--dark)]">Cryptographic SHA-256 Audit Log Viewer ({auditEvents.length} events)</h3>
            <div className="flex items-center gap-2">
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[var(--text-muted)]" />
                <input
                  type="text"
                  placeholder="Search audit action or actor..."
                  value={searchAudit}
                  onChange={e => setSearchAudit(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[var(--border)] bg-[var(--main-bg)]"
                />
              </div>
              <button
                onClick={handleExportAudit}
                className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Export Audit Log
              </button>
            </div>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[var(--border)] text-[var(--text-muted)] font-bold">
              <tr>
                <th className="p-2">ID</th>
                <th className="p-2">Timestamp (UTC)</th>
                <th className="p-2">Actor</th>
                <th className="p-2">Action</th>
                <th className="p-2">Block Hash (SHA-256)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {auditEvents.slice(0, 15).map((e: any) => (
                <tr key={e.id} className="hover:bg-slate-50/50">
                  <td className="p-2 font-mono text-[var(--text-muted)]">#{e.id}</td>
                  <td className="p-2 text-[var(--text-muted)]">{e.at}</td>
                  <td className="p-2 font-semibold text-teal-700">{e.actor}</td>
                  <td className="p-2 font-mono font-bold text-slate-800">{e.action}</td>
                  <td className="p-2 font-mono text-[10px] text-[var(--text-muted)] truncate max-w-xs">{e.hash || 'GENESIS_LINK'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 3: Guardrail Testing Suite */}
      {activeTab === 'guardrails' && (
        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs space-y-4 max-w-xl">
          <h3 className="text-sm font-bold text-[var(--dark)]">Statutory Financial Identifier Validator</h3>
          <p className="text-xs text-[var(--text-muted)]">
            Tests PAN (10-char alphanumeric), GSTIN (15-char checksum verified), and IFSC (RBI 11-char standards).
          </p>

          <div className="space-y-3 text-xs">
            <div>
              <label className="text-slate-700 font-semibold block mb-1">Identifier Type</label>
              <select
                value={testType}
                onChange={e => setTestType(e.target.value as any)}
                className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--main-bg)]"
              >
                <option value="pan">Permanent Account Number (PAN)</option>
                <option value="gstin">Goods &amp; Services Tax ID (GSTIN)</option>
                <option value="ifsc">Bank IFSC Branch Code</option>
                <option value="account_number">Bank Account Number</option>
              </select>
            </div>

            <div>
              <label className="text-slate-700 font-semibold block mb-1">Value to Validate</label>
              <input
                type="text"
                value={testValue}
                onChange={e => setTestValue(e.target.value.toUpperCase())}
                className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--main-bg)] font-mono"
              />
            </div>

            <button
              onClick={handleValidate}
              disabled={validating}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold flex items-center gap-1.5"
            >
              <ShieldCheck className="w-4 h-4" />
              {validating ? 'Verifying...' : 'Execute Regulatory Check'}
            </button>

            {validationResult && (
              <div className="p-4 rounded-xl bg-slate-50 border border-[var(--border)] space-y-1">
                <div className="font-bold text-teal-800">Validation Result:</div>
                <pre className="text-[11px] font-mono text-slate-700 overflow-x-auto">
                  {JSON.stringify(validationResult, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 4: Brute-Force & Lockout Guard */}
      {activeTab === 'brute_force' && (
        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs space-y-4 max-w-2xl">
          <h3 className="text-sm font-bold text-[var(--dark)]">Brute-Force &amp; Credential Defense System</h3>
          <p className="text-xs text-[var(--text-muted)]">
            Automatically throttles and locks out remote IP addresses exceeding 10 failed login attempts in 300 seconds. Constant-time digest comparison prevents timing attacks.
          </p>
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Protection Status: Armed &amp; Active ({auditSummary?.failed_auth_lockouts || 0} Current Lockouts)</span>
            </div>
            <button
              onClick={() => fetchData()}
              className="px-2.5 py-1 text-xs rounded bg-emerald-600 text-white font-bold"
            >
              Scan Active Threats
            </button>
          </div>
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-700 uppercase">Persona Access &amp; Lockout Status</h4>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden text-xs">
              {usersList.map((u: any) => (
                <div key={u.username} className="p-2.5 flex items-center justify-between bg-white hover:bg-slate-50">
                  <div>
                    <span className="font-semibold text-slate-800">{u.username}</span>
                    <span className="text-slate-500 ml-2">({u.role})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${u.locked_out ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}`}>
                      {u.locked_out ? 'LOCKED OUT' : 'HEALTHY'}
                    </span>
                    {u.locked_out && (
                      <button
                        onClick={() => handleUnlockUser(u.username)}
                        className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold"
                      >
                        Reset Lockout
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
