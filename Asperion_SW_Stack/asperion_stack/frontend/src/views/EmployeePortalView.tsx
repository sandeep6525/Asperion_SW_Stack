import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { formatINR } from '../utils/formatters';

type ESSTab = 'cockpit' | 'compensation' | 'attendance' | 'leaves' | 'learning' | 'assets';

const COMP_COLORS = ['#2563eb', '#6366f1', '#0ea5e9', '#10b981', '#f59e0b'];
const LEAVE_COLORS = ['#4f46e5', '#f59e0b', '#94a3b8'];

export const EmployeePortalView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ESSTab>('cockpit');
  const [empCode, setEmpCode] = useState('ADT-EMP-001');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const [modal, setModal] = useState<'leave' | 'ticket' | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [leaveForm, setLeaveForm] = useState({
    leave_type: 'Earned Leave (EL)',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    total_days: '1.0',
    reason: '',
  });
  const [ticketForm, setTicketForm] = useState({
    department: 'IT_INFRASTRUCTURE',
    category: 'Hardware & Peripheral Support',
    subject: '',
    priority: 'P3-Medium',
    description: '',
  });

  const showFeedback = (type: 'success' | 'error' | 'info', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get('/api/v1/portals/employee/dashboard-data', {
        params: { emp_code: empCode },
      });
      setData(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load Employee Self-Service Portal.');
    } finally {
      setLoading(false);
    }
  }, [empCode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleQuickClockIn = async () => {
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/portals/employee/quick-clock-in', {
        emp_code: empCode,
        latitude: 13.03582,
        longitude: 77.65341,
        in_source: 'ESS_PORTAL',
      });
      const actionLabel = res.data?.action === 'CLOCKED_OUT' ? 'Clock-Out' : 'Clock-In';
      const timeLabel = res.data?.time ? ` at ${res.data.time}` : '';
      const distLabel = res.data?.distance_m != null ? ` (${res.data.distance_m}m from HQ)` : '';
      showFeedback('success', res.data?.message || `Geofenced ${actionLabel} recorded for ${empCode}${timeLabel}${distLabel}.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to record attendance punch.');
    } finally {
      setBusy(false);
    }
  };

  const calcLeaveDays = (start: string, end: string) => {
    const s = new Date(start);
    const e = new Date(end);
    if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
    return Math.floor((e.getTime() - s.getTime()) / 86400000) + 1;
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const computedDays = calcLeaveDays(leaveForm.start_date, leaveForm.end_date);
    const totalDays = Number(leaveForm.total_days) || computedDays;
    if (computedDays <= 0 || totalDays <= 0) {
      setModalError('End date must be on or after start date and Total Days must be greater than 0.');
      return;
    }
    if (!leaveForm.reason.trim()) {
      setModalError('Please provide a reason for leave.');
      return;
    }
    setBusy(true);
    try {
      await axios.post('/api/v1/portals/employee/apply-leave', {
        emp_code: empCode,
        leave_type: leaveForm.leave_type,
        start_date: leaveForm.start_date,
        end_date: leaveForm.end_date,
        total_days: totalDays,
        reason: leaveForm.reason.trim(),
      });
      setModal(null);
      setLeaveForm((prev) => ({ ...prev, reason: '' }));
      showFeedback('success', `Leave request (${totalDays} day${totalDays > 1 ? 's' : ''}) submitted to Sole Director for approval.`);
      setActiveTab('leaves');
      await loadData();
    } catch (err: any) {
      setModalError(err?.response?.data?.detail || 'Failed to apply leave.');
    } finally {
      setBusy(false);
    }
  };

  const handleRaiseTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!ticketForm.subject.trim() || !ticketForm.description.trim()) {
      setModalError('Subject and description are required.');
      return;
    }
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/portals/employee/raise-ticket', {
        emp_code: empCode,
        department: ticketForm.department,
        category: ticketForm.category.trim() || 'General Support',
        subject: ticketForm.subject.trim(),
        priority: ticketForm.priority,
        description: ticketForm.description.trim(),
      });
      setModal(null);
      setTicketForm({
        department: 'IT_INFRASTRUCTURE',
        category: 'Hardware / Access',
        subject: '',
        priority: 'P3-Medium',
        description: '',
      });
      showFeedback('success', res.data?.ticket_number ? `Helpdesk ticket ${res.data.ticket_number} raised!` : 'Internal Helpdesk ticket raised!');
      setActiveTab('assets');
      await loadData();
    } catch (err: any) {
      setModalError(err?.response?.data?.detail || 'Failed to raise ticket.');
    } finally {
      setBusy(false);
    }
  };

  const profile = data?.profile || {};
  const sal = data?.salary_overview || data?.salary_breakup || {};
  const attendanceStats = data?.attendance_stats || {};
  const attendanceRecords = attendanceStats.records || [];
  const leaveLedger = data?.leave_ledger || {};
  const leaveApps = leaveLedger.applications || [];
  const holidays2026 = leaveLedger.statutory_holidays_2026 || [];
  const learning = data?.learning_and_probation || {};
  const enrolledCourses = learning.enrolled_courses || [];
  const certificates = learning.certificates || [];
  const itSec = data?.it_assets_and_security || {};
  const hardwareAssets = itSec.hardware_assets || [];
  const passkeys = itSec.passkeys || [];
  const payslips = data?.payslips || [];
  const tickets = data?.internal_tickets || [];
  const handbooks = data?.handbooks_and_playbooks || [];
  const roster = data?.employees_roster || [];

  const fullName = profile.name || 'Arjun Sharma';
  const initials = fullName
    .split(' ')
    .map((p: string) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const bankShort = (profile.bank_name || 'ICICI Bank').split('-')[0].trim();

  const compChartData = [
    { name: 'Basic (40%)', value: Number(sal.basic_salary || 0) },
    { name: 'HRA (16%)', value: Number(sal.hra || 0) },
    { name: 'Special Allowance', value: Number(sal.special_allowance || 0) },
    { name: 'Employer PF', value: Number(sal.employer_pf || 0) },
    { name: 'Gratuity', value: Number(sal.gratuity_provision || 0) },
  ].filter((d) => d.value > 0);

  const workHoursChartData = [...attendanceRecords]
    .slice(0, 6)
    .reverse()
    .map((r: any) => ({
      day: String(r.date || '').slice(5),
      hours: Number(r.hours || 0),
    }));

  const leaveChartData = [
    { name: 'Earned Leave (EL)', value: Number(leaveLedger.annual_earned_leave_balance ?? 18) },
    { name: 'Casual/Sick (CL/SL)', value: Number(leaveLedger.casual_sick_leave_balance ?? 12) },
    { name: 'Consumed', value: Number(leaveLedger.consumed_days ?? 0) },
  ].filter((d) => d.value > 0);

  const totalHoursCompleted = Number(learning.total_hours_completed || 0);
  const minReqHours = Number(learning.min_required_hours || 16);
  const learningProgressPct = Math.min(100, Math.round((totalHoursCompleted / Math.max(1, minReqHours)) * 100));

  return (
    <div className="w-full">
      <section id="view-portal-employee" className="module-view space-y-6">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${
              feedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : feedback.type === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-blue-50 text-blue-800 border-blue-200'
            }`}
          >
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700">
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}

        {/* Top Employee Identity Banner */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white shadow-xl">
          <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-400 flex items-center justify-center text-white text-xl font-bold shadow-lg border border-white/20">
                  {initials}
                </div>
                <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-slate-900 rounded-full" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-400/30">
                    DIGITAL WORKPLACE &amp; ESS
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    ASPERION DIGITAL TECHNOLOGIES (OPC) PVT LTD &bull; CIN: U85500KA2026OPC222069
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-2xl font-bold tracking-tight text-white">{fullName}</h2>
                  <span className="text-xs font-mono px-2 py-0.5 bg-slate-800 rounded text-cyan-400 border border-slate-700">
                    {profile.emp_code || empCode}
                  </span>
                  <span className="text-xs text-slate-300 font-medium">{profile.designation || 'Lead Full-Stack Architect'}</span>
                  <span className="text-slate-500">&bull;</span>
                  <span className="text-xs text-slate-400">{profile.department || 'Engineering'}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-start xl:items-end gap-2 w-full xl:w-auto shrink-0">
              <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto justify-start xl:justify-end">
                <div className="flex items-center gap-1.5 bg-slate-800/90 border border-slate-700 rounded-lg px-2.5 py-1.5 max-w-xs">
                  <i className="fa-solid fa-user-gear text-slate-400 text-xs shrink-0" />
                  <label className="text-[10px] text-slate-400 uppercase font-bold mr-1 whitespace-nowrap">Switch Staff:</label>
                  <select
                    value={empCode}
                    disabled={loading}
                    onChange={(e) => setEmpCode(e.target.value)}
                    className="bg-transparent text-xs text-white font-semibold focus:outline-none cursor-pointer truncate max-w-[180px]"
                  >
                    {roster.length > 0 ? (
                      roster.map((r: any) => (
                        <option key={r.emp_code} value={r.emp_code} className="bg-slate-900 text-white">
                          {r.emp_code} &bull; {r.name}
                        </option>
                      ))
                    ) : (
                      <option value={empCode} className="bg-slate-900 text-white">
                        {empCode} &bull; {fullName}
                      </option>
                    )}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleQuickClockIn}
                  disabled={busy}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition shadow-md flex items-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                >
                  <i className="fa-solid fa-fingerprint" /> Quick Punch In / Out
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto justify-start xl:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setModalError(null);
                    setModal('leave');
                  }}
                  className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition shadow-md flex items-center gap-1.5 whitespace-nowrap"
                >
                  <i className="fa-solid fa-calendar-plus" /> Apply Leave
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalError(null);
                    setModal('ticket');
                  }}
                  className="px-3 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-lg transition shadow-md flex items-center gap-1.5 whitespace-nowrap"
                >
                  <i className="fa-solid fa-headset" /> Raise Ticket
                </button>
                <a
                  href={`/api/v1/portals/employee/id-card-html?emp_code=${encodeURIComponent(empCode)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-xs rounded-lg border border-slate-700 transition shadow-sm flex items-center gap-1.5 whitespace-nowrap"
                >
                  <i className="fa-solid fa-id-card" /> Digital ID Card
                </a>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-xs gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/80 text-emerald-400 border border-emerald-800/50">
                FIDO2 Passkey Bound
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-950/80 text-blue-400 border border-blue-800/50">
                Zero Trust ZTNA Active
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-950/80 text-purple-400 border border-purple-800/50">
                Horamavu HQ Geofenced (200m)
              </span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950/80 text-cyan-400 border border-cyan-800/50">
                {profile.probation_status || 'Confirmed'}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              Authorized Reporting: <strong className="text-slate-200">{profile.reporting_manager || 'Varadi Vijay (Sole Director)'}</strong> &bull;{' '}
              {profile.work_location || 'Bangalore HQ'}
            </div>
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

        {/* 6 Top KPI Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow transition">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Fixed Annual CTC</div>
            <div className="text-lg font-black text-slate-900 mt-1">{formatINR(sal.annual_ctc || 0)}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              Gross/Mo: <strong className="text-slate-700">{formatINR(sal.monthly_gross || 0)}</strong>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow transition">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Disbursed Take-Home</div>
            <div className="text-lg font-black text-emerald-600 mt-1">{formatINR(sal.net_in_hand || 0)}</div>
            <div className="text-[10px] text-emerald-600 mt-0.5">
              NEFT Credit: <strong className="text-emerald-700">{bankShort}</strong>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow transition">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Attendance Index</div>
            <div className="text-lg font-black text-blue-600 mt-1">{attendanceStats.geofence_compliance_pct ?? 100}%</div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              Avg Work: <strong className="text-slate-700">{attendanceStats.avg_daily_hours ?? 8.5} hrs/day</strong>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow transition">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Leave Balance</div>
            <div className="text-lg font-black text-indigo-600 mt-1">{Number(leaveLedger.total_available_days ?? 30).toFixed(1)} Days</div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              Consumed: <strong className="text-slate-700">{Number(leaveLedger.consumed_days ?? 0).toFixed(1)} Days</strong>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow transition">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Learning Academy</div>
            <div className="text-lg font-black text-purple-600 mt-1">{totalHoursCompleted.toFixed(1)} Hrs</div>
            <div className="text-[10px] text-purple-600 mt-0.5">
              <strong>{certificates.length} Certificates</strong> ({minReqHours}h Req)
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow transition">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">IT Hardware &amp; Passkeys</div>
            <div className="text-lg font-black text-cyan-700 mt-1">{hardwareAssets.length} Hardware</div>
            <div className="text-[10px] text-cyan-700 mt-0.5">BitLocker Encrypted &bull; FIDO2</div>
          </div>
        </div>

        {/* 6-Tab Navigation Bar */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-1.5 flex flex-wrap gap-1">
          {[
            { id: 'cockpit' as ESSTab, label: 'Cockpit & Analytics', icon: 'fa-chart-pie' },
            { id: 'compensation' as ESSTab, label: 'Wage Code Compensation', icon: 'fa-indian-rupee-sign' },
            { id: 'attendance' as ESSTab, label: 'Attendance & Geofence', icon: 'fa-clock' },
            { id: 'leaves' as ESSTab, label: 'Leaves & Holidays', icon: 'fa-plane-departure' },
            { id: 'learning' as ESSTab, label: 'Academy & Certifications', icon: 'fa-graduation-cap' },
            { id: 'assets' as ESSTab, label: 'IT Assets & Helpdesk', icon: 'fa-laptop-code' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 text-xs font-bold rounded-lg flex items-center gap-1.5 transition ${
                activeTab === t.id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <i className={`fa-solid ${t.icon}`} /> {t.label}
            </button>
          ))}
        </div>

        {loading && !data ? (
          <div className="bg-white p-8 rounded-xl border border-slate-200 shadow-sm text-center text-xs text-slate-400">
            <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading employee workspace...
          </div>
        ) : (
          <>
            {/* TAB 1: COCKPIT & VISUAL ANALYTICS */}
            {activeTab === 'cockpit' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Chart 1: Wage Code 2019 Breakup */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <i className="fa-solid fa-chart-pie text-blue-600" /> Wage Code 2019 Breakup
                      </h3>
                      <span className="text-[10px] text-slate-400">Monthly</span>
                    </div>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={compChartData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={48}
                            outerRadius={76}
                            paddingAngle={2}
                          >
                            {compChartData.map((_, idx) => (
                              <Cell key={idx} fill={COMP_COLORS[idx % COMP_COLORS.length]} />
                            ))}
                          </Pie>
                          <RechartsTooltip formatter={(v: any) => formatINR(Number(v))} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] text-slate-500 mb-2">
                      {compChartData.map((item, idx) => (
                        <span key={item.name} className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-xs inline-block" style={{ backgroundColor: COMP_COLORS[idx % COMP_COLORS.length] }} />
                          {item.name}
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 pt-3 border-t border-slate-100 text-[11px] flex justify-between text-slate-600">
                      <span>
                        Basic: <strong className="text-slate-900">{formatINR(sal.basic_salary || 0)}</strong>
                      </span>
                      <span>
                        HRA: <strong className="text-slate-900">{formatINR(sal.hra || 0)}</strong>
                      </span>
                      <span>
                        Allowances: <strong className="text-slate-900">{formatINR(sal.special_allowance || 0)}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Chart 2: Recent Work Hours */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <i className="fa-solid fa-chart-column text-emerald-600" /> Recent Work Hours
                      </h3>
                      <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded">Standard 8.5h</span>
                    </div>
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={workHoursChartData}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="day" tick={{ fontSize: 10, fill: '#64748b' }} />
                          <YAxis tick={{ fontSize: 10, fill: '#64748b' }} domain={[0, 12]} />
                          <RechartsTooltip formatter={(v: any) => [`${v} hrs`, 'Effective Work Hours']} />
                          <Bar dataKey="hours" fill="#10b981" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="mt-3 pt-3 border-t border-slate-100 text-[11px] flex justify-between text-slate-600">
                      <span>
                        Geofence Compliance: <strong className="text-emerald-600">{attendanceStats.geofence_compliance_pct ?? 100}%</strong>
                      </span>
                      <span>
                        Liveness Match: <strong className="text-blue-600">98.5%</strong>
                      </span>
                    </div>
                  </div>

                  {/* Chart 3: Leave Utilization */}
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <i className="fa-solid fa-chart-pie text-indigo-600" /> Leave Utilization
                      </h3>
                      <span className="text-[10px] text-slate-400">Annual 30 Days</span>
                    </div>
                    <div className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={leaveChartData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={48}
                            outerRadius={76}
                            paddingAngle={2}
                          >
                            {leaveChartData.map((_, idx) => (
                              <Cell key={idx} fill={LEAVE_COLORS[idx % LEAVE_COLORS.length]} />
                            ))}
                          </Pie>
                          <RechartsTooltip formatter={(v: any) => `${v} Days`} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] text-slate-500 mb-2">
                      {leaveChartData.map((item, idx) => (
                        <span key={item.name} className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-xs inline-block" style={{ backgroundColor: LEAVE_COLORS[idx % LEAVE_COLORS.length] }} />
                          {item.name}
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 pt-3 border-t border-slate-100 text-[11px] flex justify-between text-slate-600">
                      <span>
                        Earned (EL): <strong className="text-indigo-600">{Number(leaveLedger.annual_earned_leave_balance ?? 18).toFixed(1)}</strong>
                      </span>
                      <span>
                        Casual/Sick: <strong className="text-amber-600">{Number(leaveLedger.casual_sick_leave_balance ?? 12).toFixed(1)}</strong>
                      </span>
                      <span>
                        Taken: <strong className="text-slate-900">{Number(leaveLedger.consumed_days ?? 0).toFixed(1)}</strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Bottom Grid: Statutory Dossier & Corporate Handbooks */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-4 flex items-center gap-1.5">
                      <i className="fa-solid fa-id-card-clip text-blue-600" /> Statutory &amp; Personnel Dossier
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                        <div className="text-[10px] uppercase font-bold text-slate-400">PAN Number</div>
                        <div className="font-mono font-bold text-slate-800 mt-1">{profile.pan_number || 'AAACA1234D'}</div>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                        <div className="text-[10px] uppercase font-bold text-slate-400">Aadhaar (Masked)</div>
                        <div className="font-mono font-bold text-slate-800 mt-1">{profile.aadhaar_number || '•••• •••• 9012'}</div>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                        <div className="text-[10px] uppercase font-bold text-slate-400">EPFO UAN</div>
                        <div className="font-mono font-bold text-slate-800 mt-1">{profile.uan_number || '101928374650'}</div>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                        <div className="text-[10px] uppercase font-bold text-slate-400">ESIC IP Number</div>
                        <div className="font-mono font-bold text-slate-800 mt-1 truncate">{profile.esic_number || '55001234560010001'}</div>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                        <div className="text-[10px] uppercase font-bold text-slate-400">Salary Bank &amp; IFSC</div>
                        <div className="font-semibold text-slate-800 mt-1 truncate">
                          {bankShort} &bull; {profile.bank_ifsc || 'ICIC0001234'}
                        </div>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                        <div className="text-[10px] uppercase font-bold text-slate-400">Joining &amp; Confirmation</div>
                        <div className="font-semibold text-slate-800 mt-1">
                          {profile.date_of_joining || '2026-01-15'} ({profile.probation_status || 'Confirmed'})
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-4 flex items-center gap-1.5">
                      <i className="fa-solid fa-book-bookmark text-indigo-600" /> Corporate Handbooks &amp; Playbooks
                    </h3>
                    <div className="space-y-2.5 text-xs">
                      {handbooks.length === 0 ? (
                        <div className="text-slate-400 text-center py-6">No corporate handbooks published yet.</div>
                      ) : (
                        handbooks.map((hb: any, idx: number) => (
                          <div
                            key={hb.code || idx}
                            className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg hover:bg-slate-100 transition border border-slate-100"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <i className="fa-solid fa-file-shield text-blue-600 shrink-0" />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-800 truncate">{hb.title}</div>
                                <div className="text-[10px] text-slate-500 truncate">
                                  {hb.category} &bull; {hb.doc_type}
                                </div>
                              </div>
                            </div>
                            <a
                              href={hb.export_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-600 hover:text-blue-800 text-[11px] font-bold shrink-0 ml-3"
                            >
                              Read &bull; {hb.reading_time || 10} min
                            </a>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: WAGE CODE COMPENSATION & PAYSLIPS */}
            {activeTab === 'compensation' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-center mb-4">
                      <div>
                        <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                          <i className="fa-solid fa-scale-balanced text-blue-600" /> Code on Wages 2019 Structured Earnings
                        </h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">{sal.tax_regime}</p>
                      </div>
                      <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[10px] font-bold">
                        Basic &ge; 40% Compliance
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div>
                        <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 pb-1 border-b">Gross Earnings (Monthly)</h4>
                        <table className="w-full text-xs">
                          <tbody className="divide-y divide-slate-100">
                            <tr>
                              <td className="py-2 text-slate-600">Basic Salary (40%)</td>
                              <td className="py-2 text-right font-bold text-slate-800">{formatINR(sal.basic_salary || 0)}</td>
                            </tr>
                            <tr>
                              <td className="py-2 text-slate-600">House Rent Allowance (HRA)</td>
                              <td className="py-2 text-right font-bold text-slate-800">{formatINR(sal.hra || 0)}</td>
                            </tr>
                            <tr>
                              <td className="py-2 text-slate-600">Special / Flexi Allowance</td>
                              <td className="py-2 text-right font-bold text-slate-800">{formatINR(sal.special_allowance || 0)}</td>
                            </tr>
                            <tr className="bg-slate-50 font-bold text-slate-900">
                              <td className="py-2.5 px-2">Total Monthly Gross</td>
                              <td className="py-2.5 px-2 text-right text-blue-600">{formatINR(sal.monthly_gross || 0)}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      <div>
                        <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 pb-1 border-b">Deductions &amp; Contributions</h4>
                        <table className="w-full text-xs">
                          <tbody className="divide-y divide-slate-100">
                            <tr>
                              <td className="py-2 text-slate-600">Employee EPF (12% of Basic)</td>
                              <td className="py-2 text-right font-bold text-red-600">-{formatINR(sal.employee_pf || 0)}</td>
                            </tr>
                            <tr>
                              <td className="py-2 text-slate-600">Karnataka Professional Tax (PT)</td>
                              <td className="py-2 text-right font-bold text-red-600">-{formatINR(sal.professional_tax || 0)}</td>
                            </tr>
                            <tr>
                              <td className="py-2 text-slate-600">Income Tax (TDS u/s 115BAC)</td>
                              <td className="py-2 text-right font-bold text-red-600">-{formatINR(sal.estimated_tds || 0)}</td>
                            </tr>
                            <tr className="bg-emerald-50 font-bold text-emerald-900">
                              <td className="py-2.5 px-2">Net Disbursed In-Hand</td>
                              <td className="py-2.5 px-2 text-right text-emerald-700 font-black">{formatINR(sal.net_in_hand || 0)}</td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-lg">
                      <div>
                        <span className="text-slate-500">Employer EPF (12% Matching):</span>
                        <strong className="text-slate-800 ml-1">{formatINR(sal.employer_pf || 0)} / mo</strong>
                      </div>
                      <div>
                        <span className="text-slate-500">Gratuity Provision (4.81% Basic):</span>
                        <strong className="text-slate-800 ml-1">{formatINR(sal.gratuity_provision || 0)} / mo</strong>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-slate-800 text-sm mb-2 flex items-center gap-2">
                        <i className="fa-solid fa-file-invoice-dollar text-purple-600" /> Tax Compliance (115BAC)
                      </h3>
                      <p className="text-xs text-slate-500 mb-4">
                        Direct tax computed as per Finance Act default tax slab. Standard deduction of ₹75,000 applied.
                      </p>
                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between p-2 bg-slate-50 rounded">
                          <span className="text-slate-600">Annual Taxable Gross:</span>
                          <strong className="font-mono text-slate-800">{formatINR(sal.annual_ctc || 0)}</strong>
                        </div>
                        <div className="flex justify-between p-2 bg-slate-50 rounded">
                          <span className="text-slate-600">Standard Deduction:</span>
                          <strong className="font-mono text-emerald-600">₹75,000</strong>
                        </div>
                        <div className="flex justify-between p-2 bg-slate-50 rounded">
                          <span className="text-slate-600">Health &amp; Edu Cess:</span>
                          <strong className="font-mono text-slate-800">4%</strong>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <button
                        onClick={() =>
                          showFeedback(
                            'info',
                            'Form 16 Part A & Part B for FY 2025-26 will be available after Q4 TDS return filing on TRACES.'
                          )
                        }
                        className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-lg transition flex items-center justify-center gap-1.5"
                      >
                        <i className="fa-solid fa-download" /> Download Form 16 (TRACES)
                      </button>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                      <i className="fa-solid fa-receipt text-blue-600" /> Official Disbursed Payslips &amp; Salary Statements
                    </h3>
                    <span className="text-xs text-slate-400">Company Seal &amp; Director Signature Verified</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">Salary Cycle</th>
                          <th className="p-3 text-right">Earned Gross</th>
                          <th className="p-3 text-right">Net Take-Home</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Bank UTR Reference</th>
                          <th className="p-3 text-center">Formal Payslip</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {payslips.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="p-6 text-center text-slate-400 font-sans">
                              No disbursed payslips recorded yet.
                            </td>
                          </tr>
                        ) : (
                          payslips.map((p: any, idx: number) => (
                            <tr key={idx}>
                              <td className="p-3 font-bold text-slate-800">{p.cycle}</td>
                              <td className="p-3 text-right">{formatINR(p.earned_gross)}</td>
                              <td className="p-3 text-right font-bold text-emerald-700">{formatINR(p.net_salary)}</td>
                              <td className="p-3">
                                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-sans font-bold text-[10px]">
                                  {p.payment_status}
                                </span>
                              </td>
                              <td className="p-3 text-slate-600">{p.bank_utr}</td>
                              <td className="p-3 text-center">
                                <a
                                  href={p.slip_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded font-sans font-bold text-[10px]"
                                >
                                  View Payslip
                                </a>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: ATTENDANCE & GEOFENCING */}
            {activeTab === 'attendance' && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <h3 className="font-bold text-slate-800 text-sm mb-2 flex items-center gap-2">
                    <i className="fa-solid fa-satellite-dish text-emerald-600" /> Live Geofence &amp; Liveness Radar
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">Official Horamavu HQ Coordinates &amp; Real-Time Haversine Boundary Distance.</p>
                  <div className="space-y-3 text-xs mb-4">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <div className="text-[10px] uppercase font-bold text-slate-400">Registered HQ Location</div>
                      <div className="font-bold text-slate-800 mt-0.5">Lakshith Properties, Horamavu Bangalore</div>
                      <div className="font-mono text-[10px] text-slate-500">13.035820° N, 77.653410° E</div>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex justify-between items-center">
                      <div>
                        <div className="text-[10px] uppercase font-bold text-slate-400">Geofence Perimeter</div>
                        <div className="font-bold text-slate-800 mt-0.5">200.0 Meters Radius</div>
                      </div>
                      <span className="px-2 py-1 bg-emerald-100 text-emerald-800 font-bold text-[10px] rounded-full">Active In-Range</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex justify-between items-center">
                      <div>
                        <div className="text-[10px] uppercase font-bold text-slate-400">Latest Measured Distance</div>
                        <div className="font-bold font-mono text-emerald-600 mt-0.5">
                          {attendanceRecords[0]?.distance_m ?? 14.8} Meters from Desk
                        </div>
                      </div>
                      <span className="text-xs font-bold text-emerald-600">
                        <i className="fa-solid fa-circle-check" /> Passed
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={handleQuickClockIn}
                    disabled={busy}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow transition flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <i className="fa-solid fa-fingerprint text-base" /> Trigger Instant Biometric Punch
                  </button>
                </div>

                <div className="lg:col-span-2 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                      <i className="fa-solid fa-calendar-check text-blue-600" /> Biometric Attendance Punch History
                    </h3>
                    <span className="text-xs text-slate-400">Real-time Kiosk, Portal &amp; Facial Sync</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-2.5">Date</th>
                          <th className="p-2.5">Clock In</th>
                          <th className="p-2.5">Clock Out</th>
                          <th className="p-2.5 text-right">Work Hours</th>
                          <th className="p-2.5">Channel</th>
                          <th className="p-2.5">Status</th>
                          <th className="p-2.5">Geofence</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {attendanceRecords.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="p-6 text-center text-slate-400 font-sans">
                              No attendance punches recorded yet. Click Quick Punch In / Out above.
                            </td>
                          </tr>
                        ) : (
                          attendanceRecords.map((a: any, idx: number) => (
                            <tr key={idx}>
                              <td className="p-2.5">{a.date}</td>
                              <td className="p-2.5">{a.clock_in}</td>
                              <td className="p-2.5">{a.clock_out}</td>
                              <td className="p-2.5 text-right font-bold">{a.hours}h</td>
                              <td className="p-2.5 font-sans text-[11px]">{a.channel}</td>
                              <td className="p-2.5">
                                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-sans font-bold text-[10px]">
                                  {a.status}
                                </span>
                              </td>
                              <td className="p-2.5 font-sans text-[11px] text-slate-600">{a.geofence}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: LEAVES & HOLIDAYS */}
            {activeTab === 'leaves' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">Earned Leave (EL)</div>
                        <div className="text-2xl font-black text-blue-600 mt-1">{Number(leaveLedger.annual_earned_leave_balance ?? 18).toFixed(1)}</div>
                      </div>
                      <span className="text-xs px-2 py-0.5 bg-blue-50 text-blue-700 rounded font-bold">18 Annual</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-2">Cumulative Privilege / Annual Leave</div>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">Casual &amp; Sick (CL/SL)</div>
                        <div className="text-2xl font-black text-amber-600 mt-1">{Number(leaveLedger.casual_sick_leave_balance ?? 12).toFixed(1)}</div>
                      </div>
                      <span className="text-xs px-2 py-0.5 bg-amber-50 text-amber-700 rounded font-bold">12 Annual</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-2">Personal Emergency &amp; Medical Leave</div>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">Compensatory Off</div>
                        <div className="text-2xl font-black text-purple-600 mt-1">{Number(leaveLedger.comp_off_balance ?? 0).toFixed(1)}</div>
                      </div>
                      <span className="text-xs px-2 py-0.5 bg-purple-50 text-purple-700 rounded font-bold">Weekend</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-2">Credited against weekend deliveries</div>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="text-[10px] font-bold text-slate-400 uppercase">Total Available</div>
                        <div className="text-2xl font-black text-emerald-600 mt-1">{Number(leaveLedger.total_available_days ?? 30).toFixed(1)}</div>
                      </div>
                      <button
                        onClick={() => setModal('leave')}
                        className="text-xs px-2 py-0.5 bg-emerald-600 text-white rounded font-bold hover:bg-emerald-700 transition"
                      >
                        + Apply
                      </button>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-2">Ready for planned application</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                        <i className="fa-solid fa-list-check text-blue-600" /> Leave Application History
                      </h3>
                      <button onClick={() => setModal('leave')} className="text-xs text-blue-600 hover:text-blue-800 font-bold">
                        + New Leave Request
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                          <tr>
                            <th className="p-2.5">Leave Type</th>
                            <th className="p-2.5">Date Span</th>
                            <th className="p-2.5 text-right">Days</th>
                            <th className="p-2.5">Reason</th>
                            <th className="p-2.5">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {leaveApps.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="p-6 text-center text-slate-400">
                                No leave applications found.
                              </td>
                            </tr>
                          ) : (
                            leaveApps.map((l: any, idx: number) => (
                              <tr key={idx}>
                                <td className="p-2.5 font-bold">{l.type}</td>
                                <td className="p-2.5 font-mono text-[11px]">{l.dates}</td>
                                <td className="p-2.5 text-right font-mono">{l.days}</td>
                                <td className="p-2.5 text-slate-600">{l.reason}</td>
                                <td className="p-2.5">
                                  <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">{l.status}</span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                        <i className="fa-solid fa-calendar-days text-emerald-600" /> Karnataka 2026 Statutory Holidays
                      </h3>
                      <span className="text-[10px] text-slate-400">{holidays2026.length} Official Holidays</span>
                    </div>
                    <div className="overflow-x-auto max-h-72">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b sticky top-0">
                          <tr>
                            <th className="p-2.5">Date</th>
                            <th className="p-2.5">Day</th>
                            <th className="p-2.5">Holiday Name</th>
                            <th className="p-2.5">Type</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {holidays2026.map((h: any, idx: number) => (
                            <tr key={idx}>
                              <td className="p-2.5 font-mono">{h.date}</td>
                              <td className="p-2.5 text-slate-500">{h.day}</td>
                              <td className="p-2.5 font-bold text-slate-800">{h.name}</td>
                              <td className="p-2.5">
                                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">{h.type}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: ACADEMY & CERTIFICATIONS */}
            {activeTab === 'learning' && (
              <div className="space-y-6">
                <div className="bg-gradient-to-r from-blue-900 to-indigo-900 p-6 rounded-2xl text-white shadow-md">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">
                          PROBATION STATUTORY GATE
                        </span>
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                          {learning.probation_status || 'Confirmed'}
                        </span>
                      </div>
                      <h3 className="text-xl font-bold">Mandatory Learning &amp; Competency Threshold</h3>
                      <p className="text-xs text-slate-300 mt-1 max-w-xl">
                        Every engineer must complete a minimum of {minReqHours.toFixed(1)} hours of role-specific security, architecture, and compliance modules for probation clearance.
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-black font-mono text-cyan-300">
                        {totalHoursCompleted.toFixed(1)} / {minReqHours.toFixed(1)} Hrs
                      </div>
                      <div className="text-xs text-emerald-400 font-bold mt-0.5">
                        <i className="fa-solid fa-circle-check" />{' '}
                        {learning.probation_clearance_ready ? 'Statutory Threshold Cleared' : 'In Progress'}
                      </div>
                    </div>
                  </div>
                  <div className="w-full bg-slate-800/80 rounded-full h-3 mt-4 overflow-hidden border border-white/10">
                    <div className="bg-gradient-to-r from-cyan-400 to-blue-500 h-3 rounded-full transition-all duration-500" style={{ width: `${learningProgressPct}%` }} />
                  </div>
                </div>

                <div>
                  <h3 className="font-bold text-slate-800 text-sm mb-3 flex items-center gap-2">
                    <i className="fa-solid fa-graduation-cap text-blue-600" /> My Enrolled Academy Modules &amp; Progress
                  </h3>
                  {enrolledCourses.length === 0 ? (
                    <div className="bg-white p-6 rounded-xl border border-slate-200 text-center text-xs text-slate-400">
                      No training modules enrolled yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {enrolledCourses.map((c: any, idx: number) => (
                        <div key={idx} className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2 text-xs">
                          <div className="flex justify-between items-center">
                            <span className="font-mono text-[10px] font-bold text-blue-600">{c.code}</span>
                            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">{c.status}</span>
                          </div>
                          <div className="font-bold text-slate-800">{c.title}</div>
                          <div className="flex justify-between text-[11px] text-slate-500">
                            <span>Progress: {c.progress_pct}%</span>
                            <span>Hours: {c.hours_spent}h</span>
                            <span>Score: {c.score_pct ?? '--'}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                      <i className="fa-solid fa-award text-amber-500" /> Verifiable Corporate Training Certificates
                    </h3>
                    <span className="text-xs text-slate-400">Authenticated with CIN U85500KA2026OPC222069</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">Certificate ID</th>
                          <th className="p-3">Module Name</th>
                          <th className="p-3 text-center">Quiz Score</th>
                          <th className="p-3">Completed On</th>
                          <th className="p-3 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {certificates.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="p-6 text-center text-slate-400 font-sans">
                              No certificates issued yet.
                            </td>
                          </tr>
                        ) : (
                          certificates.map((cert: any, idx: number) => (
                            <tr key={idx}>
                              <td className="p-3 font-bold text-blue-700">{cert.certificate_id}</td>
                              <td className="p-3 font-sans font-bold text-slate-800">{cert.module_title}</td>
                              <td className="p-3 text-center">{cert.score_pct}%</td>
                              <td className="p-3">{cert.completed_at}</td>
                              <td className="p-3 text-center">
                                <a
                                  href={cert.export_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded font-sans font-bold text-[10px]"
                                >
                                  View Certificate
                                </a>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: IT ASSETS, PASSKEYS & HELPDESK */}
            {activeTab === 'assets' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                        <i className="fa-solid fa-laptop text-blue-600" /> Assigned Workstations &amp; Hardware Assets
                      </h3>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">{itSec.zero_trust_status || 'ZTNA Active'}</span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                          <tr>
                            <th className="p-2.5">Asset Tag</th>
                            <th className="p-2.5">Hardware</th>
                            <th className="p-2.5">Serial</th>
                            <th className="p-2.5">Security</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {hardwareAssets.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="p-6 text-center text-slate-400">
                                No hardware assets assigned.
                              </td>
                            </tr>
                          ) : (
                            hardwareAssets.map((a: any, idx: number) => (
                              <tr key={idx}>
                                <td className="p-2.5 font-mono font-bold text-blue-700">{a.tag}</td>
                                <td className="p-2.5 font-bold">{a.model}</td>
                                <td className="p-2.5 font-mono text-[11px]">{a.serial}</td>
                                <td className="p-2.5">
                                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                    {a.encrypted ? 'BitLocker + EDR' : a.status}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <h3 className="font-bold text-slate-800 text-sm mb-3 flex items-center gap-2">
                      <i className="fa-solid fa-key text-emerald-600" /> Bound FIDO2 / WebAuthn Passkeys
                    </h3>
                    <div className="space-y-2.5 text-xs">
                      {passkeys.map((p: any, idx: number) => (
                        <div key={idx} className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex justify-between items-center">
                          <div>
                            <div className="font-bold text-slate-800">{p.device}</div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              {p.passkey_id} &bull; {p.type}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            Sign Count: {p.sign_count}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                      <i className="fa-solid fa-headset text-amber-600" /> My Internal Helpdesk &amp; Service Desk Tickets
                    </h3>
                    <button onClick={() => setModal('ticket')} className="text-xs text-blue-600 hover:text-blue-800 font-bold">
                      + Raise Ticket
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-2.5">Ticket #</th>
                          <th className="p-2.5">Department</th>
                          <th className="p-2.5">Subject</th>
                          <th className="p-2.5">Priority</th>
                          <th className="p-2.5">Status</th>
                          <th className="p-2.5">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {tickets.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="p-6 text-center text-slate-400">
                              No active helpdesk tickets.
                            </td>
                          </tr>
                        ) : (
                          tickets.map((t: any, idx: number) => (
                            <tr key={idx}>
                              <td className="p-2.5 font-mono font-bold text-blue-700">{t.number}</td>
                              <td className="p-2.5">{t.dept}</td>
                              <td className="p-2.5 font-bold text-slate-800">{t.subject}</td>
                              <td className="p-2.5">{t.priority}</td>
                              <td className="p-2.5">
                                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">{t.status}</span>
                              </td>
                              <td className="p-2.5 font-mono text-[11px]">{t.created_at}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {modal === 'leave' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleApplyLeave} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-white">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-calendar-plus text-indigo-600" /> Submit Leave Application
              </h3>
              <button type="button" onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              {modalError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">{modalError}</div>
              )}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Leave Type</label>
                <select
                  value={leaveForm.leave_type}
                  onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                >
                  <option value="Earned Leave (EL)">Earned Leave (EL) &bull; Annual Privilege</option>
                  <option value="Casual Leave (CL)">Casual Leave (CL) &bull; Personal</option>
                  <option value="Sick Leave (SL)">Sick Leave (SL) &bull; Medical</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Start Date</label>
                  <input
                    type="date"
                    value={leaveForm.start_date}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      const days = calcLeaveDays(nextStart, leaveForm.end_date);
                      setLeaveForm({
                        ...leaveForm,
                        start_date: nextStart,
                        total_days: days > 0 ? days.toFixed(1) : leaveForm.total_days,
                      });
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">End Date</label>
                  <input
                    type="date"
                    value={leaveForm.end_date}
                    onChange={(e) => {
                      const nextEnd = e.target.value;
                      const days = calcLeaveDays(leaveForm.start_date, nextEnd);
                      setLeaveForm({
                        ...leaveForm,
                        end_date: nextEnd,
                        total_days: days > 0 ? days.toFixed(1) : leaveForm.total_days,
                      });
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Total Days</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  value={leaveForm.total_days}
                  onChange={(e) => setLeaveForm({ ...leaveForm, total_days: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Reason for Leave</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Specify detailed reason for supervisor and director notification..."
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-white border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-sm transition disabled:opacity-60"
              >
                Submit Application
              </button>
            </div>
          </form>
        </div>
      )}

      {modal === 'ticket' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleRaiseTicket} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-white">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-headset text-amber-600" /> Raise Internal Support Ticket
              </h3>
              <button type="button" onClick={() => setModal(null)} className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              {modalError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">{modalError}</div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Target Department</label>
                  <select
                    value={ticketForm.department}
                    onChange={(e) => setTicketForm({ ...ticketForm, department: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  >
                    <option value="IT_INFRASTRUCTURE">IT &amp; Infrastructure</option>
                    <option value="HR_PAYROLL">HR &amp; Payroll</option>
                    <option value="FACILITIES">Facilities &amp; Admin</option>
                    <option value="SECURITY">InfoSec &amp; ZTNA</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Priority SLA</label>
                  <select
                    value={ticketForm.priority}
                    onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  >
                    <option value="P3-Medium">P3-Medium (24-Hour Target SLA)</option>
                    <option value="P2-High">P2-High (8-Hour Target SLA)</option>
                    <option value="P1-Critical">P1-Critical (2-Hour Target SLA)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Issue Category</label>
                <input
                  required
                  placeholder="e.g. Hardware & Peripheral Support"
                  value={ticketForm.category}
                  onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Subject</label>
                <input
                  required
                  placeholder="Brief summary of request or impediment..."
                  value={ticketForm.subject}
                  onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Detailed Description</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Provide context, workstation serial or error message..."
                  value={ticketForm.description}
                  onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-white border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shadow-sm transition disabled:opacity-60"
              >
                File Support Ticket
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default EmployeePortalView;
