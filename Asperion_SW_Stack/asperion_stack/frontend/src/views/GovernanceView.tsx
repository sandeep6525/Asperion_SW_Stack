import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { formatDate } from '../utils/formatters';

interface Resolution {
  id: number;
  resolution_number: string;
  title: string;
  subject_category: string;
  date_passed: string;
  status: string;
}

interface ComplianceItem {
  id: number;
  compliance_name: string;
  statutory_authority: string;
  form_or_return: string;
  due_date: string;
  frequency: string;
  penalty_risk: string;
}

interface CorporatePolicy {
  id: number;
  policy_code: string;
  policy_name: string;
  category: string;
  effective_date: string;
  description?: string;
}

interface AuditLog {
  id: number;
  created_at: string;
  module: string;
  severity: string;
  event_type: string;
  description: string;
  actor: string;
}

type GovernanceTab = 'resolutions' | 'compliance' | 'policies' | 'audit';

export const GovernanceView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<GovernanceTab>('resolutions');
  const [resolutions, setResolutions] = useState<Resolution[]>([]);
  const [compliance, setCompliance] = useState<ComplianceItem[]>([]);
  const [policies, setPolicies] = useState<CorporatePolicy[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [modalType, setModalType] = useState<'resolutions' | 'compliance' | 'policies' | null>(null);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [resRes, compRes, polRes, auditRes] = await Promise.all([
        axios.get<Resolution[]>('/api/v1/governance/resolutions'),
        axios.get<ComplianceItem[]>('/api/v1/governance/compliance-calendar'),
        axios.get<CorporatePolicy[]>('/api/v1/governance/policies'),
        axios.get<AuditLog[]>('/api/v1/governance/audit-logs'),
      ]);
      setResolutions(Array.isArray(resRes.data) ? resRes.data : []);
      setCompliance(Array.isArray(compRes.data) ? compRes.data : []);
      setPolicies(Array.isArray(polRes.data) ? polRes.data : []);
      setAuditLogs(Array.isArray(auditRes.data) ? auditRes.data : []);
    } catch (err: any) {
      console.error('Error loading governance:', err);
      setError(err?.response?.data?.detail || 'Failed to load Corporate Governance & Its Registers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="w-full">
      <section id="view-governance" className="module-view space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Corporate Governance &amp; its Registers</h2>
            <p className="text-sm text-slate-500">
              Board resolutions, MCA/ROC filings, compliance calendar, and delegation of authority.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {activeTab !== 'audit' && (
              <button
                type="button"
                onClick={() => {
                  setFormError(null);
                  setFormData({});
                  setModalType(activeTab);
                }}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5"
              >
                <i className="fa-solid fa-plus" />
                {activeTab === 'resolutions' && 'Add Resolution'}
                {activeTab === 'compliance' && 'Add Compliance Item'}
                {activeTab === 'policies' && 'Add Policy'}
              </button>
            )}
            <button
              onClick={loadData}
              disabled={loading}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5"
            >
              <i className={`fa-solid fa-rotate ${loading ? 'fa-spin' : ''}`} /> Refresh Registers
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
            <span>
              <i className="fa-solid fa-triangle-exclamation mr-2" />
              {error}
            </span>
            <button onClick={loadData} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">
              Retry
            </button>
          </div>
        )}

        {/* Governance & OPC Menu Bar */}
        <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'resolutions' as GovernanceTab, label: `1. Board Resolutions (${resolutions.length})`, icon: 'fa-gavel' },
              { id: 'compliance' as GovernanceTab, label: `2. Compliance Calendar (${compliance.length})`, icon: 'fa-calendar-days' },
              { id: 'policies' as GovernanceTab, label: `3. Corporate Policies (${policies.length})`, icon: 'fa-shield-halved' },
              { id: 'audit' as GovernanceTab, label: `4. Audit Trail (${auditLogs.length})`, icon: 'fa-clock-rotate-left' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${activeTab === tab.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
              >
                <i className={`fa-solid ${tab.icon}`} /> {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6">
          {activeTab === 'resolutions' && (
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                <i className="fa-solid fa-gavel text-blue-600" /> Board / Sole Director Resolutions
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                    <tr>
                      <th className="p-3">Resolution No</th>
                      <th className="p-3">Title / Subject</th>
                      <th className="p-3">Category</th>
                      <th className="p-3">Date Passed</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={5} className="p-6 text-center text-slate-400 text-xs">Loading board resolutions...</td></tr>
                    ) : resolutions.length === 0 ? (
                      <tr><td colSpan={5} className="p-6 text-center text-slate-400 text-xs">No board resolutions recorded.</td></tr>
                    ) : (
                      resolutions.map((r) => (
                        <tr key={r.id || r.resolution_number} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="p-3 font-semibold text-blue-900">{r.resolution_number}</td>
                          <td className="p-3 font-medium text-slate-800">{r.title}</td>
                          <td className="p-3"><span className="px-2 py-1 text-xs rounded bg-blue-50 text-blue-700 font-medium">{r.subject_category}</span></td>
                          <td className="p-3 text-slate-500">{formatDate(r.date_passed)}</td>
                          <td className="p-3"><span className="px-2 py-1 text-xs rounded bg-emerald-50 text-emerald-700 font-medium">{r.status}</span></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'compliance' && (
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                <i className="fa-solid fa-calendar-days text-amber-600" /> Statutory Compliance Calendar (MCA / GST / TDS / PT)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                    <tr>
                      <th className="p-3">Compliance Item</th>
                      <th className="p-3">Statutory Authority</th>
                      <th className="p-3">Form / Return</th>
                      <th className="p-3">Due Date</th>
                      <th className="p-3">Frequency</th>
                      <th className="p-3">Penalty Risk</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={6} className="p-6 text-center text-slate-400 text-xs">Loading compliance calendar...</td></tr>
                    ) : compliance.length === 0 ? (
                      <tr><td colSpan={6} className="p-6 text-center text-slate-400 text-xs">No compliance items scheduled.</td></tr>
                    ) : (
                      compliance.map((c) => (
                        <tr key={c.id || c.compliance_name} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="p-3 font-medium text-slate-800">{c.compliance_name}</td>
                          <td className="p-3 text-slate-600">{c.statutory_authority}</td>
                          <td className="p-3 font-mono text-xs text-blue-600 font-semibold">{c.form_or_return}</td>
                          <td className="p-3 font-semibold text-rose-600">{formatDate(c.due_date)}</td>
                          <td className="p-3 text-slate-500">{c.frequency}</td>
                          <td className="p-3">
                            <span className={`px-2 py-1 text-xs rounded font-medium ${c.penalty_risk === 'Critical' ? 'bg-red-100 text-red-800' : 'bg-amber-50 text-amber-800'}`}>
                              {c.penalty_risk}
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

          {activeTab === 'policies' && (
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                <i className="fa-solid fa-shield-halved text-purple-600" /> Corporate Policy Catalog
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                    <tr>
                      <th className="p-3">Policy Code</th>
                      <th className="p-3">Policy Name</th>
                      <th className="p-3">Category</th>
                      <th className="p-3">Effective Date</th>
                      <th className="p-3">Scope / Summary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={5} className="p-6 text-center text-slate-400 text-xs">Loading policies...</td></tr>
                    ) : policies.length === 0 ? (
                      <tr><td colSpan={5} className="p-6 text-center text-slate-400 text-xs">No corporate policies found.</td></tr>
                    ) : (
                      policies.map((p) => (
                        <tr key={p.id || p.policy_code} className="border-b border-slate-100 hover:bg-slate-50">
                          <td className="p-3 font-mono text-xs text-blue-700 font-semibold">{p.policy_code}</td>
                          <td className="p-3 font-medium text-slate-800">{p.policy_name}</td>
                          <td className="p-3 text-slate-600">{p.category}</td>
                          <td className="p-3 text-slate-500">{formatDate(p.effective_date)}</td>
                          <td className="p-3 text-xs text-slate-500">{p.description || '-'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'audit' && (
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                <i className="fa-solid fa-clock-rotate-left text-indigo-600" /> Enterprise Audit Trail (Immutable Activity Records)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                    <tr>
                      <th className="p-3">Timestamp</th>
                      <th className="p-3">Module</th>
                      <th className="p-3">Severity</th>
                      <th className="p-3">Event Type</th>
                      <th className="p-3">Description</th>
                      <th className="p-3">Actor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={6} className="p-6 text-center text-slate-400 text-xs">Loading audit trail...</td></tr>
                    ) : auditLogs.length === 0 ? (
                      <tr><td colSpan={6} className="p-6 text-center text-slate-400 text-xs">No audit trail records found.</td></tr>
                    ) : (
                      auditLogs.map((a) => (
                        <tr key={a.id} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                          <td className="p-2.5 font-mono text-slate-500">{new Date(a.created_at).toLocaleString('en-IN')}</td>
                          <td className="p-2.5 font-semibold text-blue-800">{a.module}</td>
                          <td className="p-2.5">
                            <span className={`px-2 py-0.5 rounded font-bold ${a.severity === 'CRITICAL' ? 'bg-red-100 text-red-700' : a.severity === 'WARNING' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}`}>
                              {a.severity}
                            </span>
                          </td>
                          <td className="p-2.5 font-mono text-slate-700">{a.event_type}</td>
                          <td className="p-2.5 text-slate-800">{a.description}</td>
                          <td className="p-2.5 text-slate-500">{a.actor}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>

      {modalType && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setFormError(null);
              try {
                if (modalType === 'resolutions') {
                  await axios.post('/api/v1/governance/resolutions', {
                    resolution_number: formData.resolution_number,
                    title: formData.title,
                    resolution_type: formData.resolution_type || 'OPC Member Resolution',
                    date_passed: formData.date_passed,
                    subject_category: formData.subject_category || 'Governance',
                    resolution_text: formData.resolution_text,
                    authorized_signatory: formData.authorized_signatory || 'Sole Director',
                    mca_filing_required: formData.mca_filing_required === 'true',
                    mca_srn: formData.mca_srn || undefined,
                  });
                } else if (modalType === 'compliance') {
                  await axios.post('/api/v1/governance/compliance-calendar', {
                    compliance_name: formData.compliance_name,
                    statutory_authority: formData.statutory_authority || 'MCA / ROC',
                    form_or_return: formData.form_or_return,
                    due_date: formData.due_date,
                    frequency: formData.frequency || 'Monthly',
                    financial_year: formData.financial_year || '2026-2027',
                    owner: formData.owner || 'Finance & Legal Lead',
                    penalty_risk: formData.penalty_risk || 'Medium',
                  });
                } else if (modalType === 'policies') {
                  await axios.post('/api/v1/governance/policies', {
                    policy_code: formData.policy_code || undefined,
                    title: formData.title,
                    category: formData.category || 'Governance',
                    effective_date: formData.effective_date || '',
                    owner: formData.owner || 'Director',
                    status: formData.status || 'Active',
                    summary: formData.summary || '',
                  });
                }
                setModalType(null);
                setFormData({});
                loadData();
              } catch (err: any) {
                setFormError(err?.response?.data?.detail || 'Failed to save governance record.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-lg w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">
              {modalType === 'resolutions' && 'Record Board / Sole Director Resolution'}
              {modalType === 'compliance' && 'Add Statutory Compliance Item'}
              {modalType === 'policies' && 'Create Corporate Policy'}
            </h3>
            {formError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg text-xs">
                {formError}
              </div>
            )}
            {modalType === 'resolutions' && (
              <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Resolution No *</label>
                    <input required placeholder="e.g. ADT/BR/2026/01" value={formData.resolution_number || ''} onChange={(e) => setFormData({ ...formData, resolution_number: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Date Passed *</label>
                    <input type="date" required value={formData.date_passed || ''} onChange={(e) => setFormData({ ...formData, date_passed: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Title / Subject *</label>
                  <input required placeholder="e.g. Approval of Annual Financial Statements" value={formData.title || ''} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Resolution Type</label>
                    <select value={formData.resolution_type || 'OPC Member Resolution'} onChange={(e) => setFormData({ ...formData, resolution_type: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="OPC Member Resolution">OPC Member Resolution</option>
                      <option value="Board Resolution">Board Resolution</option>
                      <option value="Special Resolution">Special Resolution</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Category *</label>
                    <input required placeholder="e.g. Banking & Finance" value={formData.subject_category || ''} onChange={(e) => setFormData({ ...formData, subject_category: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Authorized Signatory *</label>
                    <input required placeholder="e.g. Sole Director" value={formData.authorized_signatory || ''} onChange={(e) => setFormData({ ...formData, authorized_signatory: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">MCA Filing Required?</label>
                    <select value={formData.mca_filing_required || 'false'} onChange={(e) => setFormData({ ...formData, mca_filing_required: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="false">No</option>
                      <option value="true">Yes (MGT-14 / AOC-4)</option>
                    </select>
                  </div>
                </div>
                {formData.mca_filing_required === 'true' && (
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">MCA SRN</label>
                    <input placeholder="e.g. AA1234567" value={formData.mca_srn || ''} onChange={(e) => setFormData({ ...formData, mca_srn: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
                  </div>
                )}
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Resolution Text *</label>
                  <textarea required rows={3} placeholder="RESOLVED THAT..." value={formData.resolution_text || ''} onChange={(e) => setFormData({ ...formData, resolution_text: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </div>
            )}
            {modalType === 'compliance' && (
              <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Compliance Name *</label>
                  <input required placeholder="e.g. GSTR-3B Monthly Return" value={formData.compliance_name || ''} onChange={(e) => setFormData({ ...formData, compliance_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Statutory Authority *</label>
                    <input required placeholder="e.g. GSTN / MCA / Income Tax" value={formData.statutory_authority || ''} onChange={(e) => setFormData({ ...formData, statutory_authority: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Form / Return *</label>
                    <input required placeholder="e.g. GSTR-3B / AOC-4" value={formData.form_or_return || ''} onChange={(e) => setFormData({ ...formData, form_or_return: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Due Date *</label>
                    <input type="date" required value={formData.due_date || ''} onChange={(e) => setFormData({ ...formData, due_date: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Frequency</label>
                    <select value={formData.frequency || 'Monthly'} onChange={(e) => setFormData({ ...formData, frequency: e.target.value })} className="w-full border rounded-lg px-2 py-2 bg-white">
                      <option value="Monthly">Monthly</option>
                      <option value="Quarterly">Quarterly</option>
                      <option value="Annual">Annual</option>
                      <option value="Event-Based">Event-Based</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Penalty Risk</label>
                    <select value={formData.penalty_risk || 'Medium'} onChange={(e) => setFormData({ ...formData, penalty_risk: e.target.value })} className="w-full border rounded-lg px-2 py-2 bg-white">
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Financial Year</label>
                    <input placeholder="2026-2027" value={formData.financial_year || ''} onChange={(e) => setFormData({ ...formData, financial_year: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Owner</label>
                    <input placeholder="Finance & Legal Lead" value={formData.owner || ''} onChange={(e) => setFormData({ ...formData, owner: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
              </div>
            )}
            {modalType === 'policies' && (
              <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Policy Code</label>
                    <input placeholder="Auto-generated if blank" value={formData.policy_code || ''} onChange={(e) => setFormData({ ...formData, policy_code: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Effective Date</label>
                    <input type="date" value={formData.effective_date || ''} onChange={(e) => setFormData({ ...formData, effective_date: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Policy Title *</label>
                  <input required placeholder="e.g. Information Security Policy" value={formData.title || ''} onChange={(e) => setFormData({ ...formData, title: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Category</label>
                    <select value={formData.category || 'Governance'} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="w-full border rounded-lg px-2 py-2 bg-white">
                      <option value="Governance">Governance</option>
                      <option value="Information Security">Information Security</option>
                      <option value="HR & People">HR & People</option>
                      <option value="Finance & Procurement">Finance & Procurement</option>
                      <option value="Compliance">Compliance</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Owner</label>
                    <input placeholder="Director" value={formData.owner || ''} onChange={(e) => setFormData({ ...formData, owner: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Status</label>
                    <select value={formData.status || 'Active'} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="w-full border rounded-lg px-2 py-2 bg-white">
                      <option value="Active">Active</option>
                      <option value="Draft">Draft</option>
                      <option value="Archived">Archived</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Summary</label>
                  <textarea rows={3} placeholder="Policy scope and key controls..." value={formData.summary || ''} onChange={(e) => setFormData({ ...formData, summary: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalType(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg font-semibold">
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default GovernanceView;
