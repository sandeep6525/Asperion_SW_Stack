import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext.tsx';

interface ModuleMeta {
  module_id: string;
  name: string;
  category: string;
  data_scope: string;
}

interface DeptItem {
  id: number;
  code: string;
  name: string;
  description?: string;
  head_name?: string;
  head_user_uid?: string;
  is_active: boolean;
  member_count: number;
  permission_rules_count: number;
  created_at?: string;
}

interface DeptMemberItem {
  id: number;
  user_uid: string;
  name: string;
  email: string;
  system_role: string;
  department_role: string;
  assigned_by: string;
}

interface DeptPermItem {
  module_id: string;
  permission_level: string;
  data_scope: string;
  is_explicit_deny: boolean;
  can_delegate?: boolean;
  updated_by?: string;
}

interface UserItem {
  id?: number;
  user_uid: string;
  email: string;
  name: string;
  full_name?: string;
  role: string;
  department?: string;
  designation?: string;
  is_active?: boolean;
  module_permissions?: Record<string, { level?: string; scope?: string; is_explicit_deny?: boolean }>;
  departments?: { department_id: number; department_name: string; department_role: string }[];
}

interface AuditItem {
  id: number;
  actor_user_uid: string;
  actor_email: string;
  actor_role: string;
  action: string;
  target_type: string;
  target_id: string;
  previous_value?: string;
  new_value?: string;
  created_at?: string;
}

interface OverviewData {
  total_departments: number;
  active_departments: number;
  total_users: number;
  total_templates: number;
  is_super_admin: boolean;
  registry: ModuleMeta[];
  permission_levels: string[];
  data_scopes: string[];
}

interface DeptRoleItem {
  id: number;
  role_code: string;
  role_name: string;
  default_level: string;
}

interface WorkflowStage {
  stage_order: number;
  stage_name: string;
  responsible_role: string;
  approval_required: boolean;
  escalate_after_hours: number;
}

interface WorkflowItem {
  id: number;
  workflow_type: string;
  name: string;
  stages: WorkflowStage[];
  is_active: boolean;
}

interface TemplateItem {
  id: number;
  code: string;
  name: string;
  description?: string;
}

interface DashData {
  metrics?: {
    member_count: number;
    active_workflows: number;
    configured_module_rules: number;
    department_roles: number;
  };
}

type OrgTabId = 'departments' | 'members' | 'matrix' | 'staff' | 'workflows' | 'audit';

function CreateUserCard({
  departments,
  onCreated,
  onError,
}: {
  departments: DeptItem[];
  onCreated: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'EMPLOYEE',
    title: 'Enterprise Staff',
    department: departments[0]?.name || '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onError('');
    setSubmitting(true);
    try {
      const res = await axios.post('/api/v1/admin/users', form);
      const createdUid = res.data?.user?.user_uid || res.data?.user_uid || form.email;
      setForm({
        name: '',
        email: '',
        password: '',
        role: 'EMPLOYEE',
        title: 'Enterprise Staff',
        department: departments[0]?.name || '',
      });
      await onCreated(`Created account ${createdUid} (${form.email}).`);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      onError(err.response?.data?.detail || err.message || 'Failed to create user account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} autoComplete="off" className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Create Staff Account</h2>
          <p className="text-[11px] text-slate-500">Provision a new internal user or external portal account and assign their department.</p>
        </div>
        <span className="text-[11px] font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">Super Admin</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Full Name *</label>
          <input
            type="text"
            name="staff_full_name"
            autoComplete="off"
            placeholder="e.g. Priya Nair"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            required
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Corporate Email *</label>
          <input
            type="email"
            name="staff_corp_email"
            autoComplete="off"
            placeholder="e.g. priya@asperion.in"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            required
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Initial Password *</label>
          <input
            type="password"
            name="staff_initial_password"
            autoComplete="new-password"
            placeholder="Minimum 8 characters"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            required
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">System Role</label>
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white"
          >
            {['EMPLOYEE', 'HR_HEAD', 'FINANCE_HEAD', 'DELIVERY_HEAD', 'SOC_LEAD', 'CLIENT', 'VENDOR'].map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Designation / Title</label>
          <input
            type="text"
            name="staff_job_title"
            autoComplete="off"
            placeholder="e.g. Senior Analyst"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Department</label>
          <select
            value={form.department}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white"
          >
            <option value="">Select Department (Optional)</option>
            {departments
              .filter((d) => d.is_active)
              .map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name} ({d.code})
                </option>
              ))}
          </select>
        </div>
      </div>
      <div className="flex justify-end pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-5 py-2 text-xs font-bold shadow-sm disabled:opacity-50"
        >
          {submitting ? 'Creating Account...' : 'Create Account'}
        </button>
      </div>
    </form>
  );
}

