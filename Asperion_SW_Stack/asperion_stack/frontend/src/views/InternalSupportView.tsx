import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';

const DEPT_TABS = [
  { key: 'ALL', label: 'All Departments' },
  { key: 'IT_INFRASTRUCTURE', label: 'IT & Infrastructure' },
  { key: 'HR_PEOPLE', label: 'HR & People' },
  { key: 'FINANCE_ACCOUNTS', label: 'Finance & Tax' },
  { key: 'LEGAL_COMPLIANCE', label: 'Legal' },
  { key: 'ADMIN_WORKPLACE', label: 'Workplace' },
  { key: 'SECOPS_CYBER', label: 'SecOps' },
  { key: 'PMO_ENGINEERING', label: 'PMO & Dev' },
];

interface InternalSupportViewProps {
  persona?: string;
}

const SUPPORT_PERSONA_CONTEXT: Record<string, { name: string; email: string; dept: string; role: string; isManager: boolean }> = {
  'director@asperion.in': { name: 'Varadi Vijay', email: 'director@asperion.in', dept: 'GOVERNANCE', role: 'DIRECTOR', isManager: true },
  'hr@asperion.in': { name: 'People Operations Lead', email: 'hr@asperion.in', dept: 'HR_PEOPLE', role: 'HR_HEAD', isManager: true },
  'finance@asperion.in': { name: 'Finance Head', email: 'finance@asperion.in', dept: 'FINANCE_ACCOUNTS', role: 'FINANCE_HEAD', isManager: true },
  'delivery@asperion.in': { name: 'PMO Delivery Lead', email: 'delivery@asperion.in', dept: 'PMO_ENGINEERING', role: 'DELIVERY_HEAD', isManager: true },
  'soc@asperion.in': { name: 'CISO / SOC Lead', email: 'soc@asperion.in', dept: 'SECOPS_CYBER', role: 'SOC_LEAD', isManager: true },
  'employee@asperion.in': { name: 'Arjun Sharma', email: 'employee@asperion.in', dept: 'ENGINEERING', role: 'EMPLOYEE', isManager: false },
};

