import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

type WizardStep = 1 | 2 | 3 | 4 | 5 | 6;

interface DeptItem {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  head_name?: string | null;
  head_user_uid?: string | null;
  is_active: boolean;
  member_count: number;
  permission_rules_count: number;
}

interface DeptMemberItem {
  id: number;
  user_uid: string;
  name: string;
  email: string;
  system_role: string;
  department_role: string;
}

interface DeptPermItem {
  module_id: string;
  permission_level: string;
  data_scope: string;
  is_explicit_deny: boolean;
  can_delegate?: boolean;
}

interface RegistryModule {
  module_id: string;
  name: string;
  category: string;
  data_scope: string;
}

interface UserItem {
  user_uid: string;
  name: string;
  full_name?: string;
  email: string;
  role: string;
  department?: string | null;
}

interface OverviewData {
  total_departments: number;
  active_departments: number;
  total_users: number;
  registry: RegistryModule[];
  permission_levels: string[];
  data_scopes: string[];
}

const friendlyCategory = (rawCategory: string, moduleId: string): string => {
  const c = (rawCategory || '').toLowerCase();
  const id = moduleId.toLowerCase();
  if (id.includes('finance') || id.includes('procurement') || c.includes('finance')) return 'Finance & Accounts';
  if (id.includes('hrms') || id.includes('training') || id === 'portal-employee' || c.includes('people') || c.includes('hr')) {
    return 'Human Resources';
  }
  if (id.includes('pmo') || id.includes('sdlc') || id.includes('crm') || id.includes('strategy') || id.includes('operations')) {
    return 'Engineering & Delivery';
  }
  if (id.includes('secops') || id.includes('guardrails') || id.includes('iso') || id.includes('crypto') || id.includes('infra') || id.includes('itsm')) {
    return 'Information Security';
  }
  if (id.includes('admin') || id.includes('organization') || id.includes('governance') || id.includes('vault') || id.includes('dashboard') || id.includes('analytics')) {
    return 'Administration';
  }
  return 'Other Modules';
};

const CATEGORY_ORDER = [
  'Finance & Accounts',
  'Human Resources',
  'Engineering & Delivery',
  'Information Security',
  'Administration',
  'Other Modules',
];

const LEVEL_CHOICES = ['NO_ACCESS', 'VIEW', 'CREATE', 'EDIT', 'APPROVE', 'MANAGE'];