function CreateDeptStaffCard({
  department,
  managerUid,
  managerName,
  onCreated,
  onError,
}: {
  department: DeptItem;
  managerUid: string;
  managerName: string;
  onCreated: (msg: string, createdUid?: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    employee_uid: '',
    designation: 'Department Specialist',
    department_role: 'MEMBER',
    reporting_manager_uid: managerUid,
    password: '',
    is_active: true,
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    onError('');
    setSubmitting(true);
    try {
      const res = await axios.post(`/api/v1/organization/departments/${department.id}/staff`, {
        full_name: form.full_name,
        email: form.email,
        phone: form.phone || undefined,
        employee_uid: form.employee_uid || undefined,
        designation: form.designation,
        department_role: form.department_role,
        reporting_manager_uid: form.reporting_manager_uid || managerUid,
        password: form.password,
        is_active: form.is_active,
      });
      const uid = res.data?.user_uid;
      setForm({
        full_name: '',
        email: '',
        phone: '',
        employee_uid: '',
        designation: 'Department Specialist',
        department_role: 'MEMBER',
        reporting_manager_uid: managerUid,
        password: '',
        is_active: true,
      });
      await onCreated(`Created subordinate staff account ${uid} (${res.data?.email}) in ${department.name}.`, uid);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      onError(err.response?.data?.detail || err.message || 'Failed to create staff account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-indigo-200 p-5 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Create Subordinate Staff Account</h2>
          <p className="text-xs text-slate-500">
            Department locked to <strong>{department.name} ({department.code})</strong> • Reporting Manager: {managerName || managerUid}
          </p>
        </div>
        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
          Department Head Authority
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <input
          type="text"
          placeholder="Full Name *"
          value={form.full_name}
          onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          className="border border-slate-200 rounded-lg px-3 py-2 text-xs"
          required
        />
        <input
          type="email"
          placeholder="Corporate Email *"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="border border-slate-200 rounded-lg px-3 py-2 text-xs"
          required
        />
        <input
          type="text"
          placeholder="Employee ID (blank = auto)"
          value={form.employee_uid}
          onChange={(e) => setForm({ ...form, employee_uid: e.target.value })}
          className="border border-slate-200 rounded-lg px-3 py-2 text-xs"
        />
        <input
          type="text"
          placeholder="Phone (Optional)"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          className="border border-slate-200 rounded-lg px-3 py-2 text-xs"
        />
        <input
          type="text"
          placeholder="Department Designation"
          value={form.designation}
          onChange={(e) => setForm({ ...form, designation: e.target.value })}
          className="border border-slate-200 rounded-lg px-3 py-2 text-xs"
        />
        <select
          value={form.department_role}
          onChange={(e) => setForm({ ...form, department_role: e.target.value })}
          className="border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white"
        >
          <option value="MEMBER">MEMBER</option>
          <option value="MANAGER">MANAGER</option>
        </select>
        <input
          type="text"
          value={`${department.name} (${department.code})`}
          readOnly
          className="border border-slate-200 rounded-lg px-3 py-2 text-xs bg-slate-100 text-slate-600 font-semibold"
          title="Department is automatically locked to your department"
        />
        <input
          type="password"
          placeholder="Temporary Password (min 6 chars) *"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          className="border border-slate-200 rounded-lg px-3 py-2 text-xs"
          required
          minLength={6}
        />
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 px-2">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
          />
          Active Account
        </label>
      </div>
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-4 py-2 text-xs font-bold disabled:opacity-50"
        >
          {submitting ? 'Creating Staff...' : 'Create Staff Account'}
        </button>
      </div>
    </form>
  );
}

export default function OrganizationView() {
  const { isSuperAdmin, user: currentUser, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<OrgTabId>('departments');
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [departments, setDepartments] = useState<DeptItem[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<number | null>(null);
  const [members, setMembers] = useState<DeptMemberItem[]>([]);
  const [deptPerms, setDeptPerms] = useState<Record<string, DeptPermItem>>({});
  const [draftPerms, setDraftPerms] = useState<Record<string, DeptPermItem>>({});
  const [dirtyModules, setDirtyModules] = useState<Record<string, boolean>>({});
  const [savingMatrix, setSavingMatrix] = useState(false);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<UserItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditItem[]>([]);
  const [deptRoles, setDeptRoles] = useState<DeptRoleItem[]>([]);
  const [workflows, setWorkflows] = useState<WorkflowItem[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [dashConfig, setDashConfig] = useState<{ widgets: string[]; data_scope: string }>({
    widgets: ['dept_headcount', 'dept_members', 'dept_workflows', 'dept_notifications'],
    data_scope: 'DEPARTMENT',
  });
  const [dashData, setDashData] = useState<DashData | null>(null);

  const [deptSearch, setDeptSearch] = useState('');
  const [showArchivedDepts, setShowArchivedDepts] = useState(false);
  const [moduleSearch, setModuleSearch] = useState('');
  const [staffSearch, setStaffSearch] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [newDept, setNewDept] = useState({ code: '', name: '', description: '', head_user_uid: '' });
  const [newDeptModules, setNewDeptModules] = useState<string[]>([]);
  const [editingDept, setEditingDept] = useState<{ id: number; name: string; description: string } | null>(null);

  const [memberAdd, setMemberAdd] = useState({ user_uid: '', department_role: 'MEMBER' });
  const [selectedUserUid, setSelectedUserUid] = useState('');
  const [userModId, setUserModId] = useState('crm');
  const [userModLevel, setUserModLevel] = useState('VIEW');
  const [userModScope, setUserModScope] = useState('DEPARTMENT');
  const [userModDeny, setUserModDeny] = useState(false);

  const [wfForm, setWfForm] = useState({
    workflow_type: 'LEAVE_APPROVAL',
    name: 'Department Leave Flow',
    stage1: 'Employee Request',
    role1: 'MEMBER',
    stage2: 'Manager Review',
    role2: 'MANAGER',
    stage3: 'Head Final Approval',
    role3: 'HEAD',
  });
  const [newRoleForm, setNewRoleForm] = useState({ role_code: '', role_name: '', default_level: 'VIEW' });

  const loadAll = useCallback(async () => {
    try {
      const [ovRes, deptRes, audRes, uRes, dirRes, tRes] = await Promise.all([
        axios.get('/api/v1/organization/overview'),
        axios.get('/api/v1/organization/departments'),
        axios.get('/api/v1/organization/audit-logs?limit=100'),
        axios.get('/api/v1/organization/users'),
        axios.get('/api/v1/organization/users?scope=directory'),
        isSuperAdmin ? axios.get('/api/v1/organization/templates') : Promise.resolve({ data: [] }),
      ]);
      setOverview(ovRes.data);
      const deptList: DeptItem[] = deptRes.data || [];
      setDepartments(deptList);
      setAuditLogs(audRes.data || []);
      const normalize = (list: UserItem[]) =>
        list.map((u) => ({ ...u, name: u.name || u.full_name || u.email }));
      setUsers(normalize(uRes.data || []));
      setDirectoryUsers(normalize(dirRes.data || []));
      if (isSuperAdmin) setTemplates(tRes.data || []);

      if (deptList.length > 0 && (!selectedDeptId || !deptList.some((d) => d.id === selectedDeptId))) {
        const firstActive = deptList.find((d) => d.is_active) || deptList[0];
        setSelectedDeptId(firstActive.id);
      }
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to load organization data');
    }
  }, [isSuperAdmin, selectedDeptId]);

  const loadDeptDetail = useCallback(async (deptId: number) => {
    try {
      const [res, rRes, wRes, dcRes, ddRes] = await Promise.all([
        axios.get(`/api/v1/organization/departments/${deptId}`),
        axios.get(`/api/v1/organization/departments/${deptId}/roles`),
        axios.get(`/api/v1/organization/departments/${deptId}/workflows`),
        axios.get(`/api/v1/organization/departments/${deptId}/dashboard-config`),
        axios.get(`/api/v1/organization/departments/${deptId}/dashboard-data`),
      ]);
      setMembers(res.data?.members || []);
      const map: Record<string, DeptPermItem> = {};
      for (const p of res.data?.permissions || []) {
        map[p.module_id] = p;
      }
      setDeptPerms(map);
      setDraftPerms(map);
      setDirtyModules({});
      setDeptRoles(rRes.data || []);
      setWorkflows(wRes.data || []);
      setDashConfig({ widgets: dcRes.data?.widgets || [], data_scope: dcRes.data?.data_scope || 'DEPARTMENT' });
      setDashData(ddRes.data || null);
    } catch {
      setMembers([]);
      setDeptPerms({});
      setDraftPerms({});
      setDirtyModules({});
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (selectedDeptId) {
      loadDeptDetail(selectedDeptId);
    }
  }, [selectedDeptId, loadDeptDetail]);

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    try {
      const payload = {
        code: newDept.code.trim() || 'AUTO',
        name: newDept.name.trim(),
        description: newDept.description.trim() || undefined,
        head_user_uid: newDept.head_user_uid || undefined,
        initial_permissions: newDeptModules.map((mid) => ({
          module_id: mid,
          permission_level: 'EDIT',
          data_scope: 'DEPARTMENT',
          can_delegate: true,
        })),
      };
      const res = await axios.post('/api/v1/organization/departments', payload);
      setStatusMsg(`Created department "${res.data.name}" (${res.data.code}).`);
      setNewDept({ code: '', name: '', description: '', head_user_uid: '' });
      setNewDeptModules([]);
      await loadAll();
      setSelectedDeptId(res.data.id);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to create department');
    }
  };

  const handleSaveDeptEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDept) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      await axios.patch(`/api/v1/organization/departments/${editingDept.id}`, {
        name: editingDept.name.trim(),
        description: editingDept.description.trim(),
      });
      setStatusMsg(`Updated department "${editingDept.name}".`);
      setEditingDept(null);
      await loadAll();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to update department');
    }
  };

  const handleToggleDeptStatus = async (dept: DeptItem) => {
    setErrorMsg('');
    setStatusMsg('');
    try {
      await axios.patch(`/api/v1/organization/departments/${dept.id}`, { is_active: !dept.is_active });
      setStatusMsg(`${dept.name} is now ${!dept.is_active ? 'ACTIVE' : 'INACTIVE'}.`);
      await loadAll();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to update department status');
    }
  };

  const handleAssignHead = async (deptId: number, headUid: string) => {
    if (!headUid) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      await axios.post(`/api/v1/organization/departments/${deptId}/assign-head`, { user_uid: headUid });
      setStatusMsg(`Assigned ${headUid} as Department Head.`);
      await loadAll();
      if (selectedDeptId === deptId) await loadDeptDetail(deptId);
      await refreshProfile();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to assign department head');
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeptId || !memberAdd.user_uid) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      await axios.post(`/api/v1/organization/departments/${selectedDeptId}/members`, memberAdd);
      setStatusMsg(`Added ${memberAdd.user_uid} to department as ${memberAdd.department_role}.`);
      setMemberAdd({ user_uid: '', department_role: 'MEMBER' });
      await loadDeptDetail(selectedDeptId);
      await loadAll();
      await refreshProfile();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to add member');
    }
  };

  const handleRemoveMember = async (userUid: string) => {
    if (!selectedDeptId) return;
    setErrorMsg('');
    try {
      await axios.delete(`/api/v1/organization/departments/${selectedDeptId}/members/${userUid}`);
      setStatusMsg(`Removed ${userUid} from department.`);
      await loadDeptDetail(selectedDeptId);
      await loadAll();
      await refreshProfile();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to remove member');
    }
  };

  const updateDraftPerm = (
    moduleId: string,
    level: string,
    scope: string,
    deny: boolean,
    canDelegate = true
  ) => {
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
  };

  const handleSaveAllDeptPerms = async () => {
    if (!selectedDeptId) return;
    const changedIds = Object.keys(dirtyModules).filter((id) => dirtyModules[id]);
    if (changedIds.length === 0) return;
    setErrorMsg('');
    setStatusMsg('');
    setSavingMatrix(true);
    try {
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
      await axios.put(`/api/v1/organization/departments/${selectedDeptId}/permissions`, {
        permissions: payload,
      });
      setStatusMsg(`Saved ${payload.length} module access rule(s) for department.`);
      await loadDeptDetail(selectedDeptId);
      await loadAll();
      await refreshProfile();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to save department permissions');
    } finally {
      setSavingMatrix(false);
    }
  };

  const handleSaveUserPerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserUid) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      await axios.put(`/api/v1/organization/users/${selectedUserUid}/permissions`, {
        permissions: [
          {
            module_id: userModId,
            permission_level: userModLevel,
            data_scope: userModScope,
            is_explicit_deny: userModDeny,
          },
        ],
      });
      setStatusMsg(`Updated permission override for ${selectedUserUid} on '${userModId}'.`);
      await loadAll();
      await refreshProfile();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to update staff permission');
    }
  };

  const handleAssignUserToDept = async (userUid: string, deptIdStr: string) => {
    const deptId = Number(deptIdStr);
    if (!deptId) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      await axios.post(`/api/v1/organization/departments/${deptId}/members`, {
        user_uid: userUid,
        department_role: 'MEMBER',
      });
      setStatusMsg(`Assigned ${userUid} to department.`);
      await loadAll();
      if (selectedDeptId === deptId) await loadDeptDetail(deptId);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to assign user to department');
    }
  };

  const handleSaveWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeptId) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      await axios.put(`/api/v1/organization/departments/${selectedDeptId}/workflows`, {
        workflow_type: wfForm.workflow_type,
        name: wfForm.name,
        stages: [
          { stage_order: 1, stage_name: wfForm.stage1, responsible_role: wfForm.role1, approval_required: false, escalate_after_hours: 24 },
          { stage_order: 2, stage_name: wfForm.stage2, responsible_role: wfForm.role2, approval_required: true, escalate_after_hours: 24 },
          { stage_order: 3, stage_name: wfForm.stage3, responsible_role: wfForm.role3, approval_required: true, escalate_after_hours: 48 },
        ],
        notification_recipients: [wfForm.role2, wfForm.role3],
        is_active: true,
      });
      setStatusMsg(`Saved ${wfForm.workflow_type} workflow.`);
      await loadDeptDetail(selectedDeptId);
      await loadAll();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to save workflow');
    }
  };

  const handleSaveDashConfig = async (widgets: string[], scope: string) => {
    if (!selectedDeptId) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      await axios.put(`/api/v1/organization/departments/${selectedDeptId}/dashboard-config`, {
        widgets,
        visible_reports: ['headcount_summary', 'audit_activity'],
        data_scope: scope,
      });
      setStatusMsg('Updated department dashboard configuration.');
      await loadDeptDetail(selectedDeptId);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to update dashboard config');
    }
  };

  const handleCreateDeptRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeptId) return;
    setErrorMsg('');
    try {
      await axios.post(`/api/v1/organization/departments/${selectedDeptId}/roles`, newRoleForm);
      setStatusMsg(`Created department role ${newRoleForm.role_code}.`);
      setNewRoleForm({ role_code: '', role_name: '', default_level: 'VIEW' });
      await loadDeptDetail(selectedDeptId);
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to create role');
    }
  };

  const handleApplyTemplate = async (tplId: number) => {
    if (!selectedDeptId || !tplId) return;
    setErrorMsg('');
    try {
      await axios.post(`/api/v1/organization/departments/${selectedDeptId}/apply-template/${tplId}`);
      setStatusMsg('Applied permission template.');
      await loadDeptDetail(selectedDeptId);
      await loadAll();
    } catch (e: unknown) {
      const err = e as { response?: { data?: { detail?: string } }; message?: string };
      setErrorMsg(err.response?.data?.detail || err.message || 'Failed to apply template');
    }
  };

  const selectedDept = departments.find((d) => d.id === selectedDeptId) || null;
  const currentUserUid = currentUser?.id || '';
  const levelOrder = overview?.permission_levels || ['NO_ACCESS', 'VIEW', 'CREATE', 'EDIT', 'APPROVE', 'MANAGE', 'SUPER_ADMIN'];
  const delegatablePerms = Object.values(deptPerms).filter(
    (p) => !p.is_explicit_deny && p.permission_level !== 'NO_ACCESS' && (p.can_delegate ?? true)
  );
  const delegatableByModule = Object.fromEntries(delegatablePerms.map((p) => [p.module_id, p]));
  const selectedDeptModCap = delegatableByModule[userModId]?.permission_level;
  const selectedDeptModCapIdx = selectedDeptModCap ? levelOrder.indexOf(selectedDeptModCap) : levelOrder.length - 1;

  const archivedDeptCount = departments.filter((d) => !d.is_active).length;
  const filteredDepts = departments.filter((d) => {
    if (!showArchivedDepts && !d.is_active) return false;
    return (
      !deptSearch.trim() ||
      d.name.toLowerCase().includes(deptSearch.toLowerCase()) ||
      d.code.toLowerCase().includes(deptSearch.toLowerCase())
    );
  });

  const filteredModules = (overview?.registry || []).filter(
    (m) =>
      !moduleSearch.trim() ||
      m.name.toLowerCase().includes(moduleSearch.toLowerCase()) ||
      m.category.toLowerCase().includes(moduleSearch.toLowerCase())
  );

  const enabledModulesCount = (overview?.registry || []).filter((m) => {
    const cur = draftPerms[m.module_id];
    return Boolean(cur) && !cur.is_explicit_deny && cur.permission_level !== 'NO_ACCESS';
  }).length;

  const filteredStaff = users.filter((u) => {
    if (!isSuperAdmin && u.user_uid === currentUserUid) return false;
    if (!staffSearch.trim()) return true;
    const q = staffSearch.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.user_uid.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q) ||
      (u.department || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      {/* Executive Header */}
      <div className="rounded-2xl bg-slate-900 text-white p-6 border border-slate-800 shadow-lg flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-indigo-400">
            <i className="fa-solid fa-sitemap" />
            <span>Organization &amp; Department Access Control</span>
          </div>
          <h1 className="text-2xl font-bold mt-1">Departments, Team Members &amp; Access Matrix</h1>
          <p className="text-xs text-slate-400 mt-1">
            {isSuperAdmin
              ? 'Super Admin Control: Create departments, assign heads, grant module access, and manage staff accounts.'
              : 'Department Head Control: Manage your team members and delegate authorized department permissions.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ['departments', '1. Departments'],
              ['matrix', '2. Module Access'],
              ['members', '3. Team Members'],
              ['staff', '4. Staff Accounts'],
              ['workflows', '5. Workflows & Dashboard'],
              ['audit', 'Audit History'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Status / Error Alerts */}
      {statusMsg && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg('')} className="text-emerald-600 hover:text-emerald-900 font-bold">
            ×
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} className="text-rose-600 hover:text-rose-900 font-bold">
            ×
          </button>
        </div>
      )}

      {/* KPI Strip */}
      {overview && activeTab === 'departments' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
            <div className="text-[11px] text-slate-500 font-semibold uppercase">Departments</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{overview.total_departments}</div>
            <div className="text-xs text-emerald-600 mt-0.5">{overview.active_departments} active</div>
          </div>
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
            <div className="text-[11px] text-slate-500 font-semibold uppercase">Organization Staff</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{overview.total_users}</div>
            <div className="text-xs text-slate-500 mt-0.5">Verified accounts</div>
          </div>
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
            <div className="text-[11px] text-slate-500 font-semibold uppercase">Registered Modules</div>
            <div className="text-2xl font-bold text-indigo-600 mt-1">{overview.registry.length}</div>
            <div className="text-xs text-slate-500 mt-0.5">RBAC protected</div>
          </div>
          <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
            <div className="text-[11px] text-slate-500 font-semibold uppercase">Audit Events</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">{auditLogs.length}</div>
            <div className="text-xs text-slate-500 mt-0.5">Immutable ledger</div>
          </div>
        </div>
      )}

      {/* Persistent Active Department Context Bar (for Members, Matrix, Workflows) */}
      {(activeTab === 'members' || activeTab === 'matrix' || activeTab === 'workflows') && departments.length > 0 && (
        <div className="bg-white rounded-xl border border-indigo-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-600 uppercase">Active Department:</span>
            <select
              value={selectedDeptId || ''}
              onChange={(e) => setSelectedDeptId(Number(e.target.value))}
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.code})
                </option>
              ))}
            </select>
          </div>
          {selectedDept && (
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span>
                Head: <strong className="text-slate-900">{selectedDept.head_name || 'Unassigned'}</strong>
              </span>
              <span>
                Members: <strong className="text-slate-900">{selectedDept.member_count}</strong>
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  selectedDept.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {selectedDept.is_active ? 'ACTIVE' : 'INACTIVE'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* TAB 1: DEPARTMENTS & HEADS */}
      {activeTab === 'departments' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className={`${isSuperAdmin ? 'lg:col-span-2' : 'lg:col-span-3'} bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-bold text-slate-900">Departments ({filteredDepts.length})</h2>
                {archivedDeptCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowArchivedDepts((v) => !v)}
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    {showArchivedDepts ? 'Hide Archived' : `Show Archived (${archivedDeptCount})`}
                  </button>
                )}
              </div>
              <input
                type="text"
                placeholder="Search department..."
                value={deptSearch}
                onChange={(e) => setDeptSearch(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs w-56"
              />
            </div>

            {editingDept && (
              <form onSubmit={handleSaveDeptEdit} className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 flex flex-wrap gap-2 items-center">
                <input
                  type="text"
                  value={editingDept.name}
                  onChange={(e) => setEditingDept({ ...editingDept, name: e.target.value })}
                  className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white flex-1"
                  required
                />
                <input
                  type="text"
                  value={editingDept.description}
                  placeholder="Description"
                  onChange={(e) => setEditingDept({ ...editingDept, description: e.target.value })}
                  className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white flex-1"
                />
                <button type="submit" className="bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold">
                  Save
                </button>
                <button type="button" onClick={() => setEditingDept(null)} className="text-slate-600 text-xs font-semibold px-2">
                  Cancel
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="p-2.5">Department</th>
                    <th className="p-2.5">Department Head</th>
                    <th className="p-2.5">Members</th>
                    <th className="p-2.5">Status</th>
                    <th className="p-2.5">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDepts.map((d) => (
                    <tr
                      key={d.id}
                      onClick={() => setSelectedDeptId(d.id)}
                      className={`cursor-pointer hover:bg-slate-50 ${selectedDeptId === d.id ? 'bg-indigo-50/60' : ''}`}
                    >
                      <td className="p-2.5">
                        <div className="font-semibold text-slate-900">{d.name}</div>
                        <div className="text-[11px] font-mono text-indigo-700">{d.code}</div>
                      </td>
                      <td className="p-2.5" onClick={(e) => e.stopPropagation()}>
                        {isSuperAdmin ? (
                          <select
                            value={d.head_user_uid || ''}
                            onChange={(e) => handleAssignHead(d.id, e.target.value)}
                            className="border border-slate-200 rounded-lg px-2 py-1 text-xs bg-white max-w-[200px]"
                          >
                            <option value="">Unassigned</option>
                            {users.map((u) => (
                              <option key={u.user_uid} value={u.user_uid}>
                                {u.name} ({u.role})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-slate-700 font-medium">{d.head_name || 'Unassigned'}</span>
                        )}
                      </td>
                      <td className="p-2.5 font-semibold">{d.member_count}</td>
                      <td className="p-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            d.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {d.is_active ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </td>
                      <td className="p-2.5 space-x-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDeptId(d.id);
                            setActiveTab('members');
                          }}
                          className="text-indigo-600 hover:underline font-semibold"
                        >
                          Members
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDeptId(d.id);
                            setActiveTab('matrix');
                          }}
                          className="text-emerald-700 hover:underline font-semibold"
                        >
                          Access
                        </button>
                        {isSuperAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditingDept({ id: d.id, name: d.name, description: d.description || '' })}
                              className="text-slate-600 hover:underline font-semibold"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleDeptStatus(d)}
                              className="text-amber-700 hover:underline font-semibold"
                            >
                              {d.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {isSuperAdmin && (
            <form onSubmit={handleCreateDept} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 h-fit">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Create Department</h2>
                <span className="text-[11px] font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">Super Admin</span>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Department Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Growth Marketing"
                  value={newDept.name}
                  onChange={(e) => setNewDept({ ...newDept, name: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Code (leave blank for auto)</label>
                <input
                  type="text"
                  placeholder="e.g. MKT or AUTO"
                  value={newDept.code}
                  onChange={(e) => setNewDept({ ...newDept, code: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Description</label>
                <input
                  type="text"
                  placeholder="Purpose of department"
                  value={newDept.description}
                  onChange={(e) => setNewDept({ ...newDept, description: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Assign Department Head</label>
                <select
                  value={newDept.head_user_uid}
                  onChange={(e) => setNewDept({ ...newDept, head_user_uid: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white"
                >
                  <option value="">Assign later...</option>
                  {users.map((u) => (
                    <option key={u.user_uid} value={u.user_uid}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>
              {overview && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-semibold text-slate-600">
                      Initial Menus &amp; Access ({newDeptModules.length}/{overview.registry.length})
                    </label>
                    <div className="flex gap-2 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setNewDeptModules(overview.registry.map((m) => m.module_id))}
                        className="text-indigo-600 hover:underline"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewDeptModules([])}
                        className="text-slate-500 hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-lg p-2 space-y-1 bg-slate-50">
                    {overview.registry.map((m) => (
                      <label key={m.module_id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newDeptModules.includes(m.module_id)}
                          onChange={(e) =>
                            setNewDeptModules((prev) =>
                              e.target.checked ? [...prev, m.module_id] : prev.filter((x) => x !== m.module_id)
                            )
                          }
                        />
                        <span>{m.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg py-2.5 text-xs font-bold shadow-sm">
                Create Department
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB 2: TEAM MEMBERS */}
      {activeTab === 'members' && selectedDept && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">
              Team Members — {selectedDept.name} ({members.length})
            </h2>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="p-2.5">Staff Member</th>
                  <th className="p-2.5">User ID</th>
                  <th className="p-2.5">System Role</th>
                  <th className="p-2.5">Dept Role</th>
                  <th className="p-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className="p-2.5">
                      <div className="font-semibold text-slate-900">{m.name}</div>
                      <div className="text-[11px] text-slate-500">{m.email}</div>
                    </td>
                    <td className="p-2.5 font-mono text-slate-600">{m.user_uid}</td>
                    <td className="p-2.5">{m.system_role}</td>
                    <td className="p-2.5">
                      <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold text-[10px]">
                        {m.department_role}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <button onClick={() => handleRemoveMember(m.user_uid)} className="text-rose-600 hover:underline font-semibold">
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
                {members.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-slate-400">
                      No members in this department yet. Use the form on the right to add people.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleAddMember} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 h-fit">
            <h2 className="text-sm font-bold text-slate-900">Add Person to {selectedDept.code}</h2>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Select Staff Member *</label>
              <select
                value={memberAdd.user_uid}
                onChange={(e) => setMemberAdd({ ...memberAdd, user_uid: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white"
                required
              >
                <option value="">Choose an employee / staff...</option>
                {directoryUsers
                  .filter((u) => u.role !== 'CLIENT' && u.role !== 'VENDOR')
                  .map((u) => (
                    <option key={u.user_uid} value={u.user_uid}>
                      {u.name} — {u.email} ({u.role})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Department Role</label>
              <select
                value={memberAdd.department_role}
                onChange={(e) => setMemberAdd({ ...memberAdd, department_role: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white"
              >
                <option value="MEMBER">MEMBER</option>
                <option value="MANAGER">MANAGER</option>
                {isSuperAdmin && <option value="ADMIN">ADMIN</option>}
                {isSuperAdmin && <option value="HEAD">HEAD</option>}
              </select>
            </div>
            <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg py-2.5 text-xs font-bold">
              Add to {selectedDept.code}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: MODULE ACCESS MATRIX */}
      {activeTab === 'matrix' && overview && selectedDept && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Module Access &amp; Delegation — {selectedDept.name}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                  {enabledModulesCount} / {overview.registry.length} Enabled
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Check the menus needed for this department, choose permission level &amp; scope, then click <strong>Save Department Access</strong> once.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Filter modules..."
                value={moduleSearch}
                onChange={(e) => setModuleSearch(e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs w-48"
              />
              {isSuperAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...draftPerms };
                      const nextDirty = { ...dirtyModules };
                      for (const m of filteredModules) {
                        const existing = next[m.module_id];
                        next[m.module_id] = {
                          module_id: m.module_id,
                          permission_level: existing?.permission_level && existing.permission_level !== 'NO_ACCESS' ? existing.permission_level : 'VIEW',
                          data_scope: existing?.data_scope || m.data_scope || 'DEPARTMENT',
                          is_explicit_deny: false,
                          can_delegate: existing?.can_delegate ?? true,
                        };
                        nextDirty[m.module_id] = true;
                      }
                      setDraftPerms(next);
                      setDirtyModules(nextDirty);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                  >
                    Select All Menus
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...draftPerms };
                      const nextDirty = { ...dirtyModules };
                      for (const m of filteredModules) {
                        next[m.module_id] = {
                          module_id: m.module_id,
                          permission_level: 'NO_ACCESS',
                          data_scope: next[m.module_id]?.data_scope || m.data_scope || 'DEPARTMENT',
                          is_explicit_deny: true,
                          can_delegate: false,
                        };
                        nextDirty[m.module_id] = true;
                      }
                      setDraftPerms(next);
                      setDirtyModules(nextDirty);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                  >
                    Clear All
                  </button>
                  {Object.values(dirtyModules).some(Boolean) && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftPerms(deptPerms);
                        setDirtyModules({});
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Reset
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={savingMatrix || !Object.values(dirtyModules).some(Boolean)}
                    onClick={handleSaveAllDeptPerms}
                    className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold shadow-sm"
                  >
                    {savingMatrix
                      ? 'Saving...'
                      : `Save Department Access (${Object.values(dirtyModules).filter(Boolean).length})`}
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="overflow-x-auto max-h-[540px] border border-slate-100 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase sticky top-0 z-10 border-b border-slate-200">
                <tr>
                  <th className="p-3 w-16 text-center">Menu</th>
                  <th className="p-3">Module &amp; Category</th>
                  <th className="p-3">Permission Level</th>
                  <th className="p-3">Data Scope</th>
                  <th className="p-3 text-center">Allow Head to Delegate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredModules.map((mod) => {
                  const cur = draftPerms[mod.module_id];
                  const curLvl = cur?.permission_level || 'NO_ACCESS';
                  const curScope = cur?.data_scope || mod.data_scope;
                  const curDeny = cur?.is_explicit_deny || false;
                  const curEnabled = Boolean(cur) && !curDeny && curLvl !== 'NO_ACCESS';
                  const curCanDelegate = cur?.can_delegate ?? true;
                  const isDirty = Boolean(dirtyModules[mod.module_id]);
                  return (
                    <tr key={mod.module_id} className={`hover:bg-slate-50/80 transition ${isDirty ? 'bg-amber-50/70' : curEnabled ? 'bg-white' : 'bg-slate-50/30'}`}>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          disabled={!isSuperAdmin}
                          checked={curEnabled}
                          onChange={(e) => {
                            if (e.target.checked) {
                              updateDraftPerm(mod.module_id, curLvl === 'NO_ACCESS' ? 'VIEW' : curLvl, curScope, false, curCanDelegate);
                            } else {
                              updateDraftPerm(mod.module_id, 'NO_ACCESS', curScope, true, false);
                            }
                          }}
                        />
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-900 flex items-center gap-2">
                          <span>{mod.name}</span>
                          {isDirty && <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">Modified</span>}
                        </div>
                        <div className="text-[11px] text-slate-500">{mod.category}</div>
                      </td>
                      <td className="p-3">
                        <select
                          disabled={!isSuperAdmin}
                          value={curLvl}
                          onChange={(e) => {
                            const nextLvl = e.target.value;
                            updateDraftPerm(mod.module_id, nextLvl, curScope, nextLvl === 'NO_ACCESS', nextLvl === 'NO_ACCESS' ? false : curCanDelegate);
                          }}
                          className={`border rounded-lg px-2.5 py-1.5 text-xs font-semibold bg-white disabled:bg-slate-100 ${
                            curLvl === 'NO_ACCESS' ? 'border-slate-200 text-slate-400' : 'border-indigo-200 text-indigo-900'
                          }`}
                        >
                          {overview.permission_levels
                            .filter((l) => isSuperAdmin || l !== 'SUPER_ADMIN')
                            .map((lvl) => (
                              <option key={lvl} value={lvl}>
                                {lvl}
                              </option>
                            ))}
                        </select>
                      </td>
                      <td className="p-3">
                        <select
                          disabled={!isSuperAdmin}
                          value={curScope}
                          onChange={(e) => updateDraftPerm(mod.module_id, curLvl, e.target.value, curDeny, curCanDelegate)}
                          className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs bg-white disabled:bg-slate-100"
                        >
                          {overview.data_scopes.map((sc) => (
                            <option key={sc} value={sc}>
                              {sc}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3 text-center">
                        {isSuperAdmin ? (
                          <input
                            type="checkbox"
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            disabled={!curEnabled}
                            checked={curCanDelegate}
                            onChange={(e) => updateDraftPerm(mod.module_id, curLvl, curScope, curDeny, e.target.checked)}
                          />
                        ) : (
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              curCanDelegate ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {curCanDelegate ? 'YES' : 'NO'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: STAFF ACCOUNTS & PERMISSIONS */}
      {activeTab === 'staff' && overview && (
        <div className="space-y-5">
          {isSuperAdmin ? (
            <CreateUserCard
              departments={departments}
              onCreated={async (msg) => {
                setStatusMsg(msg);
                await loadAll();
              }}
              onError={setErrorMsg}
            />
          ) : (
            selectedDept && (
              <CreateDeptStaffCard
                department={selectedDept}
                managerUid={currentUserUid}
                managerName={currentUser?.name || ''}
                onCreated={async (msg, createdUid) => {
                  setStatusMsg(msg);
                  await loadAll();
                  if (selectedDeptId) await loadDeptDetail(selectedDeptId);
                  if (createdUid) setSelectedUserUid(createdUid);
                }}
                onError={setErrorMsg}
              />
            )
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {isSuperAdmin ? `All Staff Accounts & Department Assignment (${filteredStaff.length})` : `Your Department Staff (${filteredStaff.length})`}
                </h2>
                <input
                  type="text"
                  placeholder="Search name, email, role, dept..."
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs w-56"
                />
              </div>
              <div className="overflow-x-auto max-h-[420px]">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase sticky top-0">
                    <tr>
                      <th className="p-2.5">Staff Member</th>
                      <th className="p-2.5">Role</th>
                      <th className="p-2.5">Department</th>
                      <th className="p-2.5">Access</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStaff.map((u) => {
                      const isExternal = u.role === 'CLIENT' || u.role === 'VENDOR';
                      return (
                        <tr key={u.user_uid} className={selectedUserUid === u.user_uid ? 'bg-indigo-50' : 'hover:bg-slate-50/70'}>
                          <td className="p-2.5">
                            <div className="font-semibold text-slate-900">{u.name}</div>
                            <div className="text-[11px] text-slate-500">
                              {u.email} • <span className="font-mono">{u.user_uid}</span>
                            </div>
                          </td>
                          <td className="p-2.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isExternal
                                  ? 'bg-amber-100 text-amber-800'
                                  : u.role === 'DIRECTOR'
                                    ? 'bg-indigo-100 text-indigo-800'
                                    : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {u.role}
                            </span>
                          </td>
                          <td className="p-2.5">
                            {isExternal ? (
                              <span className="text-[11px] text-slate-500 italic">External Portal Only</span>
                            ) : isSuperAdmin ? (
                              <select
                                value=""
                                onChange={(e) => handleAssignUserToDept(u.user_uid, e.target.value)}
                                className="border border-slate-200 rounded-lg px-2 py-1 text-xs bg-white max-w-[180px]"
                              >
                                <option value="">{u.department || 'Assign Dept...'}</option>
                                {departments
                                  .filter((d) => d.is_active)
                                  .map((d) => (
                                    <option key={d.id} value={d.id}>
                                      Assign → {d.code}
                                    </option>
                                  ))}
                              </select>
                            ) : (
                              <span>{u.department || '—'}</span>
                            )}
                          </td>
                          <td className="p-2.5">
                            {isExternal ? (
                              <span className="text-[11px] text-slate-400">Restricted</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSelectedUserUid(u.user_uid)}
                                className="text-indigo-600 hover:underline font-semibold"
                              >
                                Set Permissions
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <form onSubmit={handleSaveUserPerm} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 h-fit">
              <div className="border-b border-slate-100 pb-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {isSuperAdmin ? 'Grant Individual Staff Permission' : 'Delegate Staff Permission'}
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">Override or delegate module access within department ceilings.</p>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Staff Member *</label>
                <select
                  value={selectedUserUid}
                  onChange={(e) => setSelectedUserUid(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white"
                  required
                >
                  <option value="">Select Staff Member...</option>
                  {users
                    .filter((u) => u.role !== 'CLIENT' && u.role !== 'VENDOR' && (isSuperAdmin || u.user_uid !== currentUserUid))
                    .map((u) => (
                      <option key={u.user_uid} value={u.user_uid}>
                        {u.name} ({u.user_uid})
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Module</label>
                  <select value={userModId} onChange={(e) => setUserModId(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white">
                    {(isSuperAdmin
                      ? overview.registry
                      : overview.registry.filter((m) => Boolean(delegatableByModule[m.module_id]))
                    ).map((m) => (
                      <option key={m.module_id} value={m.module_id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Level</label>
                  <select value={userModLevel} onChange={(e) => setUserModLevel(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white">
                    {overview.permission_levels
                      .filter((l, idx) => isSuperAdmin || (l !== 'SUPER_ADMIN' && idx <= selectedDeptModCapIdx))
                      .map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
              <div className="flex items-end justify-between gap-3">
                <div className="flex-1">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Data Scope</label>
                  <select value={userModScope} onChange={(e) => setUserModScope(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white">
                    {overview.data_scopes.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-rose-700 pb-2">
                  <input type="checkbox" checked={userModDeny} onChange={(e) => setUserModDeny(e.target.checked)} />
                  Explicit Deny
                </label>
              </div>
              <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg px-4 py-2.5 text-xs font-bold shadow-sm">
                Apply Staff Permission
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 5: WORKFLOWS & DASHBOARD */}
      {activeTab === 'workflows' && selectedDept && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleSaveWorkflow} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Approval Workflow — {selectedDept.name}</h2>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Workflow Type</label>
                <select
                  value={wfForm.workflow_type}
                  onChange={(e) => setWfForm({ ...wfForm, workflow_type: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white"
                >
                  <option value="LEAVE_APPROVAL">LEAVE_APPROVAL (HR)</option>
                  <option value="EXPENSE_APPROVAL">EXPENSE_APPROVAL (Finance)</option>
                  <option value="INCIDENT_ESCALATION">INCIDENT_ESCALATION (Cyber Security)</option>
                  <option value="PURCHASE_APPROVAL">PURCHASE_APPROVAL (Procurement)</option>
                  <option value="CAMPAIGN_APPROVAL">CAMPAIGN_APPROVAL (Marketing - Config Only)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Workflow Name</label>
                <input
                  type="text"
                  value={wfForm.name}
                  onChange={(e) => setWfForm({ ...wfForm, name: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs"
                  placeholder="Workflow Name"
                  required
                />
              </div>
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Stage 1 Name</label>
                    <input type="text" value={wfForm.stage1} onChange={(e) => setWfForm({ ...wfForm, stage1: e.target.value })} className="w-full border border-slate-200 rounded px-2 py-1.5" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Stage 1 Role</label>
                    <input type="text" value={wfForm.role1} onChange={(e) => setWfForm({ ...wfForm, role1: e.target.value })} className="w-full border border-slate-200 rounded px-2 py-1.5" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Stage 2 Name</label>
                    <input type="text" value={wfForm.stage2} onChange={(e) => setWfForm({ ...wfForm, stage2: e.target.value })} className="w-full border border-slate-200 rounded px-2 py-1.5" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Stage 2 Role</label>
                    <input type="text" value={wfForm.role2} onChange={(e) => setWfForm({ ...wfForm, role2: e.target.value })} className="w-full border border-slate-200 rounded px-2 py-1.5" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Stage 3 Name</label>
                    <input type="text" value={wfForm.stage3} onChange={(e) => setWfForm({ ...wfForm, stage3: e.target.value })} className="w-full border border-slate-200 rounded px-2 py-1.5" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Stage 3 Role</label>
                    <input type="text" value={wfForm.role3} onChange={(e) => setWfForm({ ...wfForm, role3: e.target.value })} className="w-full border border-slate-200 rounded px-2 py-1.5" />
                  </div>
                </div>
              </div>
              <button type="submit" className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg py-2 text-xs font-bold shadow-sm">
                Save Department Workflow
              </button>
            </form>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-bold text-slate-900">
                Active Workflows ({workflows.length}) &amp; Dept Roles ({deptRoles.length})
              </h2>
              {workflows.map((w) => (
                <div key={w.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <div className="font-bold text-indigo-700">
                    {w.workflow_type} — {w.name}
                  </div>
                  <div className="text-slate-600 mt-1">
                    {w.stages.map((s) => `${s.stage_order}. ${s.stage_name} (${s.responsible_role})`).join(' → ')}
                  </div>
                </div>
              ))}
              <form onSubmit={handleCreateDeptRole} className="pt-3 border-t border-slate-200 flex gap-2">
                <input
                  type="text"
                  placeholder="Role Code"
                  value={newRoleForm.role_code}
                  onChange={(e) => setNewRoleForm({ ...newRoleForm, role_code: e.target.value })}
                  className="border border-slate-200 rounded px-2 py-1.5 text-xs w-28"
                  required
                />
                <input
                  type="text"
                  placeholder="Role Name"
                  value={newRoleForm.role_name}
                  onChange={(e) => setNewRoleForm({ ...newRoleForm, role_name: e.target.value })}
                  className="border border-slate-200 rounded px-2 py-1.5 text-xs flex-1"
                  required
                />
                <button type="submit" className="bg-slate-800 text-white rounded px-3 py-1.5 text-xs font-bold">
                  Add Role
                </button>
              </form>
              {templates.length > 0 && (
                <div className="pt-2 flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-slate-600">Apply Template:</span>
                  {templates.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleApplyTemplate(t.id)}
                      className="px-2.5 py-1 rounded bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-200"
                    >
                      {t.code}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Department Dashboard — {selectedDept.name}</h2>
              <select
                value={dashConfig.data_scope}
                onChange={(e) => handleSaveDashConfig(dashConfig.widgets, e.target.value)}
                className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-white"
              >
                {(overview?.data_scopes || ['DEPARTMENT', 'TEAM', 'ORGANIZATION']).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
              {['dept_headcount', 'dept_members', 'dept_workflows', 'dept_notifications', 'dept_kpis', 'pending_approvals'].map((w) => {
                const enabled = dashConfig.widgets.includes(w);
                return (
                  <label key={w} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) => {
                        const next = e.target.checked ? [...dashConfig.widgets, w] : dashConfig.widgets.filter((x) => x !== w);
                        handleSaveDashConfig(next, dashConfig.data_scope);
                      }}
                    />
                    <span className="font-mono">{w}</span>
                  </label>
                );
              })}
            </div>
            {dashData?.metrics && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] uppercase text-slate-500 font-semibold">Members</div>
                  <div className="text-2xl font-bold text-slate-900">{dashData.metrics.member_count}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] uppercase text-slate-500 font-semibold">Active Workflows</div>
                  <div className="text-2xl font-bold text-indigo-600">{dashData.metrics.active_workflows}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] uppercase text-slate-500 font-semibold">Module Rules</div>
                  <div className="text-2xl font-bold text-emerald-600">{dashData.metrics.configured_module_rules}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] uppercase text-slate-500 font-semibold">Dept Roles</div>
                  <div className="text-2xl font-bold text-slate-900">{dashData.metrics.department_roles}</div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: AUDIT HISTORY */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Immutable Organization &amp; Permission Audit History</h2>
          <div className="overflow-x-auto max-h-[450px]">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="p-2">Timestamp</th>
                  <th className="p-2">Actor</th>
                  <th className="p-2">Action</th>
                  <th className="p-2">Target</th>
                  <th className="p-2">Previous</th>
                  <th className="p-2">New</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((a) => (
                  <tr key={a.id}>
                    <td className="p-2 font-mono text-[11px]">{a.created_at?.slice(0, 19).replace('T', ' ')}</td>
                    <td className="p-2">
                      {a.actor_email} ({a.actor_user_uid})
                    </td>
                    <td className="p-2 font-bold text-indigo-700">{a.action}</td>
                    <td className="p-2 font-mono">
                      {a.target_type}:{a.target_id}
                    </td>
                    <td className="p-2 text-slate-500 max-w-xs truncate">{a.previous_value || '—'}</td>
                    <td className="p-2 text-slate-800 max-w-xs truncate">{a.new_value || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
