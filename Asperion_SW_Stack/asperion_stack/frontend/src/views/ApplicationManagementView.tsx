import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

interface SubmenuItem {
  id: number;
  application_id: number;
  submenu_code: string;
  submenu_name: string;
  route_path: string;
  icon: string;
  display_order: number;
  description?: string;
  required_permission?: string;
  status: 'Active' | 'Inactive';
}

interface RegisteredApp {
  id: number;
  app_code: string;
  app_name: string;
  description: string;
  icon: string;
  category: string;
  route_path: string;
  display_order: number;
  status: 'Active' | 'Inactive';
  logo_url?: string;
  department?: string;
  owner?: string;
  version?: string;
  docs_url?: string;
  submenus: SubmenuItem[];
}

export const ApplicationManagementView: React.FC = () => {
  const [apps, setApps] = useState<RegisteredApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Active' | 'Inactive'>('ALL');

  const [appModalOpen, setAppModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState<RegisteredApp | null>(null);
  const [appForm, setAppForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [submenuApp, setSubmenuApp] = useState<RegisteredApp | null>(null);
  const [subForm, setSubForm] = useState<Record<string, string>>({});

  const loadApps = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get<RegisteredApp[]>('/api/v1/organization/applications');
      setApps(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApps();
  }, [loadApps]);

  const filtered = apps.filter((a) => {
    const matchSearch =
      a.app_name.toLowerCase().includes(search.toLowerCase()) ||
      a.app_code.toLowerCase().includes(search.toLowerCase()) ||
      a.category.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === 'ALL' || a.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const handleSaveApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      if (editingApp) {
        await axios.patch(`/api/v1/organization/applications/${editingApp.id}`, {
          ...appForm,
          display_order: Number(appForm.display_order || 100),
        });
      } else {
        await axios.post('/api/v1/organization/applications', {
          ...appForm,
          display_order: Number(appForm.display_order || 100),
        });
      }
      setAppModalOpen(false);
      setEditingApp(null);
      setAppForm({});
      loadApps();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to save application.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleApp = async (appId: number) => {
    try {
      await axios.post(`/api/v1/organization/applications/${appId}/toggle-status`);
      loadApps();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to toggle status.');
    }
  };

  const handleAddSubmenu = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submenuApp || saving) return;
    setSaving(true);
    setError(null);
    try {
      await axios.post(`/api/v1/organization/applications/${submenuApp.id}/submenus`, {
        ...subForm,
        display_order: Number(subForm.display_order || 10),
      });
      setSubForm({});
      await loadApps();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to add submenu.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Application Management</h2>
          <p className="text-sm text-slate-500">
            Register dynamic applications, configure routes, and manage nested submenus.
          </p>
        </div>
        <button
          onClick={() => {
            setEditingApp(null);
            setAppForm({ icon: 'fa-cubes', category: 'Operations', display_order: '100', status: 'Active' });
            setAppModalOpen(true);
          }}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
        >
          <i className="fa-solid fa-plus" /> Add Application
        </button>
      </div>

      {error && <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs">{error}</div>}

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap gap-3 items-center justify-between text-xs">
        <input
          placeholder="Search by name, code, or category..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border rounded-lg px-3 py-2 w-full sm:w-72"
        />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="border rounded-lg px-3 py-2 bg-white">
          <option value="ALL">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 uppercase border-b">
            <tr>
              <th className="p-3">Code</th>
              <th className="p-3">Application</th>
              <th className="p-3">Category</th>
              <th className="p-3">Route</th>
              <th className="p-3">Submenus</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="p-6 text-center text-slate-400">Loading applications...</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={7} className="p-6 text-center text-slate-400">No applications registered.</td></tr>
            ) : (
              filtered.map((a) => (
                <tr key={a.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="p-3 font-mono font-bold text-slate-700">{a.app_code}</td>
                  <td className="p-3 font-semibold text-slate-900">{a.app_name}</td>
                  <td className="p-3 text-slate-600">{a.category}</td>
                  <td className="p-3 font-mono text-blue-600">{a.route_path}</td>
                  <td className="p-3">{a.submenus.length}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full font-bold ${a.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                      {a.status}
                    </span>
                  </td>
                  <td className="p-3 text-right space-x-2">
                    <button
                      onClick={() => {
                        setEditingApp(a);
                        setAppForm({
                          app_code: a.app_code,
                          app_name: a.app_name,
                          description: a.description,
                          icon: a.icon,
                          category: a.category,
                          route_path: a.route_path,
                          display_order: String(a.display_order),
                          status: a.status,
                          department: a.department || '',
                          owner: a.owner || '',
                          version: a.version || '',
                          docs_url: a.docs_url || '',
                        });
                        setAppModalOpen(true);
                      }}
                      className="text-blue-600 hover:underline font-bold"
                    >
                      Edit
                    </button>
                    <button onClick={() => setSubmenuApp(a)} className="text-indigo-600 hover:underline font-bold">
                      Submenus
                    </button>
                    <button onClick={() => handleToggleApp(a.id)} className="text-slate-600 hover:underline font-bold">
                      {a.status === 'Active' ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {appModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveApp} className="bg-white rounded-xl max-w-lg w-full p-5 space-y-3 shadow-2xl text-xs max-h-[85vh] overflow-y-auto">
            <h3 className="font-bold text-slate-900 text-sm">{editingApp ? 'Edit Application' : 'Add Application'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Application Name *</label>
                <input required value={appForm.app_name || ''} onChange={(e) => setAppForm({ ...appForm, app_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </div>
              <div>
                <label className="block font-bold mb-1">Application Code *</label>
                <input required disabled={!!editingApp} value={appForm.app_code || ''} onChange={(e) => setAppForm({ ...appForm, app_code: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-bold mb-1">Route / URL Path *</label>
                <input required placeholder="/custom-app" value={appForm.route_path || ''} onChange={(e) => setAppForm({ ...appForm, route_path: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-bold mb-1">Category *</label>
                <input required value={appForm.category || ''} onChange={(e) => setAppForm({ ...appForm, category: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </div>
              <div>
                <label className="block font-bold mb-1">Icon *</label>
                <input required value={appForm.icon || ''} onChange={(e) => setAppForm({ ...appForm, icon: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-bold mb-1">Display Order *</label>
                <input required type="number" value={appForm.display_order || '100'} onChange={(e) => setAppForm({ ...appForm, display_order: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </div>
              <div>
                <label className="block font-bold mb-1">Status *</label>
                <select value={appForm.status || 'Active'} onChange={(e) => setAppForm({ ...appForm, status: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Department</label>
                <input value={appForm.department || ''} onChange={(e) => setAppForm({ ...appForm, department: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </div>
              <div>
                <label className="block font-bold mb-1">Application Owner</label>
                <input value={appForm.owner || ''} onChange={(e) => setAppForm({ ...appForm, owner: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </div>
              <div>
                <label className="block font-bold mb-1">Version</label>
                <input value={appForm.version || ''} onChange={(e) => setAppForm({ ...appForm, version: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </div>
            </div>
            <div>
              <label className="block font-bold mb-1">Documentation URL</label>
              <input type="url" value={appForm.docs_url || ''} onChange={(e) => setAppForm({ ...appForm, docs_url: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="block font-bold mb-1">Description *</label>
              <textarea required rows={2} value={appForm.description || ''} onChange={(e) => setAppForm({ ...appForm, description: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAppModalOpen(false)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg font-bold">
                {saving ? 'Saving...' : 'Save Application'}
              </button>
            </div>
          </form>
        </div>
      )}

      {submenuApp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full p-5 space-y-4 shadow-2xl text-xs max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-slate-900 text-sm">Submenus — {submenuApp.app_name}</h3>
              <button onClick={() => setSubmenuApp(null)} className="text-slate-500 hover:text-slate-800 font-bold">Close</button>
            </div>
            <form onSubmit={handleAddSubmenu} className="grid grid-cols-2 sm:grid-cols-3 gap-2 bg-slate-50 p-3 rounded-lg border">
              <input required placeholder="Submenu Name *" value={subForm.submenu_name || ''} onChange={(e) => setSubForm({ ...subForm, submenu_name: e.target.value })} className="border rounded px-2 py-1.5" />
              <input required placeholder="Submenu Code *" value={subForm.submenu_code || ''} onChange={(e) => setSubForm({ ...subForm, submenu_code: e.target.value })} className="border rounded px-2 py-1.5 font-mono" />
              <input required placeholder="Route *" value={subForm.route_path || ''} onChange={(e) => setSubForm({ ...subForm, route_path: e.target.value })} className="border rounded px-2 py-1.5 font-mono" />
              <input placeholder="Icon (fa-circle-dot)" value={subForm.icon || ''} onChange={(e) => setSubForm({ ...subForm, icon: e.target.value })} className="border rounded px-2 py-1.5 font-mono" />
              <input type="number" placeholder="Order (10)" value={subForm.display_order || ''} onChange={(e) => setSubForm({ ...subForm, display_order: e.target.value })} className="border rounded px-2 py-1.5" />
              <button type="submit" disabled={saving} className="bg-indigo-600 text-white rounded px-3 py-1.5 font-bold">Add Submenu</button>
            </form>
            <div className="space-y-1.5">
              {(apps.find((x) => x.id === submenuApp.id)?.submenus || []).map((s) => (
                <div key={s.id} className="flex items-center justify-between border rounded-lg px-3 py-2">
                  <div>
                    <span className="font-bold text-slate-800">{s.submenu_name}</span>{' '}
                    <span className="font-mono text-slate-500">({s.submenu_code})</span> —{' '}
                    <span className="font-mono text-blue-600">{s.route_path}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full font-bold ${s.status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                    {s.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApplicationManagementView;
