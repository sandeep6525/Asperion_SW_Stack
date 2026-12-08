import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { downloadWithAuth } from '../utils/authenticatedDownload';
import { formatINR } from '../utils/formatters';

type PortalTab = 'profile' | 'attendance' | 'compensation' | 'work' | 'directory';

interface EmployeeProfileData {
  employee_id: string | null;
  emp_db_id: number | null;
  user_uid: string | null;
  full_name: string;
  official_email: string | null;
  personal_email: string | null;
  phone: string | null;
  designation: string | null;
  department: string | null;
  reporting_manager: string | null;
  employment_type: string | null;
  employment_status: string | null;
  work_location: string | null;
  work_location_type: string | null;
  date_of_joining: string | null;
  probation_status: string | null;
  avatar_url: string | null;
  role: string;
  blood_group: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  residential_address: string | null;
  has_employee_record: boolean;
  statutory: {
    pan_number: string | null;
    aadhaar_number: string | null;
    uan_number: string | null;
    esic_number: string | null;
    bank_name: string | null;
    bank_account_number: string | null;
    bank_ifsc: string | null;
  } | null;
  compensation: {
    annual_ctc: number;
    monthly_ctc: number;
    basic_salary: number;
    hra: number;
    special_allowance: number;
    gross_salary: number;
    employer_pf: number;
    employee_pf: number;
    professional_tax: number;
    estimated_tds: number;
    total_deductions: number;
    net_in_hand: number;
    effective_from: string;
  } | null;
  payroll_records: Array<{
    id: number;
    payroll_cycle: string;
    payable_days: number;
    earned_gross: number;
    net_paid: number;
    status: string;
  }>;
}

interface EmployeeBundle {
  profile: EmployeeProfileData;
  attendance?: {
    today: { date: string; status: string; clock_in: string | null; clock_out: string | null; hours: number | null } | null;
    present_this_month: number;
    monthly_records_count: number;
    avg_hours: number | null;
    recent: Array<{ id: number; date: string; status: string; hours: number | null; geofence_verified: boolean }>;
  };
  leaves?: {
    balance: { earned_leave_remaining: number; casual_leave_remaining: number; sick_leave_remaining: number } | null;
    requests: Array<{ id: number; leave_type: string; start_date: string; end_date: string; total_days: number; status: string; reason: string }>;
  };
  tasks?: Array<{ id: number; wbs_code: string; task_name: string; status: string; priority: string; due_date: string | null }>;
  projects?: Array<{ id: number; project_code: string; name: string; status: string; priority: string; client_name: string }>;
  training?: {
    total_enrollments: number;
    completed: number;
    hours_spent: number;
    items: Array<{ id: number; module_title: string; status: string; score_pct: number | null; hours_spent: number | null; certificate_id: string | null }>;
  };
  assets?: Array<{ id: number; asset_tag: string | null; name: string; category: string | null; status: string | null }>;
  tickets?: Array<{ id: number; ticket_number: string; subject: string; status: string; priority: string; created_at: string | null }>;
  notifications?: Array<{ id: number; title: string; message: string; severity: string; module_source: string; created_at: string | null }>;
  capabilities?: {
    role: string;
    is_super_admin: boolean;
    is_hr_admin: boolean;
    is_dept_head: boolean;
    can_view_directory: boolean;
    can_manage_employees: boolean;
    can_view_compensation: boolean;
    managed_departments: string[];
  };
}

interface DirectoryRow {
  employee_id: string;
  emp_db_id: number | null;
  user_uid: string | null;
  full_name: string;
  official_email: string;
  designation: string | null;
  department: string | null;
  reporting_manager: string | null;
  employment_type: string | null;
  employment_status: string | null;
  work_location: string | null;
  date_of_joining: string | null;
  role: string;
  has_employee_record: boolean;
}

interface AuditItem {
  id: number;
  actor_email: string;
  actor_role: string;
  action: string;
  target_id: string;
  previous_value: string | null;
  new_value: string | null;
  created_at: string | null;
}

const valOrEmpty = (v: string | null | undefined, fallback = 'No records available') =>
  v && v.trim() ? v : fallback;

const initialsFor = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'AS';