export const InternalSupportView: React.FC<InternalSupportViewProps> = ({ persona = 'director@asperion.in' }) => {
  const currentUser = SUPPORT_PERSONA_CONTEXT[persona] || SUPPORT_PERSONA_CONTEXT['director@asperion.in'];
  const actorHeaders = { 'X-User-Email': currentUser.email };

  const [summary, setSummary] = useState<any>(null);
  const [tickets, setTickets] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [deptFilter, setDeptFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [notifSeverityFilter, setNotifSeverityFilter] = useState('ALL');

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newTicket, setNewTicket] = useState({
    department: 'IT_INFRASTRUCTURE',
    category: '',
    subject: '',
    description: '',
    priority: 'P3-Medium',
    requester_name: currentUser.name,
    requester_email: currentUser.email,
    requester_department: currentUser.dept,
  });

  const [detailTicket, setDetailTicket] = useState<any>(null);
  const [editTicketForm, setEditTicketForm] = useState({
    status: 'Open',
    assigned_to: '',
    resolution_summary: '',
    satisfaction_score: 5,
  });
  const [commentText, setCommentText] = useState('');
  const [isInternalNote, setIsInternalNote] = useState(false);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sRes, tRes, nRes] = await Promise.all([
        axios.get('/api/v1/internal-support/summary', { headers: actorHeaders }),
        axios.get('/api/v1/internal-support/tickets?limit=1000', { headers: actorHeaders }),
        axios.get('/api/v1/internal-support/notifications?limit=50', { headers: actorHeaders }),
      ]);
      setSummary(sRes.data || null);
      setTickets(Array.isArray(tRes.data) ? tRes.data : []);
      setNotifications(Array.isArray(nRes.data) ? nRes.data : []);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load Internal Service Desk.');
    } finally {
      setLoading(false);
    }
  }, [currentUser.email]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSyncAlerts = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await axios.post('/api/v1/internal-support/sync-alerts', null, { headers: actorHeaders });
      setLastSyncedAt(res.data?.synced_at || new Date().toISOString());
      await loadData();
      showFeedback('success', `System alerts synchronized (${res.data?.created_alerts_count ?? 0} new alerts).`);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to synchronize system alerts.');
    } finally {
      setSyncing(false);
    }
  };

  const handleMarkAllRead = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await axios.post('/api/v1/internal-support/notifications/mark-all-read', null, { headers: actorHeaders });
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
      await axios.patch(`/api/v1/internal-support/notifications/${id}/read`, null, { headers: actorHeaders });
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to mark notification read.');
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await axios.post('/api/v1/internal-support/tickets', newTicket, { headers: actorHeaders });
      setCreateOpen(false);
      setNewTicket({
        department: 'IT_INFRASTRUCTURE',
        category: '',
        subject: '',
        description: '',
        priority: 'P3-Medium',
        requester_name: currentUser.name,
        requester_email: currentUser.email,
        requester_department: currentUser.dept,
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
      const res = await axios.get(`/api/v1/internal-support/tickets/${ticketId}`, { headers: actorHeaders });
      const t = res.data;
      setDetailTicket(t);
      setEditTicketForm({
        status: t.status || 'Open',
        assigned_to: t.assigned_to || 'Unassigned',
        resolution_summary: t.resolution_summary || '',
        satisfaction_score: t.satisfaction_score ?? 5,
      });
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to load ticket details.');
    }
  };

  const handleRespondToAlert = async (notif: any) => {
    const match = String(notif.title || '').match(/[A-Z]+-TKT-\d+-\d+/);
    if (match) {
      const found = tickets.find((t) => t.ticket_number === match[0]);
      if (found) {
        await handleOpenTicket(found.id);
        return;
      }
    }
    showFeedback('error', 'No linked internal ticket found for this alert.');
  };

  const handleSaveTicketUpdates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailTicket || busy) return;
    setBusy(true);
    try {
      await axios.patch(
        `/api/v1/internal-support/tickets/${detailTicket.id}`,
        {
          status: editTicketForm.status,
          assigned_to: editTicketForm.assigned_to,
          resolution_summary: editTicketForm.resolution_summary,
          satisfaction_score: Number(editTicketForm.satisfaction_score) || 5,
        },
        { headers: actorHeaders }
      );
      showFeedback('success', `Ticket ${detailTicket.ticket_number} updated.`);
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
    if (!detailTicket || !commentText.trim() || busy) return;
    setBusy(true);
    try {
      await axios.post(
        `/api/v1/internal-support/tickets/${detailTicket.id}/comments`,
        {
          author_name: currentUser.name,
          message: commentText.trim(),
          is_internal_note: isInternalNote,
        },
        { headers: actorHeaders }
      );
      setCommentText('');
      setIsInternalNote(false);
      await handleOpenTicket(detailTicket.id);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to post comment.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setDeptFilter('ALL');
    setPriorityFilter('ALL');
    setStatusFilter('ALL');
  };

  const q = searchQuery.trim().toLowerCase();
  const filteredTickets = tickets.filter((t) => {
    if (deptFilter !== 'ALL' && t.department !== deptFilter) return false;
    if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
    if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
    if (q && !`${t.ticket_number} ${t.subject} ${t.category} ${t.requester_name} ${t.assigned_to || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const filteredNotifications = notifications.filter((n) => {
    if (notifSeverityFilter === 'UNREAD' && n.is_read) return false;
    if (notifSeverityFilter !== 'ALL' && notifSeverityFilter !== 'UNREAD' && n.severity !== notifSeverityFilter) return false;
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
            {lastSyncedAt && (
              <span className="text-[11px] text-emerald-700 font-medium">
                Last synced: {new Date(lastSyncedAt).toLocaleTimeString('en-IN')}
              </span>
            )}
            <button
              onClick={handleSyncAlerts}
              disabled={syncing || !currentUser.isManager}
              title={currentUser.isManager ? 'Synchronize system alerts across modules' : 'Restricted to Department / Support Managers'}
              className="text-xs font-semibold px-3.5 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 disabled:cursor-not-allowed text-slate-700 rounded-lg border border-slate-300 transition flex items-center gap-1.5 shadow-sm"
            >
              <i className={`fa-solid fa-arrows-rotate ${syncing ? 'fa-spin' : ''}`} /> {syncing ? 'Syncing...' : 'Sync System Alerts'}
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
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <i className="fa-solid fa-search absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-[11px]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tickets..."
                  className="pl-7 pr-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700 w-44 focus:outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>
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
                <option value="Closed">Closed</option>
              </select>
              {(searchQuery || deptFilter !== 'ALL' || priorityFilter !== 'ALL' || statusFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs px-2.5 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg font-semibold"
                >
                  Reset
                </button>
              )}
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
                  <tr><td colSpan={9} className="p-8 text-center text-slate-400">No service desk tickets found matching filters.</td></tr>
                ) : (
                  filteredTickets.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50">
                      <td className="p-3.5 font-mono font-bold text-purple-700 whitespace-nowrap">{t.ticket_number}</td>
                      <td className="p-3.5 text-slate-600">{t.department}</td>
                      <td className="p-3.5">
                        <div className="font-semibold text-slate-900">{t.subject}</div>
                        <div className="text-[10px] text-slate-400">{t.category}</div>
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${String(t.priority).includes('P1') ? 'bg-red-100 text-red-800' : String(t.priority).includes('P2') ? 'bg-amber-100 text-amber-800' : 'bg-blue-50 text-blue-700'}`}>
                          {t.priority}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-700">
                        <div>{t.requester_name}</div>
                        <div className="text-[10px] text-slate-400">{t.requester_email}</div>
                      </td>
                      <td className="p-3.5 text-slate-600">{t.assigned_to || 'Unassigned'}</td>
                      <td className="p-3.5 font-mono whitespace-nowrap">
                        {t.sla_breached ? (
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold text-[10px]">BREACHED</span>
                        ) : (
                          <span className="text-slate-500">{t.sla_target_hours || 4}h</span>
                        )}
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${t.status === 'Resolved' || t.status === 'Closed' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
                          {t.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap">
                        <button onClick={() => handleOpenTicket(t.id)} className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded font-bold text-slate-700 text-[11px]">
                          View / Resolve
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
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 border-b pb-3">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <i className="fa-solid fa-tower-broadcast text-blue-600" /> Omni-Channel Cross-Group Notification Center
              </h3>
              <p className="text-xs text-slate-500">Live operational alerts across Governance, Finance, HRMS, SecOps, and Infrastructure.</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={notifSeverityFilter}
                onChange={(e) => setNotifSeverityFilter(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-200 rounded px-2 py-1 font-medium text-slate-700"
              >
                <option value="ALL">All Alerts</option>
                <option value="UNREAD">Unread Only</option>
                <option value="CRITICAL">Critical</option>
                <option value="WARNING">Warning</option>
                <option value="INFO">Info</option>
              </select>
              <button onClick={handleMarkAllRead} disabled={busy} className="text-xs px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-medium transition">
                Mark All Read
              </button>
            </div>
          </div>
          <div className="space-y-2.5">
            {filteredNotifications.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-400">No system alerts match the selected filter.</div>
            ) : (
              filteredNotifications.map((n) => {
                const isCrit = n.severity === 'CRITICAL';
                const hasLinkedTicket = /[A-Z]+-TKT-\d+-\d+/.test(String(n.title || ''));
                return (
                  <div
                    key={n.id}
                    className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${n.is_read
                      ? 'bg-slate-50 border-slate-200 opacity-75'
                      : isCrit
                        ? 'bg-rose-50/70 border-rose-200'
                        : 'bg-blue-50/40 border-blue-200'
                      }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className={`px-2 py-0.5 rounded font-bold text-[10px] shrink-0 mt-0.5 ${isCrit ? 'bg-red-600 text-white' : 'bg-amber-100 text-amber-800'}`}>
                        {n.severity || 'INFO'}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span className="font-mono font-bold text-slate-700">{n.notification_code}</span>
                          <span>&bull; {n.module_source || 'SYSTEM'}</span>
                          <span>&bull; Target: {n.target_role || 'ALL'}</span>
                        </div>
                        <div className="font-bold text-slate-900 mt-0.5">{n.title}</div>
                        <p className="text-slate-600 mt-0.5">{n.message}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {hasLinkedTicket && (
                        <button
                          type="button"
                          onClick={() => handleRespondToAlert(n)}
                          className="px-2.5 py-1 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 rounded text-[11px] font-bold"
                        >
                          Respond Ticket
                        </button>
                      )}
                      {!n.is_read && (
                        <button onClick={() => handleMarkNotifRead(n.id)} className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded text-[11px] font-semibold">
                          Read
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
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

      {/* Modal: Ticket Detail & Resolution */}
      {detailTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-2xl w-full overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-start gap-3 shrink-0">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-mono font-bold text-[11px]">{detailTicket.ticket_number}</span>
                  <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-bold text-[11px]">{detailTicket.priority}</span>
                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-bold text-[11px]">{detailTicket.status}</span>
                </div>
                <h3 className="font-bold text-base text-slate-900">{detailTicket.subject}</h3>
              </div>
              <button type="button" onClick={() => setDetailTicket(null)} className="text-slate-400 hover:text-slate-700 p-1">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs overflow-y-auto">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Description</div>
                <p className="text-slate-800 leading-relaxed">{detailTicket.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 text-[11px] text-slate-600">
                  <span>Requester: <strong>{detailTicket.requester_name}</strong> ({detailTicket.requester_email})</span>
                  <span>Department: <strong>{detailTicket.department}</strong></span>
                  <span>
                    SLA Target: <strong className={detailTicket.sla_breached ? 'text-rose-600' : 'text-slate-800'}>
                      {detailTicket.sla_target_hours || 4}h {detailTicket.sla_breached ? '(BREACHED)' : '(Active)'}
                    </strong>
                  </span>
                </div>
              </div>

              <form onSubmit={handleSaveTicketUpdates} className="bg-purple-50/40 p-4 rounded-xl border border-purple-100 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Update Status</label>
                    <select
                      value={editTicketForm.status}
                      disabled={!currentUser.isManager}
                      onChange={(e) => setEditTicketForm({ ...editTicketForm, status: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white disabled:bg-slate-100"
                    >
                      <option value="Open">Open</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Resolved">Resolved</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Assigned Specialist</label>
                    <input
                      disabled={!currentUser.isManager}
                      value={editTicketForm.assigned_to}
                      onChange={(e) => setEditTicketForm({ ...editTicketForm, assigned_to: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white disabled:bg-slate-100"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Resolution Summary</label>
                  <textarea
                    rows={2}
                    disabled={!currentUser.isManager}
                    value={editTicketForm.resolution_summary}
                    onChange={(e) => setEditTicketForm({ ...editTicketForm, resolution_summary: e.target.value })}
                    placeholder="Document the root cause and implemented resolution..."
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white disabled:bg-slate-100"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-700">Requester Satisfaction (CSAT):</span>
                    <select
                      disabled={!currentUser.isManager}
                      value={editTicketForm.satisfaction_score}
                      onChange={(e) => setEditTicketForm({ ...editTicketForm, satisfaction_score: Number(e.target.value) })}
                      className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white disabled:bg-slate-100"
                    >
                      <option value={5}>★★★★★ 5 Stars (Exceptional)</option>
                      <option value={4}>★★★★☆ 4 Stars (Good)</option>
                      <option value={3}>★★★☆☆ 3 Stars (Satisfactory)</option>
                      <option value={2}>★★☆☆☆ 2 Stars (Needs Improvement)</option>
                      <option value={1}>★☆☆☆☆ 1 Star (Poor)</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={busy || !currentUser.isManager}
                    title={currentUser.isManager ? 'Save ticket updates' : 'Restricted to Department / Support Managers'}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white rounded-lg font-bold flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-check" /> {busy ? 'Saving...' : 'Save Ticket Updates'}
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                <div className="font-bold text-slate-700 uppercase text-[10px] tracking-wider flex items-center gap-1.5">
                  <i className="fa-regular fa-comments" /> Activity &amp; Discussion Thread
                </div>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {(() => {
                    try {
                      const arr = JSON.parse(detailTicket.comments_json || '[]');
                      return Array.isArray(arr) && arr.length > 0 ? (
                        arr.map((c: any, idx: number) => (
                          <div key={idx} className={`p-3 rounded-xl border ${c.is_internal ? 'bg-amber-50/60 border-amber-200' : 'bg-slate-50 border-slate-200'}`}>
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-slate-800">
                                {c.author} {c.is_internal && <span className="ml-1 px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded text-[9px]">Internal Note</span>}
                              </span>
                              <span className="font-mono text-slate-400">{c.timestamp}</span>
                            </div>
                            <div className="text-slate-700 mt-1">{c.message}</div>
                          </div>
                        ))
                      ) : (
                        <div className="text-slate-400 italic">No activity comments yet.</div>
                      );
                    } catch {
                      return null;
                    }
                  })()}
                </div>
                <form onSubmit={handleAddComment} className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Type an update or internal note..."
                    className="flex-1 px-3 py-2 border border-slate-200 rounded-lg"
                  />
                  <label className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
                    <input type="checkbox" checked={isInternalNote} onChange={(e) => setIsInternalNote(e.target.checked)} />
                    Internal Note
                  </label>
                  <button type="submit" disabled={busy || !commentText.trim()} className="px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-45 text-white rounded-lg font-bold">
                    Post
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InternalSupportView;