export default function OrganizationView() {
  const { isSuperAdmin, refreshProfile } = useAuth();
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [departments, setDepartments] = useState<DeptItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // List view state
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newDept, setNewDept] = useState({ name: '', code: '', description: '', head_user_uid: '' });

  // Wizard state
  const [managedDeptId, setManagedDeptId] = useState<number | null>(null);
  const [step, setStep] = useState<WizardStep>(1);
  const [deptForm, setDeptForm] = useState({ name: '', description: '', is_active: true });
  const [selectedHeadUid, setSelectedHeadUid] = useState('');
  const [members, setMembers] = useState<DeptMemberItem[]>([]);
  const [memberAddUid, setMemberAddUid] = useState('');
  const [memberAddRole, setMemberAddRole] = useState('MEMBER');
  const [deptPerms, setDeptPerms] = useState<Record<string, DeptPermItem>>({});
  const [draftPerms, setDraftPerms] = useState<Record<string, DeptPermItem>>({});
  const [dirtyModules, setDirtyModules] = useState<Record<string, boolean>>({});
  const [confirmedSave, setConfirmedSave] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, deptRes, uRes] = await Promise.all([
        axios.get('/api/v1/organization/overview'),
        axios.get('/api/v1/organization/departments'),
        axios.get('/api/v1/organization/users?scope=directory'),
      ]);
      setOverview(ovRes.data);
      setDepartments(deptRes.data || []);
      const normalized = (uRes.data || []).map((u: UserItem) => ({
        ...u,
        name: u.name || u.full_name || u.email,
      }));
      setUsers(normalized);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to load department data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const loadManagedDept = useCallback(async (deptId: number) => {
    setMembers([]);
    setDeptPerms({});
    setDraftPerms({});
    setDirtyModules({});
    setConfirmedSave(false);
    setBusy(true);
    try {
      const res = await axios.get(`/api/v1/organization/departments/${deptId}`);
      const d = res.data?.department;
      setDeptForm({
        name: d?.name || '',
        description: d?.description || '',
        is_active: Boolean(d?.is_active ?? true),
      });
      setSelectedHeadUid(d?.head_user_uid || '');
      setMembers(res.data?.members || []);
      const map: Record<string, DeptPermItem> = {};
      for (const p of res.data?.permissions || []) {
        map[p.module_id] = p;
      }
      setDeptPerms(map);
      setDraftPerms(map);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to load department details.');
    } finally {
      setBusy(false);
    }
  }, []);

  const openManage = (deptId: number) => {
    setErrorMsg('');
    setStatusMsg('');
    setManagedDeptId(deptId);
    setStep(1);
    loadManagedDept(deptId);
  };

  const closeManage = () => {
    setManagedDeptId(null);
    loadOverview();
  };

  const internalUsers = useMemo(
    () => users.filter((u) => u.role !== 'CLIENT' && u.role !== 'VENDOR'),
    [users]
  );

  const filteredDepts = useMemo(() => {
    return departments.filter((d) => {
      if (!showArchived && !d.is_active) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q);
    });
  }, [departments, showArchived, search]);

  const managedDept = useMemo(
    () => departments.find((d) => d.id === managedDeptId) || null,
    [departments, managedDeptId]
  );

  const groupedModules = useMemo(() => {
    const groups: Record<string, RegistryModule[]> = {};
    for (const cat of CATEGORY_ORDER) groups[cat] = [];
    for (const m of overview?.registry || []) {
      const cat = friendlyCategory(m.category, m.module_id);
      groups[cat].push(m);
    }
    return groups;
  }, [overview]);

  const enabledModulesList = useMemo(() => {
    return (overview?.registry || []).filter((m) => {
      const p = draftPerms[m.module_id];
      return Boolean(p) && !p.is_explicit_deny && p.permission_level !== 'NO_ACCESS';
    });
  }, [overview, draftPerms]);

  const dirtyCount = useMemo(
    () => Object.values(dirtyModules).filter(Boolean).length,
    [dirtyModules]
  );

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/organization/departments', {
        name: newDept.name.trim(),
        code: newDept.code.trim() || 'AUTO',
        description: newDept.description.trim() || undefined,
        head_user_uid: newDept.head_user_uid || undefined,
      });
      setCreateModalOpen(false);
      setNewDept({ name: '', code: '', description: '', head_user_uid: '' });
      setStatusMsg(`Created department "${res.data.name}".`);
      await loadOverview();
      openManage(res.data.id);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to create department.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDeptInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managedDeptId) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await axios.patch(`/api/v1/organization/departments/${managedDeptId}`, {
        name: deptForm.name.trim(),
        description: deptForm.description.trim(),
        ...(isSuperAdmin ? { is_active: deptForm.is_active } : {}),
      });
      setStatusMsg('Department information saved.');
      await loadOverview();
      setStep(2);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to update department.');
    } finally {
      setBusy(false);
    }
  };

  const handleAssignHead = async () => {
    if (!managedDeptId || !selectedHeadUid) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await axios.post(`/api/v1/organization/departments/${managedDeptId}/assign-head`, {
        user_uid: selectedHeadUid,
      });
      setStatusMsg('Department Head updated.');
      await loadManagedDept(managedDeptId);
      await loadOverview();
      await refreshProfile();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to assign Department Head.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managedDeptId || !memberAddUid) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await axios.post(`/api/v1/organization/departments/${managedDeptId}/members`, {
        user_uid: memberAddUid,
        department_role: memberAddRole,
      });
      setMemberAddUid('');
      setStatusMsg('Member added to department.');
      await loadManagedDept(managedDeptId);
      await loadOverview();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to add member.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (uid: string) => {
    if (!managedDeptId) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await axios.delete(`/api/v1/organization/departments/${managedDeptId}/members/${uid}`);
      setStatusMsg('Member removed from department.');
      await loadManagedDept(managedDeptId);
      await loadOverview();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to remove member.');
    } finally {
      setBusy(false);
    }
  };

  const updateDraftPerm = (moduleId: string, level: string, scope: string, deny: boolean, canDelegate: boolean) => {
    setDraftPerms((prev) => ({
      ...prev,
      [moduleId]: {
        module_id: moduleId,
        permission_level: deny ? 'NO_ACCESS' : level,
        data_scope: scope,
        is_explicit_deny: deny,
        can_delegate: canDelegate,
      },
    }));
    setDirtyModules((prev) => ({ ...prev, [moduleId]: true }));
    setConfirmedSave(false);
  };

  const handleSavePermissions = async () => {
    if (!managedDeptId || dirtyCount === 0 || !confirmedSave) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const changedIds = Object.keys(dirtyModules).filter((id) => dirtyModules[id]);
      const payload = changedIds.map((mid) => {
        const p = draftPerms[mid];
        return {
          module_id: mid,
          permission_level: p?.permission_level || 'VIEW',
          data_scope: p?.data_scope || 'DEPARTMENT',
          is_explicit_deny: Boolean(p?.is_explicit_deny),
          can_delegate: p?.can_delegate ?? true,
        };
      });
      await axios.put(`/api/v1/organization/departments/${managedDeptId}/permissions`, {
        permissions: payload,
      });
      setStatusMsg(`Saved ${payload.length} module permission rule(s) for ${deptForm.name}.`);
      await loadManagedDept(managedDeptId);
      await loadOverview();
      await refreshProfile();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to save permissions.');
    } finally {
      setBusy(false);
    }
  };

  if (loading && departments.length === 0) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-24 rounded-2xl bg-slate-200" />
        <div className="h-64 rounded-xl bg-slate-200" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Alerts */}
      {statusMsg && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex justify-between items-center">
          <span>{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg('')} className="font-bold">×</button>
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex justify-between items-center">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="font-bold">×</button>
        </div>
      )}

      {/* MAIN LIST VIEW */}
      {!managedDeptId && (
        <>
          <div className="rounded-2xl bg-slate-900 text-white p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-lg">
            <div>
              <h1 className="text-2xl font-bold">Department Management</h1>
              <p className="text-xs text-slate-400 mt-1">
                Create departments, assign heads &amp; members, and configure independent module access.
              </p>
            </div>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shrink-0"
              >
                + Create Department
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-slate-500">Active Departments</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{overview?.active_departments ?? 0}</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-slate-500">Total Employees</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{overview?.total_users ?? 0}</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-slate-500">Registered Modules</div>
              <div className="text-2xl font-bold text-indigo-600 mt-1">{overview?.registry.length ?? 0}</div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                placeholder="Search departments..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-2 text-xs w-64"
              />
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                {showArchived ? 'Hide Inactive' : 'Show Inactive'}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="p-3">Department</th>
                    <th className="p-3">Department Head</th>
                    <th className="p-3">Members</th>
                    <th className="p-3">Module Rules</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDepts.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50">
                      <td className="p-3">
                        <div className="font-semibold text-slate-900">{d.name}</div>
                        <div className="text-[11px] font-mono text-indigo-700">{d.code}</div>
                      </td>
                      <td className="p-3 text-slate-700">{d.head_name || 'Unassigned'}</td>
                      <td className="p-3 font-semibold">{d.member_count}</td>
                      <td className="p-3 text-slate-600">{d.permission_rules_count}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${d.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                          {d.is_active ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() => openManage(d.id)}
                          className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                        >
                          Manage →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* GUIDED 6-STEP DEPARTMENT WIZARD */}
      {managedDeptId && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-slate-900 text-white p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg">
            <div>
              <button type="button" onClick={closeManage} className="text-xs text-indigo-300 hover:underline font-semibold mb-1">
                ← Back to All Departments
              </button>
              <h1 className="text-xl font-bold">
                {deptForm.name || managedDept?.name} <span className="text-xs font-mono text-cyan-300 ml-2">{managedDept?.code}</span>
              </h1>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  [1, '1. Info'],
                  [2, '2. Head'],
                  [3, '3. Members'],
                  [4, '4. Modules'],
                  [5, '5. Levels'],
                  [6, '6. Review & Save'],
                ] as const
              ).map(([num, label]) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setStep(num)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    step === num ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* STEP 1: DEPARTMENT INFO */}
          {step === 1 && (
            <form onSubmit={handleSaveDeptInfo} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4 max-w-2xl">
              <h2 className="text-sm font-bold text-slate-900">Step 1: Department Information</h2>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Department Name *</label>
                <input
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Description</label>
                <input
                  value={deptForm.description}
                  onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs"
                />
              </div>
              {isSuperAdmin && (
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={deptForm.is_active}
                    onChange={(e) => setDeptForm({ ...deptForm, is_active: e.target.checked })}
                  />
                  Department is Active
                </label>
              )}
              <div className="flex justify-between pt-2">
                <span />
                <button type="submit" disabled={busy} className="px-5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">
                  Save &amp; Next: Department Head →
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: DEPARTMENT HEAD */}
          {step === 2 && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4 max-w-2xl">
              <h2 className="text-sm font-bold text-slate-900">Step 2: Assign Department Head</h2>
              <p className="text-xs text-slate-500">Only internal staff accounts can be assigned as Department Head (Client/Vendor accounts are excluded).</p>
              <select
                disabled={!isSuperAdmin}
                value={selectedHeadUid}
                onChange={(e) => setSelectedHeadUid(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white"
              >
                <option value="">Select Department Head...</option>
                {internalUsers.map((u) => (
                  <option key={u.user_uid} value={u.user_uid}>
                    {u.name} — {u.email} ({u.role})
                  </option>
                ))}
              </select>
              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(1)} className="px-4 py-2 rounded-lg border text-xs font-semibold">← Back</button>
                <div className="flex gap-2">
                  {isSuperAdmin && (
                    <button type="button" disabled={busy || !selectedHeadUid} onClick={handleAssignHead} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold disabled:opacity-40">
                      Assign Head
                    </button>
                  )}
                  <button type="button" onClick={() => setStep(3)} className="px-5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">
                    Next: Team Members →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: TEAM MEMBERS */}
          {step === 3 && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Step 3: Team Members ({members.length})</h2>
              <form onSubmit={handleAddMember} className="flex flex-wrap gap-2 items-center bg-slate-50 p-3 rounded-xl border border-slate-200">
                <select
                  value={memberAddUid}
                  onChange={(e) => setMemberAddUid(e.target.value)}
                  className="border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white flex-1 min-w-[220px]"
                  required
                >
                  <option value="">Select internal employee to add...</option>
                  {internalUsers
                    .filter((u) => !members.some((m) => m.user_uid === u.user_uid))
                    .map((u) => (
                      <option key={u.user_uid} value={u.user_uid}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                </select>
                <select
                  value={memberAddRole}
                  onChange={(e) => setMemberAddRole(e.target.value)}
                  className="border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white"
                >
                  <option value="MEMBER">MEMBER</option>
                  <option value="MANAGER">MANAGER</option>
                  {isSuperAdmin && <option value="ADMIN">ADMIN</option>}
                </select>
                <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">
                  + Add Member
                </button>
              </form>

              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr><th className="p-2.5">Name</th><th className="p-2.5">System Role</th><th className="p-2.5">Dept Role</th><th className="p-2.5 text-right">Action</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {members.map((m) => (
                    <tr key={m.id}>
                      <td className="p-2.5">
                        <div className="font-semibold text-slate-900">{m.name}</div>
                        <div className="text-[11px] text-slate-500">{m.email}</div>
                      </td>
                      <td className="p-2.5">{m.system_role}</td>
                      <td className="p-2.5"><span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold text-[10px]">{m.department_role}</span></td>
                      <td className="p-2.5 text-right">
                        <button type="button" onClick={() => handleRemoveMember(m.user_uid)} className="text-rose-600 hover:underline font-semibold">
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(2)} className="px-4 py-2 rounded-lg border text-xs font-semibold">← Back</button>
                <button type="button" onClick={() => setStep(4)} className="px-5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">
                  Next: Module Access →
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: MODULE ACCESS (GROUPED BY CATEGORY) */}
          {step === 4 && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Step 4: Select Allowed Modules ({enabledModulesList.length} selected)</h2>
                  <p className="text-xs text-slate-500">Choose only the modules needed by {deptForm.name}.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {CATEGORY_ORDER.map((cat) => {
                  const mods = groupedModules[cat] || [];
                  if (mods.length === 0) return null;
                  return (
                    <div key={cat} className="border border-slate-200 rounded-xl p-4 space-y-2">
                      <div className="text-xs font-bold text-indigo-700 uppercase">{cat}</div>
                      {mods.map((m) => {
                        const cur = draftPerms[m.module_id];
                        const checked = Boolean(cur) && !cur.is_explicit_deny && cur.permission_level !== 'NO_ACCESS';
                        return (
                          <label key={m.module_id} className="flex items-center justify-between text-xs py-1 cursor-pointer">
                            <span className="flex items-center gap-2 font-medium text-slate-800">
                              <input
                                type="checkbox"
                                disabled={!isSuperAdmin}
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    updateDraftPerm(m.module_id, 'VIEW', m.data_scope || 'DEPARTMENT', false, true);
                                  } else {
                                    updateDraftPerm(m.module_id, 'NO_ACCESS', m.data_scope || 'DEPARTMENT', true, false);
                                  }
                                }}
                              />
                              {m.name}
                            </span>
                            {checked && <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">{cur.permission_level}</span>}
                          </label>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(3)} className="px-4 py-2 rounded-lg border text-xs font-semibold">← Back</button>
                <button type="button" onClick={() => setStep(5)} className="px-5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">
                  Next: Permission Levels →
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: PERMISSION LEVELS */}
          {step === 5 && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Step 5: Configure Permission Levels &amp; Scope</h2>
              <p className="text-xs text-slate-500">These rules define the maximum permission ceiling for {deptForm.name}.</p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="p-2.5">Module</th>
                      <th className="p-2.5">Permission Level</th>
                      <th className="p-2.5">Data Scope</th>
                      <th className="p-2.5">Head Can Delegate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {enabledModulesList.map((m) => {
                      const cur = draftPerms[m.module_id];
                      return (
                        <tr key={m.module_id}>
                          <td className="p-2.5 font-semibold text-slate-900">{m.name}</td>
                          <td className="p-2.5">
                            <select
                              disabled={!isSuperAdmin}
                              value={cur?.permission_level || 'VIEW'}
                              onChange={(e) => updateDraftPerm(m.module_id, e.target.value, cur?.data_scope || 'DEPARTMENT', e.target.value === 'NO_ACCESS', cur?.can_delegate ?? true)}
                              className="border border-slate-200 rounded px-2 py-1 bg-white"
                            >
                              {LEVEL_CHOICES.map((l) => <option key={l} value={l}>{l}</option>)}
                            </select>
                          </td>
                          <td className="p-2.5">
                            <select
                              disabled={!isSuperAdmin}
                              value={cur?.data_scope || 'DEPARTMENT'}
                              onChange={(e) => updateDraftPerm(m.module_id, cur?.permission_level || 'VIEW', e.target.value, false, cur?.can_delegate ?? true)}
                              className="border border-slate-200 rounded px-2 py-1 bg-white"
                            >
                              {(overview?.data_scopes || ['OWN', 'TEAM', 'DEPARTMENT', 'ORGANIZATION']).map((s) => (
                                <option key={s} value={s}>{s}</option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2.5">
                            <input
                              type="checkbox"
                              disabled={!isSuperAdmin}
                              checked={cur?.can_delegate ?? true}
                              onChange={(e) => updateDraftPerm(m.module_id, cur?.permission_level || 'VIEW', cur?.data_scope || 'DEPARTMENT', false, e.target.checked)}
                            />
                          </td>
                        </tr>
                      );
                    })}
                    {enabledModulesList.length === 0 && (
                      <tr><td colSpan={4} className="p-6 text-center text-slate-400">No modules enabled yet. Go back to Step 4 to select modules.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(4)} className="px-4 py-2 rounded-lg border text-xs font-semibold">← Back</button>
                <button type="button" onClick={() => setStep(6)} className="px-5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">
                  Next: Review &amp; Save →
                </button>
              </div>
            </div>
          )}

          {/* STEP 6: REVIEW & SAVE */}
          {step === 6 && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Step 6: Review &amp; Confirm Department Access</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                <div><span className="text-slate-500">Department:</span> <strong className="text-slate-900">{deptForm.name}</strong></div>
                <div><span className="text-slate-500">Assigned Head:</span> <strong className="text-slate-900">{internalUsers.find((u) => u.user_uid === selectedHeadUid)?.name || 'Unassigned'}</strong></div>
                <div><span className="text-slate-500">Team Members:</span> <strong className="text-slate-900">{members.length}</strong></div>
              </div>
              <div className="text-xs font-semibold text-slate-700">Enabled Modules ({enabledModulesList.length}):</div>
              <div className="flex flex-wrap gap-2">
                {enabledModulesList.map((m) => {
                  const p = draftPerms[m.module_id];
                  return (
                    <span key={m.module_id} className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-semibold">
                      {m.name}: {p.permission_level} ({p.data_scope})
                    </span>
                  );
                })}
              </div>
              {isSuperAdmin && dirtyCount > 0 && (
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 pt-2">
                  <input type="checkbox" checked={confirmedSave} onChange={(e) => setConfirmedSave(e.target.checked)} />
                  I confirm these {dirtyCount} permission change(s) for {deptForm.name}.
                </label>
              )}
              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(5)} className="px-4 py-2 rounded-lg border text-xs font-semibold">← Back</button>
                {isSuperAdmin && (
                  <button
                    type="button"
                    disabled={busy || dirtyCount === 0 || !confirmedSave}
                    onClick={handleSavePermissions}
                    className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold"
                  >
                    {busy ? 'Saving...' : `Confirm & Save (${dirtyCount} changes)`}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* CREATE DEPARTMENT MODAL */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateDept} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl text-xs">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="text-sm font-bold text-slate-900">Create New Department</h3>
              <button type="button" onClick={() => setCreateModalOpen(false)} className="font-bold text-slate-400">×</button>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Department Name *</label>
              <input value={newDept.name} onChange={(e) => setNewDept({ ...newDept, name: e.target.value })} className="w-full border rounded-lg px-3 py-2" required />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Code (optional)</label>
              <input value={newDept.code} onChange={(e) => setNewDept({ ...newDept, code: e.target.value })} className="w-full border rounded-lg px-3 py-2" placeholder="AUTO" />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Department Head (optional)</label>
              <select value={newDept.head_user_uid} onChange={(e) => setNewDept({ ...newDept, head_user_uid: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                <option value="">Assign later...</option>
                {internalUsers.map((u) => <option key={u.user_uid} value={u.user_uid}>{u.name} ({u.role})</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreateModalOpen(false)} className="px-4 py-2 rounded-lg border font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-bold">Create Department</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
