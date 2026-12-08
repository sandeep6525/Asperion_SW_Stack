import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { downloadWithAuth } from '../utils/authenticatedDownload.ts';

interface VaultCategory {
  category_id: string;
  category_name: string;
  icon: string;
  document_count: number;
}

interface VaultDocument {
  category_id: string;
  category_name: string;
  filename: string;
  file_type: string;
  file_size_kb: number;
  relative_path: string;
  download_url: string;
}

interface VaultStats {
  total_documents: number;
}

export const VaultView: React.FC = () => {
  const [categories, setCategories] = useState<VaultCategory[]>([]);
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [totalDocs, setTotalDocs] = useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [selectedFormat, setSelectedFormat] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [catRes, docRes, statRes] = await Promise.all([
        axios.get<VaultCategory[]>('/api/v1/vault/categories'),
        axios.get<VaultDocument[]>('/api/v1/vault/documents'),
        axios.get<VaultStats>('/api/v1/vault/stats'),
      ]);
      setCategories(Array.isArray(catRes.data) ? catRes.data : []);
      setDocuments(Array.isArray(docRes.data) ? docRes.data : []);
      setTotalDocs(statRes.data?.total_documents ?? null);
    } catch (err: any) {
      console.error('Error loading vault:', err);
      setError(err?.response?.data?.detail || 'Failed to load Document Vault.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredDocs = documents.filter((doc) => {
    if (selectedCategory && doc.category_id !== selectedCategory) return false;
    if (selectedFormat && doc.file_type.toLowerCase() !== selectedFormat.toLowerCase()) return false;
    if (searchTerm.trim()) {
      const term = searchTerm.trim().toLowerCase();
      return (
        doc.filename.toLowerCase().includes(term) ||
        doc.category_name.toLowerCase().includes(term) ||
        doc.relative_path.toLowerCase().includes(term)
      );
    }
    return true;
  });

  return (
    <div className="w-full">
      <section id="view-vault" className="module-view space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <i className="fa-solid fa-folder-tree text-amber-500" /> Enterprise Knowledge &amp; Document Vault
            </h2>
            <p className="text-sm text-slate-500">
              260+ authentic operational handbooks, SOPs, legal templates, founder strategy packs, and 65+ HR letter templates.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 bg-amber-100 text-amber-800 font-bold text-xs rounded-full border border-amber-200">
              {totalDocs !== null ? `${totalDocs} Enterprise Documents Indexed` : '260+ Documents Indexed'}
            </span>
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

        {/* Category Filters & Search */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
            <div className="relative w-full md:w-96">
              <i className="fa-solid fa-magnifying-glass absolute left-3 top-3 text-slate-400 text-sm" />
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                type="text"
                placeholder="Search templates, SOPs, policies, letters..."
                className="w-full pl-9 pr-4 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">Filter Format:</span>
              {[
                { label: 'All', val: '' },
                { label: 'DOCX', val: 'docx' },
                { label: 'PDF', val: 'pdf' },
                { label: 'XLSX', val: 'xlsx' },
              ].map((fmt) => (
                <button
                  key={fmt.label}
                  onClick={() => setSelectedFormat(fmt.val)}
                  className={`px-2.5 py-1 rounded font-medium transition ${selectedFormat === fmt.val
                    ? 'bg-slate-800 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <button
              onClick={() => setSelectedCategory('')}
              className={`px-3 py-1.5 rounded-lg border font-medium transition ${selectedCategory === ''
                ? 'bg-amber-500 text-white border-amber-500'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
            >
              <i className="fa-solid fa-layer-group mr-1" /> All Categories ({documents.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.category_id}
                onClick={() => setSelectedCategory(cat.category_id)}
                className={`px-3 py-1.5 rounded-lg border font-medium transition ${selectedCategory === cat.category_id
                  ? 'bg-amber-500 text-white border-amber-500'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
              >
                <i className={`fa-solid ${cat.icon} mr-1`} /> {cat.category_name} ({cat.document_count})
              </button>
            ))}
          </div>
        </div>

        {/* Documents Table */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <i className="fa-solid fa-file-lines text-blue-600" /> Corporate Documents &amp; Template Repository
            </h3>
            <span className="text-xs text-slate-500">
              Showing {filteredDocs.length} of {documents.length} documents
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                <tr>
                  <th className="p-3">Category</th>
                  <th className="p-3">Document Title / File Name</th>
                  <th className="p-3">Format</th>
                  <th className="p-3">File Size</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400 text-xs">
                      <i className="fa-solid fa-spinner fa-spin mr-2" /> Indexing Enterprise Document Vault...
                    </td>
                  </tr>
                ) : filteredDocs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-400 text-xs">
                      <i className="fa-solid fa-folder-open text-3xl mb-2 block" />
                      No documents found matching your filter criteria.
                    </td>
                  </tr>
                ) : (
                  filteredDocs.map((doc) => {
                    const typeBadgeClass =
                      doc.file_type === 'DOCX'
                        ? 'bg-blue-100 text-blue-800 font-bold'
                        : doc.file_type === 'PDF'
                          ? 'bg-red-100 text-red-800 font-bold'
                          : doc.file_type === 'XLSX'
                            ? 'bg-emerald-100 text-emerald-800 font-bold'
                            : 'bg-slate-100 text-slate-700';

                    const typeIcon =
                      doc.file_type === 'DOCX'
                        ? 'fa-file-word text-blue-600'
                        : doc.file_type === 'PDF'
                          ? 'fa-file-pdf text-red-600'
                          : doc.file_type === 'XLSX'
                            ? 'fa-file-excel text-emerald-600'
                            : 'fa-file text-slate-500';

                    const cleanTitle = doc.filename.replace(/\.(docx|pdf|xlsx|txt)$/i, '').replace(/_/g, ' ');

                    return (
                      <tr key={doc.relative_path} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                        <td className="p-3">
                          <span className="px-2 py-1 rounded bg-slate-100 text-slate-700 font-medium">
                            {doc.category_name}
                          </span>
                        </td>
                        <td className="p-3 font-medium text-slate-800">
                          <div className="flex items-center gap-2">
                            <i className={`fa-solid ${typeIcon} text-base`} />
                            <div>
                              <span className="text-sm font-semibold text-slate-900">{cleanTitle}</span>
                              <div className="font-mono text-xs text-slate-400">{doc.relative_path}</div>
                            </div>
                          </div>
                        </td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-xs ${typeBadgeClass}`}>{doc.file_type}</span>
                        </td>
                        <td className="p-3 font-mono text-slate-500">{doc.file_size_kb} KB</td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => downloadWithAuth(doc.download_url, doc.filename).catch(() => {})}
                            className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white font-medium rounded-lg transition inline-flex items-center gap-1.5 shadow-sm"
                          >
                            <i className="fa-solid fa-download" /> Download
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
      </section>
    </div>
  );
};

export default VaultView;
