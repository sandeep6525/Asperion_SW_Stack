import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { formatINR, formatDate } from '../utils/formatters';

type ESSTab = 'cockpit' | 'compensation' | 'attendance' | 'leaves' | 'learning' | 'assets';

export const EmployeePortalView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ESSTab>('cockpit');
  const [empCode, setEmpCode] = useState('ADT-EMP-001');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [modal, setModal] = useState<'leave' | 'ticket' | null>(null);
  const [leaveForm, setLeaveForm] = useState({
    leave_type: 'Casual Leave (CL)',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    reason: '',
  });
  const [ticketForm, setTicketForm] = useState({
    department: 'IT_INFRASTRUCTURE',
    subject: '',
    priority: 'P3-Medium',
    description: '',
  });

  const showFeedback = (type: 'success' | 'error', message: string) => {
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
        location_name: 'Horamavu HQ Geofenced (200m)',
      });
      showFeedback('success', res.data?.message || `Geofenced Punch Recorded for ${empCode}!`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to record attendance punch.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/portals/employee/apply-leave', {
        emp_code: empCode,
        ...leaveForm,
      });
      setModal(null);
      setLeaveForm({ ...leaveForm, reason: '' });
      showFeedback('success', 'Leave request submitted to Sole Director for approval.');
      setActiveTab('leaves');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to apply leave.');
    } finally {
      setBusy(false);
    }
  };

  const handleRaiseTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/portals/employee/raise-ticket', {
        emp_code: empCode,
        ...ticketForm,
      });
      setModal(null);
      setTicketForm({ department: 'IT_INFRASTRUCTURE', subject: '', priority: 'P3-Medium', description: '' });
      showFeedback('success', 'Internal Helpdesk ticket raised!');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to raise ticket.');
    } finally {
      setBusy(false);
    }
  };

  const emp = data?.employee || {};
  const comp = data?.compensation || {};
  const attendance = data?.attendance_logs || data?.attendance || [];
  const leaves = data?.leaves || data?.leave_requests || [];
  const learning = data?.learning_enrollments || data?.training || [];
  const assets = data?.assigned_assets || data?.assets || [];

  const initials = (emp.full_name || 'AS')
    .split(' ')
    .map((p: string) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="w-full">
      <section id="view-portal-employee" className="module-view space-y-6">
        {feedback && (
          <div className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'}`}>
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700"><i className="fa-solid fa-xmark" /></button>
          </div>
        )}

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
                  <h2 className="text-2xl font-bold tracking-tight text-white">{emp.full_name || 'Arjun Sharma'}</h2>
                  <span className="text-xs font-mono px-2 py-0.5 bg-slate-800 rounded text-cyan-400 border border-slate-700">
                    {emp.employee_code || empCode}
                  </span>
                  <span className="text-xs text-slate-300 font-medium">{emp.designation || 'Principal Cloud Architect'}</span>
                  <span className="text-slate-500">&bull;</span>
                  <span className="text-xs text-slate-400">{emp.department || 'Cloud & DevSecOps'}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto justify-start xl:justify-end">
              <div className="flex items-center gap-1.5 bg-slate-800/90 border border-slate-700 rounded-lg px-2.5 py-1.5">
                <i className="fa-solid fa-user-gear text-slate-400 text-xs" />
                <label className="text-[10px] text-slate-400 uppercase font-bold mr-1">Switch Staff:</label>
                <select value={empCode} onChange={(e) => setEmpCode(e.target.value)} className="bg-transparent text-xs text-white font-semibold focus:outline-none cursor-pointer">
                  <option value="ADT-EMP-001" className="bg-slate-900 text-white">ADT-EMP-001 &bull; Arjun Sharma</option>
                  <option value="ADT-EMP-002" className="bg-slate-900 text-white">ADT-EMP-002 &bull; Priya Nair</option>
                  <option value="ADT-EMP-003" className="bg-slate-900 text-white">ADT-EMP-003 &bull; Vikram Rathore</option>
                  <option value="ADT-EMP-004" className="bg-slate-900 text-white">ADT-EMP-004 &bull; Sneha Rao</option>
                </select>
              </div>
              <button onClick={handleQuickClockIn} disabled={busy} className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg transition shadow-md flex items-center gap-1.5">
                <i className="fa-solid fa-fingerprint" /> Quick Punch In / Out
              </button>
              <button onClick={() => setModal('leave')} className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-lg transition shadow-md flex items-center gap-1.5">
                <i className="fa-solid fa-calendar-plus" /> Apply Leave
              </button>
              <button onClick={() => setModal('ticket')} className="px-3 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-lg transition shadow-md flex items-center gap-1.5">
                <i className="fa-solid fa-headset" /> Raise Ticket
              </button>
              <a href={`/api/v1/portals/employee/id-card-html?emp_code=${encodeURIComponent(empCode)}`} target="_blank" rel="noreferrer" className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-xs rounded-lg border border-slate-700 transition shadow-sm flex items-center gap-1.5">
                <i className="fa-solid fa-id-card" /> Digital ID Card
              </a>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-xs gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/80 text-emerald-400 border border-emerald-800/50">FIDO2 Passkey Bound</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-950/80 text-blue-400 border border-blue-800/50">Zero Trust ZTNA Active</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-950/80 text-purple-400 border border-purple-800/50">Horamavu HQ Geofenced (200m)</span>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-cyan-950/80 text-cyan-400 border border-cyan-800/50">{emp.employment_status || 'Confirmed Permanent'}</span>
            </div>
            <div className="text-[11px] text-slate-400">
              Authorized Reporting: <strong className="text-slate-200">Varadi Vijay (Sole Director)</strong> &bull; Bangalore HQ
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadData} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">Retry</button>
          </div>
        )}

        <div className="flex border-b border-slate-200 gap-2 overflow-x-auto text-xs">
          {[
            { id: 'cockpit' as ESSTab, label: 'My Workspace Cockpit', icon: 'fa-house-laptop' },
            { id: 'compensation' as ESSTab, label: 'CTC & Payslips (Wage Code)', icon: 'fa-indian-rupee-sign' },
            { id: 'attendance' as ESSTab, label: 'Geofenced Attendance', icon: 'fa-clock' },
            { id: 'leaves' as ESSTab, label: 'Leave Balances & Requests', icon: 'fa-calendar-days' },
            { id: 'learning' as ESSTab, label: 'Academy & Probation', icon: 'fa-graduation-cap' },
            { id: 'assets' as ESSTab, label: 'IT Assets & Passkeys', icon: 'fa-laptop' },
          ].map((t) => (
            <button key={t.id} onClick={() => setActiveTab(t.id)} className={`px-4 py-2.5 border-b-2 whitespace-nowrap flex items-center gap-2 transition ${activeTab === t.id ? 'border-blue-600 text-blue-700 font-bold' : 'border-transparent text-slate-500 hover:text-slate-800 font-medium'}`}>
              <i className={`fa-solid ${t.icon}`} /> {t.label}
            </button>
          ))}
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400"><i className="fa-solid fa-spinner fa-spin mr-2" /> Loading employee workspace...</div>
          ) : (
            <>
              {activeTab === 'cockpit' && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
                  <div className="p-4 bg-slate-50 rounded-xl border">
                    <div className="text-slate-400 uppercase font-bold text-[10px]">Annual CTC (INR)</div>
                    <div className="text-xl font-black text-slate-900 mt-1">{formatINR(emp.annual_ctc_inr || comp.annual_ctc_inr || 1800000)}</div>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl border">
                    <div className="text-slate-400 uppercase font-bold text-[10px]">Monthly Net Pay</div>
                    <div className="text-xl font-black text-emerald-600 mt-1">{formatINR(comp.monthly_net_inr || 118500)}</div>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl border">
                    <div className="text-slate-400 uppercase font-bold text-[10px]">Leave Balance</div>
                    <div className="text-xl font-black text-indigo-600 mt-1">{data?.leave_balance_days ?? 18} Days</div>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl border">
                    <div className="text-slate-400 uppercase font-bold text-[10px]">Assigned Assets</div>
                    <div className="text-xl font-black text-blue-600 mt-1">{assets.length} Devices</div>
                  </div>
                </div>
              )}

              {activeTab === 'compensation' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 bg-slate-50 rounded-xl border space-y-2">
                    <h4 className="font-bold text-slate-900">New Labour Wage Code 50% Basic Breakdown</h4>
                    <div className="flex justify-between"><span>Basic Salary (50%):</span><strong>{formatINR(comp.monthly_basic_inr || 75000)}/mo</strong></div>
                    <div className="flex justify-between"><span>HRA &amp; Special Allowances:</span><strong>{formatINR(comp.monthly_hra_inr || 45000)}/mo</strong></div>
                    <div className="flex justify-between"><span>EPF Employee + Employer:</span><strong>{formatINR(comp.monthly_pf_inr || 3600)}/mo</strong></div>
                    <div className="flex justify-between border-t pt-2 font-bold text-emerald-700"><span>Net Take-Home:</span><span>{formatINR(comp.monthly_net_inr || 118500)}/mo</span></div>
                  </div>
                  <div className="p-4 bg-slate-50 rounded-xl border space-y-2">
                    <h4 className="font-bold text-slate-900">Statutory Identifiers</h4>
                    <div className="flex justify-between"><span>UAN (EPFO):</span><span className="font-mono">{emp.uan_number || '101928374650'}</span></div>
                    <div className="flex justify-between"><span>PAN:</span><span className="font-mono">{emp.pan_number || 'ABCDE1234F'}</span></div>
                    <div className="flex justify-between"><span>Bank Account:</span><span className="font-mono">{emp.bank_account_masked || 'HDFC ****4821'}</span></div>
                  </div>
                </div>
              )}

              {activeTab === 'attendance' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr><th className="p-3">Date</th><th className="p-3">Clock In</th><th className="p-3">Location / Geofence</th><th className="p-3">Status</th></tr>
                    </thead>
                    <tbody>
                      {attendance.length === 0 ? (
                        <tr><td colSpan={4} className="p-6 text-center text-slate-400">No attendance punches recorded yet. Click Quick Punch In / Out above.</td></tr>
                      ) : (
                        attendance.map((a: any, idx: number) => (
                          <tr key={idx} className="border-b border-slate-100">
                            <td className="p-3 font-mono">{formatDate(a.date || a.punch_time)}</td>
                            <td className="p-3 font-mono">{a.clock_in || a.punch_time}</td>
                            <td className="p-3">{a.location_name || 'Horamavu HQ Geofenced'}</td>
                            <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{a.status || 'Verified'}</span></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'leaves' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr><th className="p-3">Type</th><th className="p-3">Dates</th><th className="p-3">Reason</th><th className="p-3">Status</th></tr>
                    </thead>
                    <tbody>
                      {leaves.map((l: any, idx: number) => (
                        <tr key={idx} className="border-b border-slate-100">
                          <td className="p-3 font-bold">{l.leave_type}</td>
                          <td className="p-3 font-mono">{l.start_date} to {l.end_date}</td>
                          <td className="p-3 text-slate-600">{l.reason}</td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">{l.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'learning' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr><th className="p-3">Module</th><th className="p-3">Progress</th><th className="p-3">Score</th><th className="p-3">Status</th></tr>
                    </thead>
                    <tbody>
                      {learning.map((t: any, idx: number) => (
                        <tr key={idx} className="border-b border-slate-100">
                          <td className="p-3 font-bold">{t.module_title || t.title}</td>
                          <td className="p-3 font-mono">{t.progress_pct}%</td>
                          <td className="p-3 font-mono">{t.score_pct}%</td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{t.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'assets' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr><th className="p-3">Asset Tag</th><th className="p-3">Hardware</th><th className="p-3">Serial</th><th className="p-3">Encryption</th></tr>
                    </thead>
                    <tbody>
                      {assets.map((a: any, idx: number) => (
                        <tr key={idx} className="border-b border-slate-100">
                          <td className="p-3 font-mono font-bold text-blue-700">{a.asset_tag}</td>
                          <td className="p-3 font-bold">{a.make_model}</td>
                          <td className="p-3 font-mono">{a.serial_number}</td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">Encrypted</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {modal === 'leave' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleApplyLeave} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Apply for Leave ({empCode})</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Leave Type</label>
                <select value={leaveForm.leave_type} onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  <option value="Casual Leave (CL)">Casual Leave (CL)</option>
                  <option value="Earned Leave (EL)">Earned Leave (EL)</option>
                  <option value="Sick Leave (SL)">Sick Leave (SL)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Start Date</label>
                  <input type="date" value={leaveForm.start_date} onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block font-bold mb-1">End Date</label>
                  <input type="date" value={leaveForm.end_date} onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Reason *</label>
                <textarea required rows={2} value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold">Submit Leave</button>
            </div>
          </form>
        </div>
      )}

      {modal === 'ticket' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleRaiseTicket} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Raise Internal Helpdesk Ticket</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Subject *</label>
                <input required value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Description *</label>
                <textarea required rows={3} value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold">Raise Ticket</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default EmployeePortalView;
