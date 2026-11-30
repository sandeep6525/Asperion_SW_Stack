import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const DEPT_TABS = [
  { key: 'ALL', label: 'All Departments' },
  { key: 'IT_INFRASTRUCTURE', label: 'IT & Infrastructure' },
  { key: 'HR_PEOPLE', label: 'HR & People' },
  { key: 'FINANCE_ACCOUNTS', label: 'Finance & Tax' },
  { key: 'LEGAL_COMPLIANCE', label: 'Legal' },
  { key: 'SECOPS_CYBER', label: 'SecOps' },
  { key: 'PMO_ENGINEERING', label: 'PMO & Dev' },
];

export const InternalSupportView: React.FC = () => {
  const [summary, setSummary] = useState<any>(null);
  const [tickets, setTickets] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newTicket, setNewTicket] = useState({
    department: 'IT_INFRASTRUCTURE',
    category: 'Access / Hardware',
    subject: '',
    description: '',
    priority: 'P2-High',
    requester_name: 'Varadi Vijay',
    requester_email: 'varadi.vijay@asperion.in',
    requester_department: 'EXECUTIVE',
  });

  const [detailTicket, setDetailTicket] = useState<any>(null);
  const [commentText, setCommentText] = useState('');

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sRes, tRes, nRes] = await Promise.all([
        axios.get('/api/v1/internal-support/summary').catch(() => ({ data: null })),
        axios.get('/api/v1/internal-support/tickets?limit=500').catch(() => ({ data: [] })),
        axios.get('/api/v1/internal-support/notifications?limit=50').catch(() => ({ data: [] })),
      ]);
      setSummary(sRes.data || null);
      setTickets(Array.isArray(tRes.data) ? tRes.data : []);
      setNotifications(Array.isArray(nRes.data) ? nRes.data : []);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load Internal Service Desk.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSyncAlerts = async () => {
    setBusy(true);
    try {
      await axios.post('/api/v1/internal-support/notifications/sync-system-alerts').catch(() => null);
      await loadData();
      showFeedback('success', 'System alerts synchronized across all enterprise modules.');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkAllRead = async () => {
    setBusy(true);
    try {
      await axios.post('/api/v1/internal-support/notifications/mark-all-read');
      showFeedback('success', 'All notifications marked as read.');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to mark notifications read.');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkNotifRead = async (id: number) => {
    try {
      await axios.patch(`/api/v1/internal-support/notifications/${id}/read`);
      await loadData();
    } catch {
      // ignore
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/internal-support/tickets', newTicket);
      setCreateOpen(false);
      setNewTicket({
        department: 'IT_INFRASTRUCTURE',
        category: 'Access / Hardware',
        subject: '',
        description: '',
        priority: 'P2-High',
        requester_name: 'Varadi Vijay',
        requester_email: 'varadi.vijay@asperion.in',
        requester_department: 'EXECUTIVE',
      });
      showFeedback('success', 'Internal Service Desk ticket created!');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to create ticket.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenTicket = async (ticketId: number) => {
    try {
      const res = await axios.get(`/api/v1/internal-support/tickets/${ticketId}`);
      setDetailTicket(res.data);
    } catch {
      // ignore
    }
  };

  const handleUpdateTicketStatus = async (status: string) => {
    if (!detailTicket) return;
    setBusy(true);
    try {
      await axios.patch(`/api/v1/internal-support/tickets/${detailTicket.id}`, { status });
      showFeedback('success', `Ticket ${detailTicket.ticket_number} marked ${status}.`);
      await handleOpenTicket(detailTicket.id);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update ticket.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailTicket || !commentText.trim()) return;
    setBusy(true);
    try {
      await axios.post(`/api/v1/internal-support/tickets/${detailTicket.id}/comments`, {
        author_name: 'Varadi Vijay',
        comment_text: commentText.trim(),
      });
      setCommentText('');
      await handleOpenTicket(detailTicket.id);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to post comment.');
    } finally {
      setBusy(false);
    }
  };

  const filteredTickets = tickets.filter((t) => {
    if (deptFilter !== 'ALL' && t.department !== deptFilter) return false;
    if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
    if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="w-full">
      <section id="view-internal-support" className="module-view space-y-6">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
          >
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700">
              <i className="fa-solid fa-xmark" />
            </button>
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <i className="fa-solid fa-headset text-purple-600" /> Internal Service Desk &amp; Cross-Group Alerts
            </h2>
            <p className="text-sm text-slate-500">
              Unified employee helpdesk, SLA tracking, incident triage, and omni-channel alert bus across all enterprise departments.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleSyncAlerts}
              disabled={busy}
              className="text-xs font-semibold px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 transition flex items-center gap-1.5 shadow-sm"
            >
              <i className={`fa-solid fa-arrows-rotate ${busy ? 'fa-spin' : ''}`} /> Sync System Alerts
            </button>
            <button
              onClick={() => setCreateOpen(true)}
              className="text-xs font-semibold px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition flex items-center gap-1.5 shadow"
            >
              <i className="fa-solid fa-plus" /> Create Internal Ticket
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadData} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">Retry</button>
          </div>
        )}

        {/* Service Desk Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold uppercase text-slate-400 mb-1">Total Service Tickets</div>
            <div className="text-2xl font-bold text-slate-900">{loading ? '...' : summary?.total_tickets ?? tickets.length}</div>
            <div className="text-xs text-slate-500 mt-2">Across 7 Functional Units</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold uppercase text-slate-400 mb-1">Open / In Progress</div>
            <div className="text-2xl font-bold text-amber-600">
              {loading ? '...' : summary ? summary.open_tickets + summary.in_progress_tickets : 0}
            </div>
            <div className="text-xs text-amber-600 mt-2 font-medium">Active Queue</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold uppercase text-slate-400 mb-1">SLA Compliance Rate</div>
            <div className="text-2xl font-bold text-emerald-600">
              {summary ? `${Number(summary.sla_compliance_pct).toFixed(1)}%` : '100.0%'}
            </div>
            <div className="text-xs text-emerald-600 mt-2 font-medium">Standard Adherence</div>
          </div>
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs font-semibold uppercase text-slate-400 mb-1">Critical P1 Tickets</div>
            <div className="text-2xl font-bold text-red-600">{loading ? '...' : summary?.critical_p1_tickets ?? 0}</div>
            <div className="text-xs text-red-600 mt-2 font-medium">2h SLA Window</div>
          </div>
        </div>

        {/* Department Breakdown Bar */}
        {summary?.departments && summary.departments.length > 0 && (
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center justify-between">
              <span>Departmental Service Desk Load</span>
              <span className="text-[11px] font-normal text-slate-400">Click department card to filter</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3 text-center">
              {summary.departments.map((d: any) => (
                <button
                  key={d.department}
                  onClick={() => setDeptFilter(d.department)}
                  className={`p-2.5 rounded-lg border transition text-center ${deptFilter === d.department ? 'bg-purple-50 border-purple-400' : 'bg-slate-50 hover:bg-purple-50 border-slate-200'
                    }`}
                >
                  <div className="text-[11px] font-bold text-slate-700 truncate">{d.display_name?.split(' ')[0]}</div>
                  <div className="text-base font-extrabold text-slate-900 mt-0.5">
                    {d.total_tickets} <span className="text-[10px] text-slate-400 font-normal">tkts</span>
                  </div>
                  <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">{d.sla_compliance_pct}% SLA</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tickets Workspace */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 bg-slate-50/70 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
              {DEPT_TABS.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setDeptFilter(t.key)}
                  className={`px-3 py-1.5 rounded-lg text-xs whitespace-nowrap transition ${deptFilter === t.key
                    ? 'font-semibold bg-purple-600 text-white shadow-sm'
                    : 'font-medium text-slate-600 hover:bg-slate-200'
                    }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="text-xs bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-medium text-slate-700">
                <option value="ALL">All Priorities</option>
                <option value="P1-Critical">P1-Critical</option>
                <option value="P2-High">P2-High</option>
                <option value="P3-Medium">P3-Medium</option>
                <option value="P4-Low">P4-Low</option>
              </select>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="text-xs bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 font-medium text-slate-700">
                <option value="ALL">All Statuses</option>
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-600 font-bold border-b border-slate-200">
                  <th className="p-3.5">Ticket #</th>
                  <th className="p-3.5">Department</th>
                  <th className="p-3.5">Category &amp; Subject</th>
                  <th className="p-3.5">Priority</th>
                  <th className="p-3.5">Requester</th>
                  <th className="p-3.5">Assignee</th>
                  <th className="p-3.5">SLA Target</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={9} className="p-8 text-center text-slate-400">Loading service desk tickets...</td></tr>
                ) : filteredTickets.length === 0 ? (
                  <tr><td colSpan={9} className="p-8 text-center text-slate-400">No service desk tickets match selected filters.</td></tr>
                ) : (
                  filteredTickets.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="p-3.5 font-mono font-bold text-purple-700">{t.ticket_number}</td>
                      <td className="p-3.5 text-slate-600">{t.department}</td>
                      <td className="p-3.5">
                        <div className="font-semibold text-slate-900">{t.subject}</div>
                        <div className="text-[10px] text-slate-400">{t.category}</div>
                      </td>
                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${String(t.priority).includes('P1') ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                          {t.priority}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-700">{t.requester_name}</td>
                      <td className="p-3.5 text-slate-600">{t.assignee_name || 'Auto-Queue'}</td>
                      <td className="p-3.5 font-mono text-slate-500">{t.sla_target_hours || 4}h</td>
                      <td className="p-3.5">
                        <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${t.status === 'Resolved' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-50 text-blue-700'}`}>
                          {t.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-right">
                        <button onClick={() => handleOpenTicket(t.id)} className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded font-bold text-slate-700">
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Cross-Functional System Alert Feed */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4 border-b pb-3">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <i className="fa-solid fa-tower-broadcast text-blue-600" /> Omni-Channel Cross-Group Notification Center
              </h3>
              <p className="text-xs text-slate-500">Live operational alerts across Governance, Finance, HRMS, SecOps, and Infrastructure.</p>
            </div>
            <button onClick={handleMarkAllRead} disabled={busy} className="text-xs px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-medium transition">
              Mark All Read
            </button>
          </div>
          <div className="space-y-2.5">
            {notifications.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-400">No system alerts in feed.</div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs ${n.is_read ? 'bg-slate-50 border-slate-200 opacity-75' : 'bg-blue-50/40 border-blue-200'}`}>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-blue-700">{n.source_module || n.category}</span>
                      <span className="font-bold text-slate-900">{n.title}</span>
                    </div>
                    <p className="text-slate-600 mt-0.5">{n.message}</p>
                  </div>
                  {!n.is_read && (
                    <button onClick={() => handleMarkNotifRead(n.id)} className="px-2.5 py-1 bg-white border border-slate-300 rounded text-[11px] font-semibold shrink-0">
                      Mark Read
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Modal: Create Ticket */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleCreateTicket} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-headset text-purple-600" /> Submit Internal Service Ticket
              </h3>
              <button type="button" onClick={() => setCreateOpen(false)} className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Department</label>
                  <select
                    value={newTicket.department}
                    onChange={(e) => setNewTicket({ ...newTicket, department: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    {DEPT_TABS.filter((d) => d.key !== 'ALL').map((d) => (
                      <option key={d.key} value={d.key}>{d.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Priority (SLA Window)</label>
                  <select
                    value={newTicket.priority}
                    onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="P1-Critical">P1 - Critical (2h SLA)</option>
                    <option value="P2-High">P2 - High (8h SLA)</option>
                    <option value="P3-Medium">P3 - Medium (24h SLA)</option>
                    <option value="P4-Low">P4 - Low (72h SLA)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Category / Request Type *</label>
                <input
                  required
                  value={newTicket.category}
                  onChange={(e) => setNewTicket({ ...newTicket, category: e.target.value })}
                  placeholder="e.g. Hardware Provisioning, VPN Access, Payroll Query..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Subject *</label>
                <input
                  required
                  value={newTicket.subject}
                  onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                  placeholder="Concise summary of request or problem"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Detailed Description &amp; Context *</label>
                <textarea
                  required
                  rows={3}
                  value={newTicket.description}
                  onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                  placeholder="Provide full context, affected systems, error codes, or details..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Requester Name</label>
                  <input
                    value={newTicket.requester_name}
                    onChange={(e) => setNewTicket({ ...newTicket, requester_name: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Requester Email</label>
                  <input
                    type="email"
                    value={newTicket.requester_email}
                    onChange={(e) => setNewTicket({ ...newTicket, requester_email: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Requester Dept</label>
                  <input
                    value={newTicket.requester_department}
                    onChange={(e) => setNewTicket({ ...newTicket, requester_department: e.target.value })}
                    className="w-full px-2.5 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold">
                {busy ? 'Submitting...' : 'Submit & Dispatch Ticket'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Ticket Detail */}
      {detailTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">{detailTicket.ticket_number} &mdash; {detailTicket.subject}</h3>
              <button onClick={() => setDetailTicket(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <p className="text-slate-600 bg-slate-50 p-3 rounded-lg border">{detailTicket.description}</p>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-700">Update Status:</span>
                {['Open', 'In Progress', 'Resolved'].map((st) => (
                  <button
                    key={st}
                    onClick={() => handleUpdateTicketStatus(st)}
                    className={`px-2.5 py-1 rounded font-bold border ${detailTicket.status === st ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-slate-700'}`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <form onSubmit={handleAddComment} className="flex gap-2">
                <input value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Add resolution note..." className="flex-1 px-3 py-2 border rounded-lg" />
                <button type="submit" disabled={busy} className="px-3 py-2 bg-slate-800 text-white rounded-lg font-bold">Post</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InternalSupportView;
