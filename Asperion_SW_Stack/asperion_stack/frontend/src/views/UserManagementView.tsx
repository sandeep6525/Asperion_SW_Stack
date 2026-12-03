import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils/formatters';

interface ManagedUser {
  user_uid: string;
  email: string;
  name: string;
  role: string;
  title: string;
  department?: string | null;
  tenant_scope?: string | null;
  is_active: boolean;
  modules: string[];
  has_custom_modules: boolean;
  last_login_at?: string | null;
  created_at?: string | null;
}

interface AuditEntry {
  id: number;
  created_at: string;
  module: string;
  severity: string;
  event_type: string;
  description: string;
  actor: string;
}

export const UserManagementView: React.FC<{ onImpersonated?: (defaultMod: string) => void }> = ({ onImpersonated }) => {
  const { user: currentUser, impersonate } = useAuth();
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [availableRoles, setAvailableRoles] = useState<string[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [activeTab, setActiveTab] = useState<'users' | 'audit'>('users');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    email: '',
    name: '',
    password: '',
    role: 'EMPLOYEE',
    title: 'Software Engineer',
    department: 'Engineering',
    tenant_scope: '',
  });

  const [editTarget, setEditTarget] = useState<ManagedUser | null>(null);
  const [editRole, setEditRole] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editScope, setEditScope] = useState('');
  const [editCustomModules, setEditCustomModules] = useState('');

  const [resetTarget, setResetTarget] = useState<ManagedUser | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [uRes, aRes] = await Promise.all([
        axios.get('/api/v1/admin/users'),
        axios.get('/api/v1/admin/users/audit-logs?limit=50'),
      ]);
      setUsers(Array.isArray(uRes.data?.users) ? uRes.data.users : []);
      setAvailableRoles(Array.isArray(uRes.data?.available_roles) ? uRes.data.available_roles : []);
      setAuditLogs(Array.isArray(aRes.data) ? aRes.data : []);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to load user management directory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/admin/users', createForm);
      setCreateOpen(false);
      setCreateForm({ email: '', name: '', password: '', role: 'EMPLOYEE', title: 'Software Engineer', department: 'Engineering', tenant_scope: '' });
      showFeedback('success', 'User account created.');
      await loadAll();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to create user.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setBusy(true);
    try {
      const customMods = editCustomModules
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await axios.patch(`/api/v1/admin/users/${editTarget.user_uid}`, {
        role: editRole,
        title: editTitle,
        tenant_scope: editScope,
        custom_modules: customMods,
      });
      setEditTarget(null);
      showFeedback('success', `Updated ${editTarget.email}.`);
      await loadAll();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update user.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (u: ManagedUser) => {
    setBusy(true);
    try {
      await axios.patch(`/api/v1/admin/users/${u.user_uid}`, { is_active: !u.is_active });
      showFeedback('success', `${u.email} ${!u.is_active ? 'activated' : 'deactivated'}.`);
      await loadAll();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to change account status.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setBusy(true);
    try {
      await axios.post(`/api/v1/admin/users/${resetTarget.user_uid}/reset-password`, { new_password: newPassword });
      setResetTarget(null);
      setNewPassword('');
      showFeedback('success', `Password reset for ${resetTarget.email}.`);
      await loadAll();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Password reset failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleImpersonate = async (u: ManagedUser) => {
    setBusy(true);
    try {
      const nextUser = await impersonate(u.email, 'SuperAdmin explicit verification');
      onImpersonated?.(nextUser.default_module);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Impersonation failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="view-admin-users" className="module-view space-y-6">
      {feedback && (
        <div className={`px-4 py-3 rounded-xl text-xs font-semibold border flex items-center justify-between ${feedback.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)}><i className="fa-solid fa-xmark" /></button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-900 p-6 rounded-2xl border border-slate-800 text-white shadow-xl">
        <div>
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
            SUPERADMIN ONLY &bull; RBAC DIRECTORY
          </span>
          <h2 className="text-2xl font-black text-white mt-1.5 flex items-center gap-2.5">
            <i className="fa-solid fa-users-cog text-cyan-400" /> User, Role &amp; Access Governance
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Manage user accounts, role assignments, module permissions, password resets, and audited impersonation.
          </p>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow flex items-center gap-1.5"
        >
          <i className="fa-solid fa-user-plus" /> Create User Account
        </button>
      </div>

      <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm flex gap-1.5">
        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition ${activeTab === 'users' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
        >
          <i className="fa-solid fa-users mr-1.5" /> User Accounts ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition ${activeTab === 'audit' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
        >
          <i className="fa-solid fa-clock-rotate-left mr-1.5" /> Auth &amp; Role Audit History ({auditLogs.length})
        </button>
      </div>

      {activeTab === 'users' ? (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
              <tr>
                <th className="p-3">User</th>
                <th className="p-3">Role</th>
                <th className="p-3">Scope / Dept</th>
                <th className="p-3">Modules</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Admin Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="p-6 text-center text-slate-400">Loading users...</td></tr>
              ) : (
                users.map((u) => (
                  <tr key={u.user_uid} className="hover:bg-slate-50">
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{u.name}</div>
                      <div className="font-mono text-[10px] text-slate-500">{u.email} &bull; {u.user_uid}</div>
                    </td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 font-bold text-[10px]">{u.role}</span>
                      <div className="text-[10px] text-slate-500 mt-0.5">{u.title}</div>
                    </td>
                    <td className="p-3 text-slate-600">
                      <div>{u.department || '-'}</div>
                      <div className="font-mono text-[10px] text-slate-400">{u.tenant_scope || '-'}</div>
                    </td>
                    <td className="p-3 text-[10px] font-mono text-slate-600 max-w-[200px] truncate" title={u.modules.join(', ')}>
                      {u.modules.join(', ')}
                    </td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}`}>
                        {u.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap space-x-1">
                      <button
                        disabled={busy}
                        onClick={() => {
                          setEditTarget(u);
                          setEditRole(u.role);
                          setEditTitle(u.title);
                          setEditScope(u.tenant_scope || '');
                          setEditCustomModules(u.has_custom_modules ? u.modules.join(', ') : '');
                        }}
                        className="px-2 py-1 bg-slate-100 hover:bg-blue-100 text-slate-700 rounded text-[10px] font-bold"
                      >
                        Edit Role
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => { setResetTarget(u); setNewPassword(''); }}
                        className="px-2 py-1 bg-slate-100 hover:bg-amber-100 text-slate-700 rounded text-[10px] font-bold"
                      >
                        Reset PW
                      </button>
                      {u.email !== currentUser?.email && (
                        <>
                          <button
                            disabled={busy}
                            onClick={() => handleToggleActive(u)}
                            className="px-2 py-1 bg-slate-100 hover:bg-rose-100 text-slate-700 rounded text-[10px] font-bold"
                          >
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                          {u.is_active && (
                            <button
                              disabled={busy}
                              onClick={() => handleImpersonate(u)}
                              className="px-2 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded text-[10px] font-bold"
                            >
                              Impersonate
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 space-y-2 max-h-[480px] overflow-y-auto text-xs">
          {auditLogs.map((a) => (
            <div key={a.id} className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <span className="font-bold text-slate-800">{a.actor}</span>{' '}
                <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[10px]">{a.event_type}</span>{' '}
                <span className="text-slate-600">{a.description}</span>
              </div>
              <span className="text-slate-400 font-mono text-[10px]">{formatDate(a.created_at)}</span>
            </div>
          ))}
        </div>
      )}

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleCreateUser} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Create User Account</h3>
              <button type="button" onClick={() => setCreateOpen(false)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div><label className="block font-bold mb-1">Full Name *</label><input required value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Corporate Email *</label><input required type="email" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Password (min 8 chars) *</label><input required minLength={8} type="password" value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">Role *</label>
                  <select value={createForm.role} onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    {(availableRoles.length ? availableRoles : ['DIRECTOR', 'FINANCE_HEAD', 'HR_HEAD', 'DELIVERY_HEAD', 'SOC_LEAD', 'EMPLOYEE', 'CLIENT', 'VENDOR']).map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div><label className="block font-bold mb-1">Tenant / Emp Scope</label><input value={createForm.tenant_scope} onChange={(e) => setCreateForm({ ...createForm, tenant_scope: e.target.value })} placeholder="e.g. ADT-EMP-002" className="w-full px-3 py-2 border rounded-lg" /></div>
              </div>
              <div><label className="block font-bold mb-1">Designation / Title</label><input value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">Create User</button>
            </div>
          </form>
        </div>
      )}

      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleSaveEdit} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Edit Role &amp; Permissions &mdash; {editTarget.email}</h3>
              <button type="button" onClick={() => setEditTarget(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Assigned Role</label>
                <select value={editRole} onChange={(e) => setEditRole(e.target.value)} className="w-full px-3 py-2 border rounded-lg">
                  {availableRoles.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div><label className="block font-bold mb-1">Title / Designation</label><input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Tenant Scope</label><input value={editScope} onChange={(e) => setEditScope(e.target.value)} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Custom Module Override (comma-separated, blank = role default)</label><input value={editCustomModules} onChange={(e) => setEditCustomModules(e.target.value)} placeholder="dashboard, finance, analytics" className="w-full px-3 py-2 border rounded-lg" /></div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setEditTarget(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleResetPassword} className="bg-white rounded-2xl shadow-2xl border max-w-sm w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Reset Password &mdash; {resetTarget.email}</h3>
              <button type="button" onClick={() => setResetTarget(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div><label className="block font-bold mb-1">New Password (min 8 chars) *</label><input required minLength={8} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3 py-2 border rounded-lg" /></div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setResetTarget(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold">Reset Password</button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};

export default UserManagementView;