export const EmployeePortalView: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<PortalTab>('profile');
  const [myBundle, setMyBundle] = useState<EmployeeBundle | null>(null);
  const [viewedBundle, setViewedBundle] = useState<EmployeeBundle | null>(null);
  const [directory, setDirectory] = useState<DirectoryRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Directory filters
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [desigFilter, setDesigFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Modals
  const [modal, setModal] = useState<'leave' | 'ticket' | 'edit_profile' | 'create_emp' | null>(null);
  const [leaveForm, setLeaveForm] = useState({
    leave_type: 'Earned Leave (EL)',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    total_days: '1',
    reason: '',
  });
  const [ticketForm, setTicketForm] = useState({
    department: 'IT_INFRASTRUCTURE',
    category: 'Hardware & Access',
    subject: '',
    priority: 'P3-Medium',
    description: '',
  });
  const [editForm, setEditForm] = useState({
    full_name: '',
    designation: '',
    department: '',
    reporting_manager: '',
    employment_type: 'Full-Time',
    employment_status: 'Active',
    work_location: '',
    phone: '',
    personal_email: '',
    residential_address: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    avatar_url: '',
  });
  const [createForm, setCreateForm] = useState({
    full_name: '',
    official_email: '',
    designation: '',
    department: '',
    reporting_manager: '',
    employment_type: 'Full-Time',
    work_location: 'Bangalore',
    phone: '',
  });

  const notify = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadMyProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get<EmployeeBundle>('/api/v1/employees/me');
      setMyBundle(res.data);
      setViewedBundle(null);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      setError(e.response?.data?.detail || e.message || 'Failed to load employee profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDirectory = useCallback(async () => {
    try {
      const res = await axios.get<DirectoryRow[]>('/api/v1/employees');
      setDirectory(res.data || []);
    } catch {
      setDirectory([]);
    }
  }, []);

  useEffect(() => {
    loadMyProfile();
  }, [loadMyProfile]);

  useEffect(() => {
    if (myBundle?.capabilities?.can_view_directory) {
      loadDirectory();
    }
  }, [myBundle?.capabilities?.can_view_directory, loadDirectory]);

  const activeBundle = viewedBundle || myBundle;
  const profile = activeBundle?.profile;
  const caps = myBundle?.capabilities;
  const isViewingSelf = !viewedBundle || viewedBundle.profile.user_uid === myBundle?.profile.user_uid;

  const openEmployeeDetail = async (employeeId: string) => {
    setBusy(true);
    setError(null);
    try {
      const [profRes, audRes] = await Promise.all([
        axios.get<EmployeeBundle>(`/api/v1/employees/${encodeURIComponent(employeeId)}`),
        axios.get<AuditItem[]>(`/api/v1/employees/${encodeURIComponent(employeeId)}/audit-logs`).catch(() => ({ data: [] })),
      ]);
      setViewedBundle(profRes.data);
      setAuditLogs(audRes.data || []);
      setActiveTab('profile');
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      notify('error', e.response?.data?.detail || e.message || 'Access denied.');
    } finally {
      setBusy(false);
    }
  };

  const openEditModal = () => {
    if (!profile) return;
    setEditForm({
      full_name: profile.full_name || '',
      designation: profile.designation || '',
      department: profile.department || '',
      reporting_manager: profile.reporting_manager || '',
      employment_type: profile.employment_type || 'Full-Time',
      employment_status: profile.employment_status || 'Active',
      work_location: profile.work_location || '',
      phone: profile.phone || '',
      personal_email: profile.personal_email || '',
      residential_address: profile.residential_address || '',
      emergency_contact_name: profile.emergency_contact_name || '',
      emergency_contact_phone: profile.emergency_contact_phone || '',
      avatar_url: profile.avatar_url || '',
    });
    setModal('edit_profile');
  };

  const handleSaveProfileEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    const targetId = profile.employee_id || profile.user_uid;
    if (!targetId) return;
    setBusy(true);
    try {
      const canManage = Boolean(caps?.can_manage_employees);
      const payload = canManage
        ? editForm
        : {
            phone: editForm.phone || null,
            personal_email: editForm.personal_email || null,
            residential_address: editForm.residential_address || null,
            emergency_contact_name: editForm.emergency_contact_name || null,
            emergency_contact_phone: editForm.emergency_contact_phone || null,
            avatar_url: editForm.avatar_url || null,
          };
      await axios.put(`/api/v1/employees/${encodeURIComponent(targetId)}`, payload);
      setModal(null);
      notify('success', `Updated profile for ${editForm.full_name || profile.full_name}.`);
      if (isViewingSelf) {
        await loadMyProfile();
        await refreshProfile();
      } else {
        await openEmployeeDetail(targetId);
      }
      if (caps?.can_view_directory) await loadDirectory();
    } catch (err: unknown) {
      const ex = err as { response?: { data?: { detail?: string } }; message?: string };
      notify('error', ex.response?.data?.detail || ex.message || 'Failed to update profile.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/employees', createForm);
      setModal(null);
      setCreateForm({
        full_name: '',
        official_email: '',
        designation: '',
        department: '',
        reporting_manager: '',
        employment_type: 'Full-Time',
        work_location: 'Bangalore',
        phone: '',
      });
      notify('success', `Created employee record for ${createForm.full_name}.`);
      await loadDirectory();
    } catch (err: unknown) {
      const ex = err as { response?: { data?: { detail?: string } }; message?: string };
      notify('error', ex.response?.data?.detail || ex.message || 'Failed to create employee record.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickClockIn = async () => {
    if (!profile?.employee_id || !profile.has_employee_record) {
      notify('error', 'No HRMS employee attendance profile linked to this account.');
      return;
    }
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/portals/employee/quick-clock-in', {
        emp_code: profile.employee_id,
        latitude: 13.03582,
        longitude: 77.65341,
        in_source: 'ESS_PORTAL',
      });
      notify('success', res.data?.message || 'Attendance punch recorded.');
      await loadMyProfile();
    } catch (err: unknown) {
      const ex = err as { response?: { data?: { detail?: string } }; message?: string };
      notify('error', ex.response?.data?.detail || ex.message || 'Failed to record attendance.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.employee_id) return;
    setBusy(true);
    try {
      await axios.post('/api/v1/portals/employee/apply-leave', {
        emp_code: profile.employee_id,
        leave_type: leaveForm.leave_type,
        start_date: leaveForm.start_date,
        end_date: leaveForm.end_date,
        total_days: Number(leaveForm.total_days) || 1,
        reason: leaveForm.reason.trim(),
      });
      setModal(null);
      setLeaveForm((p) => ({ ...p, reason: '' }));
      notify('success', 'Leave request submitted.');
      await loadMyProfile();
    } catch (err: unknown) {
      const ex = err as { response?: { data?: { detail?: string } }; message?: string };
      notify('error', ex.response?.data?.detail || ex.message || 'Failed to apply leave.');
    } finally {
      setBusy(false);
    }
  };

  const handleRaiseTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.employee_id) return;
    setBusy(true);
    try {
      await axios.post('/api/v1/portals/employee/raise-ticket', {
        emp_code: profile.employee_id,
        ...ticketForm,
      });
      setModal(null);
      setTicketForm({ department: 'IT_INFRASTRUCTURE', category: 'Hardware & Access', subject: '', priority: 'P3-Medium', description: '' });
      notify('success', 'Support ticket raised.');
      await loadMyProfile();
    } catch (err: unknown) {
      const ex = err as { response?: { data?: { detail?: string } }; message?: string };
      notify('error', ex.response?.data?.detail || ex.message || 'Failed to raise ticket.');
    } finally {
      setBusy(false);
    }
  };

  const uniqueDepts = useMemo(() => Array.from(new Set(directory.map((d) => d.department).filter(Boolean) as string[])).sort(), [directory]);
  const uniqueDesigs = useMemo(() => Array.from(new Set(directory.map((d) => d.designation).filter(Boolean) as string[])).sort(), [directory]);
  const uniqueStatuses = useMemo(() => Array.from(new Set(directory.map((d) => d.employment_status).filter(Boolean) as string[])).sort(), [directory]);

  const filteredDirectory = useMemo(() => {
    return directory.filter((r) => {
      if (deptFilter && (r.department || '') !== deptFilter) return false;
      if (desigFilter && (r.designation || '') !== desigFilter) return false;
      if (statusFilter && (r.employment_status || '') !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        (r.full_name || '').toLowerCase().includes(q) ||
        (r.official_email || '').toLowerCase().includes(q) ||
        (r.employee_id || '').toLowerCase().includes(q) ||
        (r.designation || '').toLowerCase().includes(q) ||
        (r.department || '').toLowerCase().includes(q)
      );
    });
  }, [directory, deptFilter, desigFilter, statusFilter, search]);

  if (loading && !activeBundle) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-36 rounded-2xl bg-slate-200" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-56 rounded-xl bg-slate-200" />
          <div className="h-56 rounded-xl bg-slate-200" />
        </div>
      </div>
    );
  }

  if (error && !activeBundle) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-rose-800 text-sm font-semibold">
        {error}
      </div>
    );
  }

  if (!activeBundle || !profile) {
    return null;
  }

  const tabs: Array<{ id: PortalTab; label: string; icon: string }> = [
    { id: 'profile', label: isViewingSelf ? 'My Profile & Overview' : 'Employee Profile', icon: 'fa-id-card' },
    { id: 'attendance', label: 'Attendance & Leaves', icon: 'fa-calendar-check' },
    { id: 'work', label: 'Tasks, Projects & Assets', icon: 'fa-briefcase' },
    { id: 'compensation', label: 'Compensation & Statutory', icon: 'fa-indian-rupee-sign' },
    ...(caps?.can_view_directory
      ? [{ id: 'directory' as PortalTab, label: caps.is_hr_admin ? 'Employee Directory (Admin)' : 'Department Team Directory', icon: 'fa-users' }]
      : []),
  ];

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            feedback.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="font-bold">×</button>
        </div>
      )}

      {/* Viewing Someone Else Banner */}
      {!isViewingSelf && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs">
          <span className="font-semibold text-indigo-900">
            Viewing profile: <strong>{profile.full_name}</strong> ({profile.employee_id})
          </span>
          <button
            type="button"
            onClick={() => {
              setViewedBundle(null);
              setAuditLogs([]);
            }}
            className="px-3 py-1 rounded-lg bg-indigo-600 text-white font-bold hover:bg-indigo-700"
          >
            ← Back to My Profile ({user?.name})
          </button>
        </div>
      )}

      {/* Profile Header */}
      <div className="rounded-2xl bg-slate-900 text-white p-6 border border-slate-800 shadow-lg">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.full_name} className="w-16 h-16 rounded-2xl object-cover border border-slate-700" />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-600 to-cyan-500 flex items-center justify-center text-xl font-bold shadow-md shrink-0">
                {initialsFor(profile.full_name)}
              </div>
            )}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold">{profile.full_name}</h1>
                <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-cyan-300 font-mono text-[11px]">
                  {valOrEmpty(profile.employee_id, '—')}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  profile.employment_status === 'Active' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                }`}>
                  {valOrEmpty(profile.employment_status, 'Active')}
                </span>
              </div>
              <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span><i className="fa-solid fa-briefcase mr-1 text-indigo-400" />{valOrEmpty(profile.designation, 'Designation not set')}</span>
                <span><i className="fa-solid fa-building mr-1 text-indigo-400" />{valOrEmpty(profile.department, 'Department not assigned')}</span>
                <span><i className="fa-solid fa-envelope mr-1 text-indigo-400" />{valOrEmpty(profile.official_email)}</span>
              </div>
              <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>Manager: <strong className="text-slate-200">{valOrEmpty(profile.reporting_manager, 'Not assigned')}</strong></span>
                <span>Location: <strong className="text-slate-200">{valOrEmpty(profile.work_location, 'Not specified')}</strong></span>
                <span>Joined: <strong className="text-slate-200">{valOrEmpty(profile.date_of_joining, 'Not specified')}</strong></span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(isViewingSelf || caps?.can_manage_employees) && (
              <button
                type="button"
                onClick={openEditModal}
                className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold"
              >
                <i className="fa-solid fa-pen mr-1.5" />{caps?.can_manage_employees ? 'Edit Profile' : 'Edit Contact'}
              </button>
            )}
            {isViewingSelf && profile.has_employee_record && profile.employee_id && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleQuickClockIn}
                  className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold disabled:opacity-50"
                >
                  <i className="fa-solid fa-fingerprint mr-1.5" />Clock In / Out
                </button>
                <button
                  type="button"
                  onClick={() => setModal('leave')}
                  className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold"
                >
                  <i className="fa-solid fa-calendar-plus mr-1.5" />Apply Leave
                </button>
                <button
                  type="button"
                  onClick={() => setModal('ticket')}
                  className="px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-bold"
                >
                  <i className="fa-solid fa-headset mr-1.5" />Raise Ticket
                </button>
                <button
                  type="button"
                  onClick={() => downloadWithAuth(`/api/v1/portals/employee/id-card-html?emp_code=${encodeURIComponent(profile.employee_id || '')}`, undefined, true).catch(() => {})}
                  className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-300 text-xs font-semibold"
                >
                  <i className="fa-solid fa-id-card mr-1.5" />ID Card
                </button>
              </>
            )}
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-800 flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                activeTab === t.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <i className={`fa-solid ${t.icon}`} />
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: PROFILE & OVERVIEW */}
      {activeTab === 'profile' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Personal Information */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">Personal Information</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div><dt className="text-slate-500">Full Name</dt><dd className="font-semibold text-slate-900">{valOrEmpty(profile.full_name)}</dd></div>
                <div><dt className="text-slate-500">Official Email</dt><dd className="font-semibold text-slate-900">{valOrEmpty(profile.official_email)}</dd></div>
                <div><dt className="text-slate-500">Contact Number</dt><dd className="font-semibold text-slate-900">{valOrEmpty(profile.phone)}</dd></div>
                <div><dt className="text-slate-500">Personal Email</dt><dd className="font-semibold text-slate-900">{valOrEmpty(profile.personal_email)}</dd></div>
                <div><dt className="text-slate-500">Blood Group</dt><dd className="font-semibold text-slate-900">{valOrEmpty(profile.blood_group)}</dd></div>
                <div><dt className="text-slate-500">Emergency Contact</dt><dd className="font-semibold text-slate-900">{profile.emergency_contact_name ? `${profile.emergency_contact_name} (${profile.emergency_contact_phone || '—'})` : 'No records available'}</dd></div>
                <div className="sm:col-span-2"><dt className="text-slate-500">Residential Address</dt><dd className="font-semibold text-slate-900">{valOrEmpty(profile.residential_address)}</dd></div>
              </dl>
            </div>

            {/* Employment Information */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">Employment Information</h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div><dt className="text-slate-500">Employee ID</dt><dd className="font-mono font-semibold text-indigo-700">{valOrEmpty(profile.employee_id)}</dd></div>
                <div><dt className="text-slate-500">Department</dt><dd className="font-semibold text-slate-900">{valOrEmpty(profile.department)}</dd></div>
                <div><dt className="text-slate-500">Designation</dt><dd className="font-semibold text-slate-900">{valOrEmpty(profile.designation)}</dd></div>
                <div><dt className="text-slate-500">Employment Type</dt><dd className="font-semibold text-slate-900">{valOrEmpty(profile.employment_type)}</dd></div>
                <div><dt className="text-slate-500">Joining Date</dt><dd className="font-semibold text-slate-900">{valOrEmpty(profile.date_of_joining)}</dd></div>
                <div><dt className="text-slate-500">Reporting Manager</dt><dd className="font-semibold text-slate-900">{valOrEmpty(profile.reporting_manager)}</dd></div>
                <div><dt className="text-slate-500">Work Location</dt><dd className="font-semibold text-slate-900">{valOrEmpty(profile.work_location)}</dd></div>
                <div><dt className="text-slate-500">Employment Status</dt><dd className="font-semibold text-slate-900">{valOrEmpty(profile.employment_status)}</dd></div>
              </dl>
            </div>
          </div>

          {/* Dashboard KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-slate-500">Today&apos;s Attendance</div>
              <div className="text-lg font-bold text-slate-900 mt-1">{activeBundle.attendance?.today?.status || 'Not Punched'}</div>
              <div className="text-xs text-slate-500">{activeBundle.attendance?.present_this_month ?? 0} days this month</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-slate-500">Leave Balance (EL / CL)</div>
              <div className="text-lg font-bold text-indigo-600 mt-1">
                {activeBundle.leaves?.balance ? `${activeBundle.leaves.balance.earned_leave_remaining} / ${activeBundle.leaves.balance.casual_leave_remaining}` : 'N/A'}
              </div>
              <div className="text-xs text-slate-500">{activeBundle.leaves?.requests.length ?? 0} total requests</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-slate-500">Assigned Tasks &amp; Projects</div>
              <div className="text-lg font-bold text-slate-900 mt-1">{(activeBundle.tasks?.length ?? 0)} / {(activeBundle.projects?.length ?? 0)}</div>
              <div className="text-xs text-slate-500">Active work items</div>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <div className="text-[11px] font-semibold uppercase text-slate-500">Training &amp; IT Assets</div>
              <div className="text-lg font-bold text-emerald-600 mt-1">{activeBundle.training?.completed ?? 0} / {activeBundle.assets?.length ?? 0}</div>
              <div className="text-xs text-slate-500">{activeBundle.training?.hours_spent ?? 0} hrs learned</div>
            </div>
          </div>

          {/* Recent Notifications */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Recent Notifications</h2>
            {activeBundle.notifications && activeBundle.notifications.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {activeBundle.notifications.slice(0, 6).map((n) => (
                  <div key={n.id} className="py-2.5 flex items-start justify-between gap-4 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">{n.title}</div>
                      <div className="text-slate-600">{n.message}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">{n.module_source}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No records available</p>
            )}
          </div>

          {/* Audit History when viewing an employee */}
          {!isViewingSelf && auditLogs.length > 0 && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Employee Activity &amp; Audit History</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr><th className="p-2">Timestamp</th><th className="p-2">Actor</th><th className="p-2">Action</th><th className="p-2">Details</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLogs.map((a) => (
                      <tr key={a.id}>
                        <td className="p-2 font-mono text-[11px]">{a.created_at?.slice(0, 19).replace('T', ' ')}</td>
                        <td className="p-2">{a.actor_email}</td>
                        <td className="p-2 font-bold text-indigo-700">{a.action}</td>
                        <td className="p-2 text-slate-600 truncate max-w-md">{a.new_value || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ATTENDANCE & LEAVES */}
      {activeTab === 'attendance' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Monthly Attendance Log</h2>
            {activeBundle.attendance && activeBundle.attendance.recent.length > 0 ? (
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr><th className="p-2">Date</th><th className="p-2">Status</th><th className="p-2">Hours</th><th className="p-2">Geofence</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeBundle.attendance.recent.map((a) => (
                    <tr key={a.id}>
                      <td className="p-2 font-mono">{a.date}</td>
                      <td className="p-2 font-semibold">{a.status}</td>
                      <td className="p-2">{a.hours ?? '—'}</td>
                      <td className="p-2">{a.geofence_verified ? 'Verified' : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-xs text-slate-500">No records available</p>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Leave Requests</h2>
            {activeBundle.leaves && activeBundle.leaves.requests.length > 0 ? (
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr><th className="p-2">Type</th><th className="p-2">Dates</th><th className="p-2">Days</th><th className="p-2">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeBundle.leaves.requests.map((l) => (
                    <tr key={l.id}>
                      <td className="p-2 font-semibold">{l.leave_type}</td>
                      <td className="p-2 font-mono">{l.start_date} → {l.end_date}</td>
                      <td className="p-2">{l.total_days}</td>
                      <td className="p-2">{l.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-xs text-slate-500">No records available</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: TASKS, PROJECTS, TRAINING & ASSETS */}
      {activeTab === 'work' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Assigned Tasks &amp; Projects</h2>
            {(activeBundle.tasks?.length || 0) > 0 || (activeBundle.projects?.length || 0) > 0 ? (
              <div className="space-y-2 text-xs">
                {activeBundle.projects?.map((p) => (
                  <div key={p.id} className="p-2.5 rounded-lg bg-indigo-50/60 border border-indigo-100 flex justify-between">
                    <span className="font-semibold text-slate-900">{p.project_code} — {p.name}</span>
                    <span className="text-indigo-700 font-bold">{p.status}</span>
                  </div>
                ))}
                {activeBundle.tasks?.map((t) => (
                  <div key={t.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex justify-between">
                    <span>{t.task_name}</span>
                    <span className="font-semibold text-slate-600">{t.status}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">No records available</p>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 mb-2">Assigned IT Assets</h2>
              {activeBundle.assets && activeBundle.assets.length > 0 ? (
                <div className="space-y-1.5 text-xs">
                  {activeBundle.assets.map((a) => (
                    <div key={a.id} className="p-2 rounded bg-slate-50 border border-slate-100 flex justify-between">
                      <span className="font-semibold">{a.name} ({a.asset_tag || '—'})</span>
                      <span className="text-slate-600">{a.status || 'Assigned'}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No records available</p>
              )}
            </div>

            <div>
              <h2 className="text-sm font-bold text-slate-900 mb-2">Training Progress</h2>
              {activeBundle.training && activeBundle.training.items.length > 0 ? (
                <div className="space-y-1.5 text-xs">
                  {activeBundle.training.items.map((tr) => (
                    <div key={tr.id} className="p-2 rounded bg-slate-50 border border-slate-100 flex justify-between">
                      <span className="font-semibold">{tr.module_title}</span>
                      <span className="text-emerald-700 font-bold">{tr.status}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No records available</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: COMPENSATION & STATUTORY */}
      {activeTab === 'compensation' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Salary Structure</h2>
            {profile.compensation ? (
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div><dt className="text-slate-500">Annual CTC</dt><dd className="font-bold text-slate-900">{formatINR(profile.compensation.annual_ctc)}</dd></div>
                <div><dt className="text-slate-500">Monthly Gross</dt><dd className="font-bold text-slate-900">{formatINR(profile.compensation.gross_salary)}</dd></div>
                <div><dt className="text-slate-500">Basic Salary</dt><dd className="font-semibold">{formatINR(profile.compensation.basic_salary)}</dd></div>
                <div><dt className="text-slate-500">HRA</dt><dd className="font-semibold">{formatINR(profile.compensation.hra)}</dd></div>
                <div><dt className="text-slate-500">Total Deductions</dt><dd className="font-semibold text-rose-700">{formatINR(profile.compensation.total_deductions)}</dd></div>
                <div><dt className="text-slate-500">Net In-Hand</dt><dd className="font-bold text-emerald-700">{formatINR(profile.compensation.net_in_hand)}</dd></div>
              </dl>
            ) : (
              <p className="text-xs text-slate-500">No records available</p>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-sm font-bold text-slate-900 mb-3">Statutory &amp; Bank Details</h2>
            {profile.statutory ? (
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div><dt className="text-slate-500">PAN</dt><dd className="font-mono font-semibold">{valOrEmpty(profile.statutory.pan_number)}</dd></div>
                <div><dt className="text-slate-500">UAN</dt><dd className="font-mono font-semibold">{valOrEmpty(profile.statutory.uan_number)}</dd></div>
                <div><dt className="text-slate-500">Bank Name</dt><dd className="font-semibold">{valOrEmpty(profile.statutory.bank_name)}</dd></div>
                <div><dt className="text-slate-500">Account / IFSC</dt><dd className="font-mono font-semibold">{profile.statutory.bank_account_number ? `${profile.statutory.bank_account_number} (${profile.statutory.bank_ifsc || '—'})` : 'No records available'}</dd></div>
              </dl>
            ) : (
              <p className="text-xs text-slate-500">No records available</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: ADMIN / DEPT HEAD DIRECTORY */}
      {activeTab === 'directory' && caps?.can_view_directory && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {caps.is_hr_admin ? `Organization Employee Directory (${filteredDirectory.length})` : `Authorized Department Members (${filteredDirectory.length})`}
              </h2>
              <p className="text-xs text-slate-500">Click any employee to open their full profile.</p>
            </div>
            {caps.can_manage_employees && (
              <button
                type="button"
                onClick={() => setModal('create_emp')}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm"
              >
                + New Employee Record
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Search name, ID, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border border-slate-200 rounded-lg px-3 py-2 text-xs"
            />
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white">
              <option value="">All Departments</option>
              {uniqueDepts.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <select value={desigFilter} onChange={(e) => setDesigFilter(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white">
              <option value="">All Designations</option>
              {uniqueDesigs.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white">
              <option value="">All Statuses</option>
              {uniqueStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="overflow-x-auto max-h-[520px]">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase sticky top-0">
                <tr>
                  <th className="p-2.5">Employee</th>
                  <th className="p-2.5">ID</th>
                  <th className="p-2.5">Department</th>
                  <th className="p-2.5">Designation</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDirectory.map((r) => (
                  <tr key={`${r.employee_id}-${r.official_email}`} className="hover:bg-slate-50">
                    <td className="p-2.5">
                      <div className="font-semibold text-slate-900">{r.full_name}</div>
                      <div className="text-[11px] text-slate-500">{r.official_email}</div>
                    </td>
                    <td className="p-2.5 font-mono text-indigo-700">{r.employee_id}</td>
                    <td className="p-2.5">{r.department || '—'}</td>
                    <td className="p-2.5">{r.designation || '—'}</td>
                    <td className="p-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        r.employment_status === 'Active' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                      }`}>
                        {r.employment_status || 'Active'}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <button
                        type="button"
                        onClick={() => openEmployeeDetail(r.employee_id)}
                        className="text-indigo-600 hover:underline font-semibold"
                      >
                        View Profile →
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredDirectory.length === 0 && (
                  <tr><td colSpan={6} className="p-6 text-center text-slate-400">No records available</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EDIT PROFILE MODAL */}
      {modal === 'edit_profile' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveProfileEdit} className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="text-sm font-bold text-slate-900">Edit Employee Profile</h3>
              <button type="button" onClick={() => setModal(null)} className="text-slate-400 font-bold">×</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {caps?.can_manage_employees && (
                <>
                  <div><label className="block font-semibold text-slate-600 mb-1">Full Name</label><input value={editForm.full_name} onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" required /></div>
                  <div><label className="block font-semibold text-slate-600 mb-1">Department</label><input value={editForm.department} onChange={(e) => setEditForm({ ...editForm, department: e.target.value })} className="w-full border rounded-lg px-3 py-2" /></div>
                  <div><label className="block font-semibold text-slate-600 mb-1">Designation</label><input value={editForm.designation} onChange={(e) => setEditForm({ ...editForm, designation: e.target.value })} className="w-full border rounded-lg px-3 py-2" /></div>
                  <div><label className="block font-semibold text-slate-600 mb-1">Reporting Manager</label><input value={editForm.reporting_manager} onChange={(e) => setEditForm({ ...editForm, reporting_manager: e.target.value })} className="w-full border rounded-lg px-3 py-2" /></div>
                  <div><label className="block font-semibold text-slate-600 mb-1">Employment Status</label><select value={editForm.employment_status} onChange={(e) => setEditForm({ ...editForm, employment_status: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white"><option value="Active">Active</option><option value="On Notice">On Notice</option><option value="Resigned">Resigned</option><option value="Inactive">Inactive</option></select></div>
                  <div><label className="block font-semibold text-slate-600 mb-1">Work Location</label><input value={editForm.work_location} onChange={(e) => setEditForm({ ...editForm, work_location: e.target.value })} className="w-full border rounded-lg px-3 py-2" /></div>
                </>
              )}
              <div><label className="block font-semibold text-slate-600 mb-1">Phone</label><input value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="w-full border rounded-lg px-3 py-2" /></div>
              <div><label className="block font-semibold text-slate-600 mb-1">Personal Email</label><input value={editForm.personal_email} onChange={(e) => setEditForm({ ...editForm, personal_email: e.target.value })} className="w-full border rounded-lg px-3 py-2" /></div>
              <div><label className="block font-semibold text-slate-600 mb-1">Emergency Contact Name</label><input value={editForm.emergency_contact_name} onChange={(e) => setEditForm({ ...editForm, emergency_contact_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" /></div>
              <div><label className="block font-semibold text-slate-600 mb-1">Emergency Contact Phone</label><input value={editForm.emergency_contact_phone} onChange={(e) => setEditForm({ ...editForm, emergency_contact_phone: e.target.value })} className="w-full border rounded-lg px-3 py-2" /></div>
              <div className="sm:col-span-2"><label className="block font-semibold text-slate-600 mb-1">Residential Address</label><input value={editForm.residential_address} onChange={(e) => setEditForm({ ...editForm, residential_address: e.target.value })} className="w-full border rounded-lg px-3 py-2" /></div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE EMPLOYEE MODAL */}
      {modal === 'create_emp' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateEmployee} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="text-sm font-bold text-slate-900">Create Employee Record</h3>
              <button type="button" onClick={() => setModal(null)} className="text-slate-400 font-bold">×</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div><label className="block font-semibold text-slate-600 mb-1">Full Name *</label><input value={createForm.full_name} onChange={(e) => setCreateForm({ ...createForm, full_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" required /></div>
              <div><label className="block font-semibold text-slate-600 mb-1">Official Email *</label><input type="email" value={createForm.official_email} onChange={(e) => setCreateForm({ ...createForm, official_email: e.target.value })} className="w-full border rounded-lg px-3 py-2" required /></div>
              <div><label className="block font-semibold text-slate-600 mb-1">Department *</label><input value={createForm.department} onChange={(e) => setCreateForm({ ...createForm, department: e.target.value })} className="w-full border rounded-lg px-3 py-2" required /></div>
              <div><label className="block font-semibold text-slate-600 mb-1">Designation *</label><input value={createForm.designation} onChange={(e) => setCreateForm({ ...createForm, designation: e.target.value })} className="w-full border rounded-lg px-3 py-2" required /></div>
              <div><label className="block font-semibold text-slate-600 mb-1">Reporting Manager</label><input value={createForm.reporting_manager} onChange={(e) => setCreateForm({ ...createForm, reporting_manager: e.target.value })} className="w-full border rounded-lg px-3 py-2" /></div>
              <div><label className="block font-semibold text-slate-600 mb-1">Work Location</label><input value={createForm.work_location} onChange={(e) => setCreateForm({ ...createForm, work_location: e.target.value })} className="w-full border rounded-lg px-3 py-2" /></div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold">Create Employee</button>
            </div>
          </form>
        </div>
      )}

      {/* APPLY LEAVE MODAL */}
      {modal === 'leave' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleApplyLeave} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 shadow-xl text-xs">
            <h3 className="text-sm font-bold text-slate-900">Apply Leave</h3>
            <select value={leaveForm.leave_type} onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
              <option>Earned Leave (EL)</option><option>Casual Leave (CL)</option><option>Sick Leave (SL)</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={leaveForm.start_date} onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })} className="border rounded-lg px-3 py-2" required />
              <input type="date" value={leaveForm.end_date} onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })} className="border rounded-lg px-3 py-2" required />
            </div>
            <input type="number" min="0.5" step="0.5" value={leaveForm.total_days} onChange={(e) => setLeaveForm({ ...leaveForm, total_days: e.target.value })} className="w-full border rounded-lg px-3 py-2" required />
            <textarea placeholder="Reason for leave..." value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} className="w-full border rounded-lg px-3 py-2" rows={3} required />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-2 rounded-lg border font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-bold">Submit</button>
            </div>
          </form>
        </div>
      )}

      {/* RAISE TICKET MODAL */}
      {modal === 'ticket' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleRaiseTicket} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-3 shadow-xl text-xs">
            <h3 className="text-sm font-bold text-slate-900">Raise Internal Ticket</h3>
            <input placeholder="Subject" value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} className="w-full border rounded-lg px-3 py-2" required />
            <textarea placeholder="Describe your request..." value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} className="w-full border rounded-lg px-3 py-2" rows={3} required />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-2 rounded-lg border font-semibold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-amber-600 text-white font-bold">Submit Ticket</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default EmployeePortalView;
