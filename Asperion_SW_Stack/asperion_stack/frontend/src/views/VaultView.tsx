import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { downloadWithAuth } from '../utils/authenticatedDownload.ts';
import { useAuth } from '../context/AuthContext.tsx';

interface UnifiedDoc {
  id: number;
  document_code: string;
  title: string;
  description: string;
  category_id: string;
  subcategory: string;
  tags: string;
  version: string;
  visibility: string;
  status: string;
  filename: string;
  file_type: string;
  file_size_kb: number;
  owner_uid: string;
  owner_name: string;
  modified_by: string;
  is_system: boolean;
  source: string;
  created_at: string | null;
  updated_at: string | null;
  download_url: string;
}

interface VaultCategory {
  category_id: string;
  category_name: string;
  icon: string;
  document_count: number;
}

interface ManagedCategory {
  category_id: string;
  name: string;
  description: string;
  icon: string;
  subcategories: string[];
  sort_order: number;
  document_count: number;
}

export const VaultView: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = ['DIRECTOR', 'SUPER_ADMIN', 'ADMIN'].includes((user?.role || '').toUpperCase());

  const [docs, setDocs] = useState<UnifiedDoc[]>([]);
  const [sysCategories, setSysCategories] = useState<VaultCategory[]>([]);
  const [managedCats, setManagedCats] = useState<ManagedCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters & Pagination
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedFormat, setSelectedFormat] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('Active');
  const [sortBy, setSortBy] = useState<'updated' | 'title' | 'category'>('updated');
  const [page, setPage] = useState(1);
  const pageSize = 25;

  // Selection & Row Menu
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);

  // Modals
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showCatModal, setShowCatModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState<UnifiedDoc | null>(null);
  const [replaceDoc, setReplaceDoc] = useState<UnifiedDoc | null>(null);
  const [replaceFile, setReplaceFile] = useState<File | null>(null);
  const [replaceVersion, setReplaceVersion] = useState('');
  const [historyDoc, setHistoryDoc] = useState<{ title: string; versions: any[] } | null>(null);

  // Upload Form
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploadCat, setUploadCat] = useState('company_os');
  const [uploadSubcat, setUploadSubcat] = useState('');
  const [uploadTags, setUploadTags] = useState('');
  const [uploadVersion, setUploadVersion] = useState('1.0');
  const [uploadVisibility, setUploadVisibility] = useState('ALL_EMPLOYEES');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Category Form
  const [newCatId, setNewCatId] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const notify = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [docsRes, sysCatRes, mCatRes] = await Promise.all([
        axios.get('/api/v1/vault/managed-documents', { params: { status: 'ALL' } }),
        axios.get('/api/v1/vault/categories').catch(() => ({ data: [] })),
        axios.get('/api/v1/vault/managed-categories').catch(() => ({ data: [] })),
      ]);
      setDocs(Array.isArray(docsRes.data) ? docsRes.data : []);
      setSysCategories(Array.isArray(sysCatRes.data) ? sysCatRes.data : []);
      setManagedCats(Array.isArray(mCatRes.data) ? mCatRes.data : []);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load Document Vault.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const allCategories = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    sysCategories.forEach((c) => map.set(c.category_id, { id: c.category_id, name: c.category_name }));
    managedCats.forEach((c) => map.set(c.category_id, { id: c.category_id, name: c.name }));
    return Array.from(map.values());
  }, [sysCategories, managedCats]);

  const filteredDocs = useMemo(() => {
    let list = docs.filter((d) => {
      if (selectedStatus !== 'ALL' && d.status !== selectedStatus) return false;
      if (selectedCategory !== 'ALL' && d.category_id !== selectedCategory) return false;
      if (selectedFormat !== 'ALL' && d.file_type.toUpperCase() !== selectedFormat) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        return (
          d.title.toLowerCase().includes(q) ||
          d.filename.toLowerCase().includes(q) ||
          d.document_code.toLowerCase().includes(q)
        );
      }
      return true;
    });
    list = [...list].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'category') return a.category_id.localeCompare(b.category_id);
      return (b.updated_at || '').localeCompare(a.updated_at || '');
    });
    return list;
  }, [docs, selectedStatus, selectedCategory, selectedFormat, searchTerm, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredDocs.length / pageSize));
  const pagedDocs = filteredDocs.slice((page - 1) * pageSize, page * pageSize);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile || !uploadTitle.trim() || submitting) return;
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('file', uploadFile);
      fd.append('title', uploadTitle.trim());
      fd.append('description', uploadDesc);
      fd.append('category_id', uploadCat);
      fd.append('subcategory', uploadSubcat);
      fd.append('tags', uploadTags);
      fd.append('version', uploadVersion);
      fd.append('visibility', uploadVisibility);
      await axios.post('/api/v1/vault/documents/upload', fd);
      setShowUploadModal(false);
      setUploadTitle('');
      setUploadDesc('');
      setUploadFile(null);
      notify('ok', 'Document uploaded and published to the unified repository.');
      loadData();
    } catch (err: any) {
      notify('err', err?.response?.data?.detail || 'Upload failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatId.trim() || !newCatName.trim() || submitting) return;
    setSubmitting(true);
    try {
      await axios.post('/api/v1/vault/categories', {
        category_id: newCatId.trim(),
        name: newCatName.trim(),
        description: newCatDesc,
      });
      setNewCatId('');
      setNewCatName('');
      setNewCatDesc('');
      notify('ok', 'Category created.');
      loadData();
    } catch (err: any) {
      notify('err', err?.response?.data?.detail || 'Failed to create category.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <i className="fa-solid fa-folder-tree text-amber-500" /> Enterprise Knowledge &amp; Document Vault
          </h2>
          <p className="text-sm text-slate-500">
            Unified repository for system templates, policies, SOPs, and organization documents.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-3 py-1 bg-amber-100 text-amber-800 font-bold text-xs rounded-full border border-amber-200">
            {docs.length} Unified Documents
          </span>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowCatModal(true)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg shadow-sm"
            >
              <i className="fa-solid fa-tags mr-1" /> Manage Categories
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowUploadModal(true)}
            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold rounded-lg shadow-sm"
          >
            <i className="fa-solid fa-plus mr-1" /> Add Document
          </button>
        </div>
      </div>

      {toast && (
        <div className={`p-3 rounded-lg text-xs font-medium border ${toast.type === 'ok' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-rose-50 text-rose-700 border-rose-200'}`}>
          {toast.text}
        </div>
      )}
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs">{error}</div>
      )}

      {/* Search, Filters & Bulk Actions */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <div className="relative w-full md:w-80">
            <i className="fa-solid fa-magnifying-glass absolute left-3 top-2.5 text-slate-400 text-xs" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
              placeholder="Search title, code, or filename..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={selectedCategory}
              onChange={(e) => { setSelectedCategory(e.target.value); setPage(1); }}
              className="border rounded-lg px-2.5 py-1.5 bg-white"
            >
              <option value="ALL">All Categories</option>
              {allCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={selectedFormat}
              onChange={(e) => { setSelectedFormat(e.target.value); setPage(1); }}
              className="border rounded-lg px-2.5 py-1.5 bg-white"
            >
              <option value="ALL">All Formats</option>
              <option value="PDF">PDF</option>
              <option value="DOCX">DOCX</option>
              <option value="XLSX">XLSX</option>
              <option value="TXT">TXT</option>
            </select>
            <select
              value={selectedStatus}
              onChange={(e) => { setSelectedStatus(e.target.value); setPage(1); }}
              className="border rounded-lg px-2.5 py-1.5 bg-white"
            >
              <option value="Active">Active</option>
              <option value="Archived">Archived</option>
              <option value="ALL">All Statuses</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="border rounded-lg px-2.5 py-1.5 bg-white"
            >
              <option value="updated">Sort: Updated</option>
              <option value="title">Sort: Name</option>
              <option value="category">Sort: Category</option>
            </select>
          </div>
        </div>

        {isAdmin && selectedIds.length > 0 && (
          <div className="flex items-center gap-2 pt-2 border-t text-xs">
            <span className="font-semibold text-slate-700">{selectedIds.length} selected</span>
            <button
              type="button"
              onClick={async () => {
                await axios.post('/api/v1/vault/documents/bulk-archive', { document_ids: selectedIds });
                setSelectedIds([]);
                notify('ok', 'Selected documents archived.');
                loadData();
              }}
              className="px-2.5 py-1 bg-slate-800 text-white rounded"
            >
              Bulk Archive
            </button>
          </div>
        )}
      </div>

      {/* Unified Repository Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-visible">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-500 border-b">
                <th className="p-3 w-8">
                  <input
                    type="checkbox"
                    checked={pagedDocs.length > 0 && pagedDocs.every((d) => selectedIds.includes(d.id))}
                    onChange={(e) => setSelectedIds(e.target.checked ? pagedDocs.map((d) => d.id) : [])}
                  />
                </th>
                <th className="p-3 font-semibold">Document Name</th>
                <th className="p-3 font-semibold">Code</th>
                <th className="p-3 font-semibold">Category</th>
                <th className="p-3 font-semibold">Format</th>
                <th className="p-3 font-semibold">Version</th>
                <th className="p-3 font-semibold">Owner</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={9} className="p-8 text-center text-slate-400">Loading unified repository...</td></tr>
              ) : pagedDocs.length === 0 ? (
                <tr><td colSpan={9} className="p-8 text-center text-slate-400">No documents match the selected filters.</td></tr>
              ) : (
                pagedDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50">
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(doc.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, doc.id] : prev.filter((id) => id !== doc.id)
                          )
                        }
                      />
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-slate-900">{doc.title}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-mono text-[11px] text-slate-400">{doc.filename} ({doc.file_size_kb} KB)</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${doc.is_system ? 'bg-slate-100 text-slate-600' : 'bg-amber-50 text-amber-700'}`}>
                          {doc.source}
                        </span>
                      </div>
                    </td>
                    <td className="p-3 font-mono text-slate-600">{doc.document_code}</td>
                    <td className="p-3">{doc.category_id}</td>
                    <td className="p-3"><span className="px-2 py-0.5 bg-slate-100 rounded font-medium">{doc.file_type}</span></td>
                    <td className="p-3 font-mono">v{doc.version}</td>
                    <td className="p-3 text-slate-600">{doc.owner_name}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${doc.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                        {doc.status}
                      </span>
                    </td>
                    <td className="p-3 text-right relative">
                      <button
                        type="button"
                        onClick={() => setOpenMenuId(openMenuId === doc.id ? null : doc.id)}
                        className="px-2.5 py-1 border rounded-lg hover:bg-slate-100"
                        aria-label="Document actions"
                      >
                        <i className="fa-solid fa-ellipsis-vertical" />
                      </button>
                      {openMenuId === doc.id && (
                        <div className="absolute right-3 mt-1 w-44 bg-white border border-slate-200 rounded-lg shadow-xl z-30 py-1 text-left">
                          <button
                            type="button"
                            onClick={() => { setOpenMenuId(null); downloadWithAuth(doc.download_url, doc.filename).catch(() => {}); }}
                            className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2"
                          >
                            <i className="fa-solid fa-download text-amber-500 w-4" /> Download
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              setOpenMenuId(null);
                              const res = await axios.get(`/api/v1/vault/documents/${doc.id}`);
                              setHistoryDoc({ title: doc.title, versions: res.data.versions || [] });
                            }}
                            className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2"
                          >
                            <i className="fa-solid fa-clock-rotate-left text-slate-500 w-4" /> Version History
                          </button>
                          {(isAdmin || doc.owner_uid === (user as any)?.user_uid) && (
                            <>
                              <button
                                type="button"
                                onClick={() => { setOpenMenuId(null); setEditingDoc(doc); }}
                                className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2"
                              >
                                <i className="fa-solid fa-pen text-blue-600 w-4" /> Edit Metadata
                              </button>
                              <button
                                type="button"
                                onClick={() => { setOpenMenuId(null); setReplaceDoc(doc); setReplaceVersion(`${doc.version}.1`); }}
                                className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2"
                              >
                                <i className="fa-solid fa-file-arrow-up text-indigo-600 w-4" /> Replace File
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  setOpenMenuId(null);
                                  const ep = doc.status === 'Archived' ? 'restore' : 'archive';
                                  await axios.post(`/api/v1/vault/documents/${doc.id}/${ep}`);
                                  notify('ok', `Document ${ep}d.`);
                                  loadData();
                                }}
                                className="w-full px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2"
                              >
                                <i className="fa-solid fa-box-archive text-slate-600 w-4" /> {doc.status === 'Archived' ? 'Restore' : 'Archive'}
                              </button>
                            </>
                          )}
                          {isAdmin && !doc.is_system && (
                            <button
                              type="button"
                              onClick={async () => {
                                setOpenMenuId(null);
                                if (!window.confirm(`Permanently delete "${doc.title}"?`)) return;
                                await axios.delete(`/api/v1/vault/documents/${doc.id}`);
                                notify('ok', `Deleted "${doc.title}".`);
                                loadData();
                              }}
                              className="w-full px-3 py-1.5 hover:bg-rose-50 text-rose-600 flex items-center gap-2"
                            >
                              <i className="fa-solid fa-trash w-4" /> Delete
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <div className="p-3 border-t bg-slate-50 flex justify-between items-center text-xs text-slate-600">
          <span>Showing {pagedDocs.length} of {filteredDocs.length} documents (Page {page} of {totalPages})</span>
          <div className="flex gap-1.5">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-2.5 py-1 border rounded bg-white disabled:opacity-40">Prev</button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-2.5 py-1 border rounded bg-white disabled:opacity-40">Next</button>
          </div>
        </div>
      </div>

      {/* Professional Add Document Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleUpload} className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-lg font-bold text-slate-900">Add Document to Unified Vault</h3>
              <button type="button" onClick={() => setShowUploadModal(false)} className="text-slate-400 hover:text-slate-700 text-lg">×</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700">Document Title *</label>
                <input required type="text" value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Category *</label>
                <select value={uploadCat} onChange={(e) => setUploadCat(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2">
                  {allCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="font-semibold text-slate-700">Subcategory</label>
                <input type="text" value={uploadSubcat} onChange={(e) => setUploadSubcat(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Version</label>
                <input type="text" value={uploadVersion} onChange={(e) => setUploadVersion(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" />
              </div>
              <div className="md:col-span-2">
                <label className="font-semibold text-slate-700">Description</label>
                <textarea rows={2} value={uploadDesc} onChange={(e) => setUploadDesc(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Tags (comma-separated)</label>
                <input type="text" value={uploadTags} onChange={(e) => setUploadTags(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2" />
              </div>
              {isAdmin && (
                <div>
                  <label className="font-semibold text-slate-700">Access Control</label>
                  <select value={uploadVisibility} onChange={(e) => setUploadVisibility(e.target.value)} className="mt-1 w-full border rounded-lg px-3 py-2">
                    <option value="ALL_EMPLOYEES">All Employees</option>
                    <option value="DEPARTMENT_ONLY">Selected Departments</option>
                    <option value="ADMIN_ONLY">Directors &amp; Admins Only</option>
                    <option value="OWNER_ONLY">Owner Only</option>
                  </select>
                </div>
              )}
              <div className="md:col-span-2 border-2 border-dashed border-slate-300 rounded-xl p-4 text-center bg-slate-50">
                <input required type="file" accept=".pdf,.docx,.xlsx,.xls,.pptx,.ppt,.txt" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} className="text-xs" />
                <p className="text-[11px] text-slate-400 mt-1">Supported: PDF, DOCX, XLSX, XLS, PPTX, PPT, TXT (Max 25 MB)</p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button type="button" onClick={() => setShowUploadModal(false)} className="px-4 py-2 border rounded-lg text-xs">Cancel</button>
              <button type="submit" disabled={submitting} className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-semibold disabled:opacity-50">
                {submitting ? 'Uploading...' : 'Upload & Publish'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editingDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs">
            <h3 className="font-bold text-slate-900 text-sm">Edit Metadata ({editingDoc.document_code})</h3>
            <input type="text" value={editingDoc.title} onChange={(e) => setEditingDoc({ ...editingDoc, title: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
            <textarea value={editingDoc.description || ''} onChange={(e) => setEditingDoc({ ...editingDoc, description: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
            <select value={editingDoc.category_id} onChange={(e) => setEditingDoc({ ...editingDoc, category_id: e.target.value })} className="w-full border rounded-lg px-3 py-2">
              {allCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  await axios.patch(`/api/v1/vault/documents/${editingDoc.id}`, {
                    title: editingDoc.title,
                    description: editingDoc.description,
                    category_id: editingDoc.category_id,
                  });
                  setEditingDoc(null);
                  notify('ok', 'Metadata updated.');
                  loadData();
                }}
                className="px-3 py-1.5 bg-blue-600 text-white rounded-lg font-semibold"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Replace File Modal */}
      {replaceDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs">
            <h3 className="font-bold text-slate-900 text-sm">Replace File ({replaceDoc.title})</h3>
            <input type="text" placeholder="New Version (e.g. 2.0)" value={replaceVersion} onChange={(e) => setReplaceVersion(e.target.value)} className="w-full border rounded-lg px-3 py-2" />
            <input type="file" accept=".pdf,.docx,.xlsx,.xls,.pptx,.ppt,.txt" onChange={(e) => setReplaceFile(e.target.files?.[0] || null)} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReplaceDoc(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  if (!replaceFile) return;
                  const fd = new FormData();
                  fd.append('file', replaceFile);
                  fd.append('version', replaceVersion);
                  await axios.post(`/api/v1/vault/documents/${replaceDoc.id}/replace`, fd);
                  setReplaceDoc(null);
                  setReplaceFile(null);
                  notify('ok', 'File replaced and version history updated.');
                  loadData();
                }}
                className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg font-semibold"
              >
                Replace File
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {historyDoc && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-slate-900 text-sm">Version History: {historyDoc.title}</h3>
              <button type="button" onClick={() => setHistoryDoc(null)} className="text-slate-400">×</button>
            </div>
            <div className="divide-y max-h-60 overflow-y-auto">
              {historyDoc.versions.length === 0 ? (
                <p className="py-4 text-slate-400 text-center">Initial system version (v1.0)</p>
              ) : (
                historyDoc.versions.map((v) => (
                  <div key={v.id} className="py-2">
                    <div className="font-semibold">v{v.version} — {v.filename}</div>
                    <div className="text-slate-400">Modified by {v.modified_by} • {v.file_size_kb} KB</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Manage Categories Modal */}
      {showCatModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl text-xs max-h-[88vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Manage Vault Categories</h3>
                <p className="text-slate-500 text-[11px]">Create custom categories, edit metadata, or organize document counts.</p>
              </div>
              <button type="button" onClick={() => setShowCatModal(false)} className="text-slate-400 hover:text-slate-700 text-lg">×</button>
            </div>
            <form onSubmit={handleCreateCategory} className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
              <div className="font-semibold text-slate-700">Create New Category</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input required type="text" placeholder="Category ID (e.g. compliance_sops)" value={newCatId} onChange={(e) => setNewCatId(e.target.value)} className="border rounded-lg px-3 py-2 bg-white" />
                <input required type="text" placeholder="Category Name (e.g. Compliance SOPs)" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} className="border rounded-lg px-3 py-2 bg-white" />
              </div>
              <div className="flex gap-2">
                <input type="text" placeholder="Description (optional)" value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} className="flex-1 border rounded-lg px-3 py-2 bg-white" />
                <button type="submit" disabled={submitting} className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg font-semibold disabled:opacity-50">
                  + Add Category
                </button>
              </div>
            </form>
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-700">Custom Categories ({managedCats.length})</div>
              <div className="max-h-44 overflow-y-auto divide-y border rounded-xl">
                {managedCats.length === 0 ? (
                  <div className="p-4 text-center text-slate-400">No custom categories created yet.</div>
                ) : (
                  managedCats.map((c) => (
                    <div key={c.category_id} className="p-3 flex justify-between items-center hover:bg-slate-50">
                      <div>
                        <span className="font-semibold text-slate-900">{c.name}</span>{' '}
                        <span className="font-mono text-slate-400">({c.category_id})</span>
                        <span className="ml-2 px-2 py-0.5 bg-amber-50 text-amber-700 rounded-full text-[10px] font-semibold">{c.document_count} docs</span>
                        {c.description && <div className="text-slate-500 mt-0.5">{c.description}</div>}
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await axios.delete(`/api/v1/vault/categories/${c.category_id}?archive_docs=true`);
                            notify('ok', `Category "${c.name}" deleted.`);
                            loadData();
                          } catch (err: any) {
                            notify('err', err?.response?.data?.detail || 'Delete failed.');
                          }
                        }}
                        className="px-2.5 py-1 text-rose-600 hover:bg-rose-50 rounded font-semibold"
                      >
                        Delete
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-700">System Categories ({sysCategories.length})</div>
              <div className="max-h-44 overflow-y-auto divide-y border rounded-xl bg-slate-50/50">
                {sysCategories.map((c) => (
                  <div key={c.category_id} className="p-2.5 flex justify-between items-center">
                    <div>
                      <span className="font-semibold text-slate-800">{c.category_name}</span>{' '}
                      <span className="font-mono text-slate-400">({c.category_id})</span>
                    </div>
                    <span className="px-2 py-0.5 bg-slate-200 text-slate-700 rounded-full text-[10px] font-semibold">{c.document_count} docs</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default VaultView;
