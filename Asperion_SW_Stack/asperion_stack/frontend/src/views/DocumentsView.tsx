import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const CATEGORIES = [
  'Company Information',
  'Company Registration & CIN',
  'Certifications & Compliance',
  'ISO Certificates',
  'Security & Infrastructure Information',
  'Disaster Recovery & Business Continuity',
  'Legal Documents',
  'Policies & Procedures',
  'Company Announcements',
  'Custom Documents',
];

interface OrgDoc {
  id: number;
  document_name: string;
  document_category: string;
  document_type?: string;
  document_number?: string;
  issue_date?: string;
  expiry_date?: string;
  issuing_authority?: string;
  description?: string;
  file_name: string;
  file_size_bytes: number;
  visibility: string;
  department?: string;
  version: number;
  is_archived: boolean;
  uploaded_by: string;
  created_at?: string;
  expiry_status?: 'NOT_SET' | 'NONE' | 'OK' | 'WARNING_6M' | 'WARNING_3M' | 'CRITICAL_1M' | 'EXPIRED';
  remaining_days?: number | null;
  remaining_period_label?: string;
}

export const DocumentsView: React.FC = () => {
  const [docs, setDocs] = useState<OrgDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [expiryFilter, setExpiryFilter] = useState('ALL');
  const [activeTab, setActiveTab] = useState<'active' | 'archived'>('active');
  const [renewDoc, setRenewDoc] = useState<OrgDoc | null>(null);
  const [renewExpiry, setRenewExpiry] = useState('');
  const [renewFile, setRenewFile] = useState<File | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [form, setForm] = useState<Record<string, string>>({
    document_category: CATEGORIES[0],
    visibility: 'Internal',
  });

  const loadDocs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get<OrgDoc[]>('/api/v1/organization/documents?include_archived=true');
      setDocs(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load documents.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || saving) return;
    setSaving(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      Object.entries(form).forEach(([k, v]) => {
        if (v) fd.append(k, v);
      });
      await axios.post('/api/v1/organization/documents', fd);
      setUploadOpen(false);
      setFile(null);
      setForm({ document_category: CATEGORIES[0], visibility: 'Internal' });
      loadDocs();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to upload document.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = docs.filter((d) => {
    const matchSearch =
      d.document_name.toLowerCase().includes(search.toLowerCase()) ||
      (d.document_number || '').toLowerCase().includes(search.toLowerCase()) ||
      d.file_name.toLowerCase().includes(search.toLowerCase());
    const matchCat = catFilter === 'ALL' || d.document_category === catFilter;
    const matchTab = activeTab === 'archived' ? d.is_archived : !d.is_archived;
    const matchExp = expiryFilter === 'ALL' || d.expiry_status === expiryFilter;
    return matchSearch && matchCat && matchTab && matchExp;
  });

  const getRowClass = (st?: string) => {
    if (st === 'EXPIRED') return 'bg-red-100 text-red-950 hover:bg-red-200';
    if (st === 'CRITICAL_1M') return 'bg-red-50 text-red-900 hover:bg-red-100';
    if (st === 'WARNING_3M') return 'bg-orange-50 hover:bg-orange-100';
    if (st === 'WARNING_6M') return 'bg-blue-50 hover:bg-blue-100';
    if (st === 'OK') return 'bg-emerald-50/40 hover:bg-emerald-50';
    if (st === 'NOT_SET' || st === 'NONE') return 'bg-slate-50 hover:bg-slate-100';
    return 'hover:bg-slate-50';
  };

  const isExpiringSoon = (exp?: string) => {
    if (!exp) return false;
    const diff = (new Date(exp).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    return diff <= 30;
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Document &amp; Information Center</h2>
          <p className="text-sm text-slate-500">Super Admin centralized document repository, company disclosures, and compliance records.</p>
          {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
        <button
          onClick={() => setUploadOpen(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
        >
          <i className="fa-solid fa-upload" /> Upload Document
        </button>
        {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>

      {error && <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs">{error}</div>}
      {successMsg && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-xs">{successMsg}</div>}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('active')}
          className={`px-4 py-2 rounded-lg text-xs font-bold ${activeTab === 'active' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          Active Documents ({docs.filter((d) => !d.is_archived).length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('archived')}
          className={`px-4 py-2 rounded-lg text-xs font-bold ${activeTab === 'archived' ? 'bg-slate-800 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          Archived Documents ({docs.filter((d) => d.is_archived).length})
        </button>
        {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { key: 'ALL', label: 'TOTAL DOCUMENTS', count: docs.filter((d) => !d.is_archived).length, cls: 'bg-white border-slate-200 text-slate-800' },
          { key: 'EXPIRED', label: 'EXPIRED', count: docs.filter((d) => !d.is_archived && d.expiry_status === 'EXPIRED').length, cls: 'bg-red-100 border-red-300 text-red-900' },
          { key: 'CRITICAL_1M', label: 'EXPIRING ≤ 1 MONTH', count: docs.filter((d) => !d.is_archived && d.expiry_status === 'CRITICAL_1M').length, cls: 'bg-red-50 border-red-200 text-red-800' },
          { key: 'WARNING_3M', label: 'EXPIRING ≤ 3 MONTHS', count: docs.filter((d) => !d.is_archived && d.expiry_status === 'WARNING_3M').length, cls: 'bg-orange-50 border-orange-200 text-orange-800' },
          { key: 'WARNING_6M', label: 'EXPIRING ≤ 6 MONTHS', count: docs.filter((d) => !d.is_archived && d.expiry_status === 'WARNING_6M').length, cls: 'bg-blue-50 border-blue-200 text-blue-800' },
          { key: 'OK', label: 'VALID (> 6 MONTHS)', count: docs.filter((d) => !d.is_archived && d.expiry_status === 'OK').length, cls: 'bg-emerald-50 border-emerald-200 text-emerald-800' },
        ].map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => {
              setActiveTab('active');
              setExpiryFilter(card.key);
            }}
            className={`p-3 rounded-xl border text-left transition hover:shadow-sm ${card.cls} ${expiryFilter === card.key ? 'ring-2 ring-blue-500' : ''}`}
          >
            <div className="text-[10px] font-bold uppercase tracking-wider opacity-80">{card.label}</div>
            <div className="text-xl font-extrabold mt-1">{card.count}</div>
          </button>
        ))}
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap gap-3 items-center justify-between text-xs">
        <input
          placeholder="Search documents by name, number, or file..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border rounded-lg px-3 py-2 w-full sm:w-72"
        />
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="border rounded-lg px-3 py-2 bg-white">
          <option value="ALL">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select value={expiryFilter} onChange={(e) => setExpiryFilter(e.target.value)} className="border rounded-lg px-3 py-2 bg-white">
          <option value="ALL">All Expiry Periods</option>
          <option value="OK">Valid (&gt; 6 Months)</option>
          <option value="NOT_SET">No Expiry Date</option>
          <option value="WARNING_6M">6-Month Warning</option>
          <option value="WARNING_3M">3-Month Warning</option>
          <option value="CRITICAL_1M">1-Month Critical</option>
          <option value="EXPIRED">Expired</option>
        </select>
        {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 uppercase border-b">
            <tr>
              <th className="p-3">Document Name</th>
              <th className="p-3">Category</th>
              <th className="p-3">Doc No</th>
              <th className="p-3">Expiry</th>
              <th className="p-3">Remaining Period</th>
              <th className="p-3">Alert Status</th>
              <th className="p-3">Ver</th>
              <th className="p-3">Uploaded By</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="p-6 text-center text-slate-400">Loading documents...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={7} className="p-6 text-center text-slate-400">No documents found.</td></tr>
            ) : (
              filtered.map((d) => (
                <tr key={d.id} className={`border-b border-slate-100 ${getRowClass(d.expiry_status)}`}>
                  <td className="p-3 font-semibold text-slate-900">
                    {d.document_name}
                    <div className="text-[10px] text-slate-400 font-normal">{d.file_name}</div>
                  </td>
                  <td className="p-3 text-slate-600">{d.document_category}</td>
                  <td className="p-3 font-mono">{d.document_number || '—'}</td>
                  <td className="p-3">
                    {d.expiry_date || '—'}
                  </td>
                  <td className="p-3 font-medium">
                    {d.remaining_period_label || '—'}
                  </td>
                  <td className="p-3">
                    {d.expiry_status === 'EXPIRED' && <span className="px-2 py-0.5 rounded bg-red-700 text-white text-[10px] font-bold">EXPIRED</span>}
                    {d.expiry_status === 'CRITICAL_1M' && <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">1-MONTH CRITICAL</span>}
                    {d.expiry_status === 'WARNING_3M' && <span className="px-2 py-0.5 rounded bg-orange-500 text-white text-[10px] font-bold">3-MONTH WARNING</span>}
                    {d.expiry_status === 'WARNING_6M' && <span className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold">6-MONTH WARNING</span>}
                    {d.expiry_status === 'OK' && <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">VALID</span>}
                    {(!d.expiry_status || d.expiry_status === 'NOT_SET' || d.expiry_status === 'NONE') && (
                      <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 text-[10px] font-bold">NO EXPIRY DATE</span>
                    )}
                  </td>
                  <td className="p-3 font-mono">v{d.version}</td>
                  <td className="p-3 text-slate-600">{d.uploaded_by}</td>
                  <td className="p-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await axios.get(`/api/v1/organization/documents/${d.id}/download?inline=true`, { responseType: 'blob' });
                          const url = URL.createObjectURL(res.data);
                          window.open(url, '_blank', 'noopener,noreferrer');
                        } catch (err: any) {
                          setError(err?.response?.data?.detail || 'Failed to preview document.');
                        }
                      }}
                      className="text-indigo-600 hover:underline font-bold"
                    >
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await axios.get(`/api/v1/organization/documents/${d.id}/download`, { responseType: 'blob' });
                          const url = URL.createObjectURL(res.data);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = d.file_name;
                          document.body.appendChild(a);
                          a.click();
                          a.remove();
                          URL.revokeObjectURL(url);
                        } catch (err: any) {
                          setError(err?.response?.data?.detail || 'Failed to download document.');
                        }
                      }}
                      className="text-blue-600 hover:underline font-bold"
                    >
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRenewDoc(d);
                        setRenewExpiry(d.expiry_date || '');
                        setRenewFile(null);
                      }}
                      className="text-amber-700 hover:underline font-bold"
                    >
                      Renew
                    </button>
                    {!d.is_archived ? (
                      <button
                        onClick={async () => {
                          if (!window.confirm(`Archive "${d.document_name}"?`)) return;
                          await axios.post(`/api/v1/organization/documents/${d.id}/archive`);
                          setSuccessMsg(`"${d.document_name}" archived.`);
                          loadDocs();
                        }}
                        className="text-slate-600 hover:underline font-bold"
                      >
                        Archive
                      </button>
                    ) : (
                      <button
                        onClick={async () => {
                          if (!window.confirm(`Restore "${d.document_name}" to Active Documents?`)) return;
                          await axios.post(`/api/v1/organization/documents/${d.id}/unarchive`);
                          setSuccessMsg(`"${d.document_name}" restored to Active Documents.`);
                          loadDocs();
                        }}
                        className="text-emerald-600 hover:underline font-bold"
                      >
                        Restore
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>

      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleUpload} className="bg-white rounded-xl max-w-lg w-full p-5 space-y-3 shadow-2xl text-xs max-h-[85vh] overflow-y-auto">
            <h3 className="font-bold text-slate-900 text-sm">Upload Organization Document</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Document Name *</label>
                <input required value={form.document_name || ''} onChange={(e) => setForm({ ...form, document_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
              <div>
                <label className="block font-bold mb-1">Category *</label>
                <select value={form.document_category} onChange={(e) => setForm({ ...form, document_category: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
              <div>
                <label className="block font-bold mb-1">Document Type</label>
                <input placeholder="Certificate / Agreement" value={form.document_type || ''} onChange={(e) => setForm({ ...form, document_type: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
              <div>
                <label className="block font-bold mb-1">Document Number</label>
                <input value={form.document_number || ''} onChange={(e) => setForm({ ...form, document_number: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
                {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
              <div>
                <label className="block font-bold mb-1">Issue Date</label>
                <input type="date" value={form.issue_date || ''} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
              <div>
                <label className="block font-bold mb-1">Expiry Date</label>
                <input type="date" value={form.expiry_date || ''} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
              <div>
                <label className="block font-bold mb-1">Issuing Authority</label>
                <input value={form.issuing_authority || ''} onChange={(e) => setForm({ ...form, issuing_authority: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
              <div>
                <label className="block font-bold mb-1">Visibility</label>
                <select value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                  <option value="Internal">Internal</option>
                  <option value="Restricted">Restricted (Department/Admin)</option>
                  <option value="Public">Public</option>
                </select>
                {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
              {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
            <div>
              <label className="block font-bold mb-1">Related Department</label>
              <input value={form.department || ''} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
            <div>
              <label className="block font-bold mb-1">Description</label>
              <textarea rows={2} value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
            <div>
              <label className="block font-bold mb-1">File Upload * (PDF, DOC, DOCX, XLS, XLSX, PNG, JPG)</label>
              <input type="file" required accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
              {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setUploadOpen(false)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Uploading...' : 'Upload Document'}
              </button>
              {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
          </form>
          {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
      )}
      {renewDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setError(null);
              try {
                const fd = new FormData();
                if (renewExpiry) fd.append('expiry_date', renewExpiry);
                if (renewFile) fd.append('file', renewFile);
                await axios.post(`/api/v1/organization/documents/${renewDoc.id}/renew`, fd);
                setSuccessMsg(`"${renewDoc.document_name}" renewed.`);
                setRenewDoc(null);
                loadDocs();
              } catch (err: any) {
                setError(err?.response?.data?.detail || 'Failed to renew document.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">Renew Document — {renewDoc.document_name}</h3>
            <div>
              <label className="block font-bold mb-1">New Expiry Date *</label>
              <input type="date" required value={renewExpiry} onChange={(e) => setRenewExpiry(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Replacement File (optional)</label>
              <input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" onChange={(e) => setRenewFile(e.target.files?.[0] || null)} className="w-full border rounded-lg px-3 py-1.5" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setRenewDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Renewing...' : 'Confirm Renewal'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default DocumentsView;
