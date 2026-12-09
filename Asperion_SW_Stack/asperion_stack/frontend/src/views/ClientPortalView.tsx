import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { formatINR, formatDate } from '../utils/formatters';
import { downloadWithAuth } from '../utils/authenticatedDownload';
import { useAuth } from '../context/AuthContext';

type ClientTab = 'deliverables' | 'billing' | 'sla-tickets' | 'change-orders' | 'contracts';

export const ClientPortalView: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<ClientTab>('deliverables');
  const [selectedClient, setSelectedClient] = useState(() => user?.tenant_scope || '');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  // Modals
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [ticketForm, setTicketForm] = useState({
    contact_email: user?.email || '',
    subject: '',
    category: 'Technical Support',
    severity: 'P2-High',
    description: '',
  });

  const [signoffTarget, setSignoffTarget] = useState<any | null>(null);
  const [signoffForm, setSignoffForm] = useState({
    client_signatory_name: '',
    acceptance_notes: '',
  });

  const [paymentTarget, setPaymentTarget] = useState<any | null>(null);
  const [paymentForm, setPaymentForm] = useState({
    payment_reference: '',
    amount_inr: '',
    payment_mode: 'NEFT / RTGS',
    notes: '',
  });

  const [crReviewTarget, setCrReviewTarget] = useState<{ cr: any; action: 'APPROVE' | 'REJECT' } | null>(null);
  const [crReviewForm, setCrReviewForm] = useState({
    client_approver_name: '',
    review_notes: '',
  });

  const [detailModal, setDetailModal] = useState<{ title: string; subtitle?: string; rows: { label: string; value: string }[] } | null>(null);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get('/api/v1/portals/client/dashboard-data', {
        params: { client_name: selectedClient },
      });
      setData(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load Client SLA Portal.');
    } finally {
      setLoading(false);
    }
  }, [selectedClient]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLogTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!ticketForm.subject.trim() || !ticketForm.description.trim()) {
      setModalError('Subject and description are required.');
      return;
    }
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/portals/client/tickets', {
        client_name: selectedClient,
        contact_email: ticketForm.contact_email.trim() || 'client@enterprise.com',
        subject: ticketForm.subject.trim(),
        category: ticketForm.category,
        severity: ticketForm.severity,
        description: ticketForm.description.trim(),
      });
      setTicketModalOpen(false);
      setTicketForm({
        contact_email: 'cto@zenithglobal.com',
        subject: '',
        category: 'Technical Support',
        severity: 'P2-High',
        description: '',
      });
      showFeedback('success', res.data?.message || 'Client Support Ticket logged with 24x7 SLA timer.');
      setActiveTab('sla-tickets');
      await loadData();
    } catch (err: any) {
      setModalError(err?.response?.data?.detail || 'Failed to log ticket.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSignoff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signoffTarget) return;
    setModalError(null);
    if (!signoffForm.client_signatory_name.trim()) {
      setModalError('Authorized client signatory name is required.');
      return;
    }
    setBusy(true);
    try {
      const res = await axios.post(`/api/v1/portals/client/milestones/${signoffTarget.id}/signoff`, {
        client_signatory_name: signoffForm.client_signatory_name.trim(),
        approval_status: 'Client Approved',
        acceptance_notes: signoffForm.acceptance_notes.trim(),
      });
      setSignoffTarget(null);
      setSignoffForm({ client_signatory_name: '', acceptance_notes: '' });
      showFeedback('success', res.data?.message || 'Milestone signed off in UAT!');
      await loadData();
    } catch (err: any) {
      setModalError(err?.response?.data?.detail || 'Failed to sign off milestone.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmCRReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!crReviewTarget) return;
    setModalError(null);
    if (!crReviewForm.client_approver_name.trim()) {
      setModalError('Client approver name is required.');
      return;
    }
    setBusy(true);
    try {
      const res = await axios.post(`/api/v1/portals/client/change-requests/${crReviewTarget.cr.id}/review`, {
        action: crReviewTarget.action,
        client_approver_name: crReviewForm.client_approver_name.trim(),
        review_notes: crReviewForm.review_notes.trim(),
      });
      setCrReviewTarget(null);
      setCrReviewForm({ client_approver_name: '', review_notes: '' });
      showFeedback('success', res.data?.message || 'Change Request decision recorded.');
      await loadData();
    } catch (err: any) {
      setModalError(err?.response?.data?.detail || 'Failed to review Change Request.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentTarget) return;
    setModalError(null);
    const amt = Number(paymentForm.amount_inr);
    if (!paymentForm.payment_reference.trim() || Number.isNaN(amt) || amt <= 0) {
      setModalError('Valid payment reference and positive amount are required.');
      return;
    }
    setBusy(true);
    try {
      const res = await axios.post(`/api/v1/portals/client/invoices/${paymentTarget.id}/record-payment`, {
        payment_reference: paymentForm.payment_reference.trim(),
        amount_inr: amt,
        payment_mode: paymentForm.payment_mode,
        notes: paymentForm.notes.trim(),
      });
      setPaymentTarget(null);
      setPaymentForm({ payment_reference: '', amount_inr: '', payment_mode: 'NEFT / RTGS', notes: '' });
      showFeedback('success', res.data?.message || 'Invoice payment recorded.');
      await loadData();
    } catch (err: any) {
      setModalError(err?.response?.data?.detail || 'Failed to record payment.');
    } finally {
      setBusy(false);
    }
  };

  const availableClients: { name: string; code: string; tier: string }[] = data?.available_clients || [];
  const clientProfile = data?.client_profile || {};
  const kpis = data?.executive_kpis || {};
  const projects = data?.active_projects || [];
  const primaryProject = projects[0] || null;
  const milestones = data?.project_milestones || [];
  const wbsTasks = data?.wbs_tasks || [];
  const invoices = data?.billing_invoices || [];
  const tickets = data?.sla_tickets || [];
  const changeOrders = data?.change_orders || [];
  const contracts = data?.contracts_and_agreements || [];

  const isMilestoneSignedOff = (m: any) => ['Client Approved', 'Billed', 'Approved', 'Signed Off'].includes(m.status);
  const isCrDecided = (cr: any) => ['Client Approved', 'Rejected', 'Approved'].includes(cr.status);

  return (
    <div className="w-full">
      <section id="view-portal-client" className="module-view space-y-6">
        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${
              feedback.type === 'success'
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

        {/* Header & Client Switcher */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 p-6 rounded-2xl text-white shadow-xl border border-emerald-900/40">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 uppercase tracking-wider">
                <i className="fa-solid fa-handshake-angle mr-1" /> Authorized Client SLA Portal
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/40">
                <i className="fa-solid fa-file-contract mr-1" /> {data?.relationship_tier || 'Active MSA & Retainer'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                <i className="fa-solid fa-shield-check mr-1" /> {kpis.contracted_uptime_pct ?? 99.98}% SLA Availability ({kpis.sla_breaches_count ?? 0} Breaches)
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                <i className="fa-solid fa-certificate mr-1" /> GSTIN B2B Verified
              </span>
            </div>
            <div className="flex items-center gap-3.5">
              <img
                src="/static/img/logo.png"
                alt="Asperion"
                className="w-12 h-12 rounded-full border border-emerald-400/40 shadow-lg object-contain bg-slate-950 p-0.5 shrink-0"
              />
              <div>
                <h2 className="text-2xl font-black text-white">Client Project Delivery, Billing &amp; SLA Portal</h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Agile SOW delivery progress, UAT milestone sign-offs, commercial B2B tax invoices, change orders &amp; 24x7 SLA support.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-stretch lg:self-auto justify-end">
            <div className="flex items-center gap-1.5 bg-slate-800/90 border border-slate-700 px-3 py-1.5 rounded-xl shadow-inner">
              <i className="fa-solid fa-building text-emerald-400 text-xs" />
              <select
                value={selectedClient}
                disabled={loading}
                onChange={(e) => setSelectedClient(e.target.value)}
                className="bg-transparent text-white text-xs font-semibold focus:outline-none cursor-pointer max-w-[240px]"
              >
                {availableClients.length > 0 ? (
                  availableClients.map((c) => (
                    <option key={c.name} value={c.name} className="bg-slate-900 text-white">
                      {c.name} {c.tier ? `(${c.tier})` : ''}
                    </option>
                  ))
                ) : (
                  <option value={selectedClient} className="bg-slate-900 text-white">
                    {selectedClient}
                  </option>
                )}
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                setModalError(null);
                setTicketModalOpen(true);
              }}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition shadow flex items-center gap-1.5"
            >
              <i className="fa-solid fa-plus-circle" /> Log Support Ticket
            </button>
            <button
              type="button"
              onClick={() => downloadWithAuth(`/api/v1/portals/client/statement-of-account?client_name=${encodeURIComponent(selectedClient)}`, undefined, true).catch(() => {})}
              className="px-3.5 py-2 bg-slate-700/80 hover:bg-slate-700 text-white font-bold text-xs rounded-xl transition shadow flex items-center gap-1.5 border border-slate-600"
            >
              <i className="fa-solid fa-file-invoice" /> Statement of Account (SOA)
            </button>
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

        {/* Executive KPI Ribbon (6 Cards) */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Contracted SLA</div>
            <div className="text-xl font-black text-emerald-600 mt-1">{kpis.contracted_uptime_pct ?? 99.98}%</div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              P1 &lt; {kpis.p1_sla_target_hours ?? 1.0}h (Avg: {kpis.avg_p1_response_mins ?? 18}m)
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active SOW Budget</div>
            <div className="text-xl font-black text-blue-600 mt-1">{formatINR(kpis.total_sow_value_inr || 0)}</div>
            <div className="text-[10px] text-blue-600 mt-0.5 truncate">{clientProfile.account_code || 'Master Services (MSA)'}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Invoiced &amp; Billed</div>
            <div className="text-xl font-black text-slate-800 mt-1">{formatINR(kpis.total_billed_inr || 0)}</div>
            <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">{formatINR(kpis.total_received_inr || 0)} Remitted</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Balance Due</div>
            <div className="text-xl font-black text-amber-600 mt-1">{formatINR(kpis.outstanding_receivable_inr || 0)}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Net 30 Days Terms</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Milestone Progress</div>
            <div className="text-xl font-black text-purple-600 mt-1">{kpis.milestones_progress_pct ?? 0}%</div>
            <div className="text-[10px] text-purple-600 mt-0.5 truncate">
              {kpis.milestones_completed ?? 0}/{kpis.milestones_total ?? 0} &bull; {kpis.active_sprint_name || 'Active Sprint'}
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Executive SPOC</div>
            <div className="text-sm font-black text-slate-900 mt-1 truncate">
              {clientProfile.executive_sponsor ? clientProfile.executive_sponsor.split('(')[0].trim() : 'Varadi Vijay'}
            </div>
            <div className="text-[10px] text-purple-700 font-semibold mt-0.5 truncate">
              CSM: {clientProfile.primary_csm || 'Sneha Rao'}
            </div>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto text-xs font-bold">
          {[
            { id: 'deliverables' as ClientTab, label: 'Project Deliverables & UAT Milestones', icon: 'fa-diagram-project' },
            { id: 'billing' as ClientTab, label: 'Commercial Billing & Tax Invoices', icon: 'fa-file-invoice-dollar' },
            { id: 'sla-tickets' as ClientTab, label: '24x7 SLA Service Desk', icon: 'fa-headset' },
            { id: 'change-orders' as ClientTab, label: 'Scope Change Requests (CRs)', icon: 'fa-code-branch' },
            { id: 'contracts' as ClientTab, label: 'Legal Contracts & Compliance', icon: 'fa-file-signature' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-lg whitespace-nowrap transition flex items-center gap-1.5 ${
                activeTab === t.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              <i className={`fa-solid ${t.icon}`} /> {t.label}
            </button>
          ))}
        </div>

        {loading && !data ? (
          <div className="bg-white p-8 rounded-xl border border-slate-200 shadow-sm text-center text-xs text-slate-400">
            <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading client portal data...
          </div>
        ) : (
          <>
            {/* TAB 1: Deliverables & Milestones */}
            {activeTab === 'deliverables' && (
              <div className="space-y-6">
                {primaryProject && (
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          {primaryProject.code}
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {primaryProject.status}
                        </span>
                      </div>
                      <h3 className="font-bold text-slate-900 text-base">{primaryProject.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Lead Architect: <span className="font-semibold text-slate-700">{primaryProject.manager}</span> &bull; Schedule:{' '}
                        <span className="font-mono text-slate-600">{primaryProject.dates}</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-400 font-semibold uppercase">Total Contract Value</div>
                      <div className="text-2xl font-black text-slate-900">{formatINR(primaryProject.budget || 0)}</div>
                    </div>
                  </div>
                )}

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                      <i className="fa-solid fa-list-check text-emerald-600" /> Phase Milestones &amp; Client UAT Sign-off Registry
                    </h3>
                    <span className="text-xs text-slate-500">Deliverable linked billing with mandatory client sign-off</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">Phase / Milestone Deliverable</th>
                          <th className="p-3">Target Date</th>
                          <th className="p-3">Payment Weight</th>
                          <th className="p-3 text-right">Billing (INR)</th>
                          <th className="p-3">UAT Status</th>
                          <th className="p-3">Sign-off Details</th>
                          <th className="p-3 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {milestones.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="p-6 text-center text-slate-400">
                              No milestones registered for this client.
                            </td>
                          </tr>
                        ) : (
                          milestones.map((m: any) => {
                            const signed = isMilestoneSignedOff(m);
                            return (
                              <tr key={m.id}>
                                <td className="p-3">
                                  <div className="font-bold text-slate-900">{m.name}</div>
                                  <div className="text-[11px] text-slate-500">{m.deliverable_summary}</div>
                                </td>
                                <td className="p-3 font-mono text-slate-600">{formatDate(m.target_date)}</td>
                                <td className="p-3 font-mono">{m.payment_linked_percent}%</td>
                                <td className="p-3 text-right font-mono font-bold">{formatINR(m.billing_amount || 0)}</td>
                                <td className="p-3">
                                  <span
                                    className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                      signed ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-50 text-blue-700'
                                    }`}
                                  >
                                    {m.status}
                                  </span>
                                </td>
                                <td className="p-3 text-[11px] text-slate-600">
                                  {m.signoff_by ? (
                                    <div>
                                      <div className="font-semibold text-slate-800">{m.signoff_by}</div>
                                      <div className="text-[10px] text-slate-400">{m.signoff_at ? formatDate(m.signoff_at) : ''}</div>
                                    </div>
                                  ) : (
                                    <span className="text-slate-400">Pending Sign-off</span>
                                  )}
                                </td>
                                <td className="p-3 text-center">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDetailModal({
                                          title: m.name,
                                          subtitle: `Milestone ID #${m.id} • ${m.status}`,
                                          rows: [
                                            { label: 'Deliverable Summary', value: m.deliverable_summary || '—' },
                                            { label: 'Acceptance Criteria', value: m.acceptance_criteria || '—' },
                                            { label: 'Target Date', value: formatDate(m.target_date) },
                                            { label: 'Payment Weight', value: `${m.payment_linked_percent}%` },
                                            { label: 'Billing Amount', value: formatINR(m.billing_amount || 0) },
                                            { label: 'Sign-off By', value: m.signoff_by || 'Pending' },
                                            { label: 'Sign-off Notes', value: m.signoff_notes || '—' },
                                          ],
                                        })
                                      }
                                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-bold text-[11px]"
                                    >
                                      Details
                                    </button>
                                    {!signed && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => {
                                          setModalError(null);
                                          setSignoffForm({
                                            client_signatory_name: `${selectedClient} Authorized Signatory`,
                                            acceptance_notes: '',
                                          });
                                          setSignoffTarget(m);
                                        }}
                                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-[11px] disabled:opacity-60"
                                      >
                                        Sign Off UAT
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <h3 className="font-bold text-slate-800 text-sm mb-3 flex items-center gap-2">
                    <i className="fa-solid fa-bars-progress text-blue-600" /> Active Sprint Epics &amp; WBS Engineering Tasks
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-2.5">WBS Code</th>
                          <th className="p-2.5">Task / Epic Summary</th>
                          <th className="p-2.5">Sprint</th>
                          <th className="p-2.5">Assignee</th>
                          <th className="p-2.5">Hours (Act / Est)</th>
                          <th className="p-2.5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {wbsTasks.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="p-6 text-center text-slate-400">
                              No WBS tasks linked to active projects.
                            </td>
                          </tr>
                        ) : (
                          wbsTasks.map((w: any) => (
                            <tr key={w.id}>
                              <td className="p-2.5 font-mono font-bold text-blue-700">{w.code}</td>
                              <td className="p-2.5 font-semibold text-slate-800">{w.name}</td>
                              <td className="p-2.5 text-slate-600">{w.sprint}</td>
                              <td className="p-2.5 text-slate-600">{w.assignee}</td>
                              <td className="p-2.5 font-mono">
                                {w.actual_hours}h / {w.estimated_hours}h
                              </td>
                              <td className="p-2.5">
                                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">{w.status}</span>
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

            {/* TAB 2: Commercial Billing & Tax Invoices */}
            {activeTab === 'billing' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="text-[11px] font-bold text-slate-400 uppercase">Gross Billed to Date</div>
                    <div className="text-xl font-bold text-slate-800 mt-1">{formatINR(kpis.total_billed_inr || 0)}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{invoices.length} Tax Invoices Issued</div>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="text-[11px] font-bold text-slate-400 uppercase">Remittances Received</div>
                    <div className="text-xl font-bold text-emerald-600 mt-1">{formatINR(kpis.total_received_inr || 0)}</div>
                    <div className="text-[10px] text-emerald-600 mt-0.5">NEFT / RTGS Reconciled</div>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="text-[11px] font-bold text-slate-400 uppercase">Outstanding Balance Due</div>
                    <div className="text-xl font-bold text-amber-600 mt-1">{formatINR(kpis.outstanding_receivable_inr || 0)}</div>
                    <div className="text-[10px] text-amber-600 mt-0.5">Net 30 Days Terms</div>
                  </div>
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="text-[11px] font-bold text-slate-400 uppercase">Applicable GST SAC</div>
                    <div className="text-xl font-bold text-purple-700 mt-1">998314</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">IT Software Design &amp; Architecture</div>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
                    <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                      <i className="fa-solid fa-file-invoice-dollar text-emerald-600" /> Official Commercial B2B Tax Invoices
                    </h3>
                    <button
                      type="button"
                      onClick={() => downloadWithAuth(`/api/v1/portals/client/statement-of-account?client_name=${encodeURIComponent(selectedClient)}`, undefined, true).catch(() => {})}
                      className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-lg transition flex items-center gap-1.5 shadow"
                    >
                      <i className="fa-solid fa-print" /> Print Statement of Account (SOA)
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">Invoice #</th>
                          <th className="p-3">Issue Date</th>
                          <th className="p-3">Due Date</th>
                          <th className="p-3 text-right">Taxable (INR)</th>
                          <th className="p-3 text-right">GST (INR)</th>
                          <th className="p-3 text-right font-bold text-slate-900">Total (INR)</th>
                          <th className="p-3 text-right">Received</th>
                          <th className="p-3 text-right">Balance Due</th>
                          <th className="p-3">Status</th>
                          <th className="p-3 text-center">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono">
                        {invoices.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="p-6 text-center text-slate-400 font-sans">
                              No commercial invoices found.
                            </td>
                          </tr>
                        ) : (
                          invoices.map((inv: any) => (
                            <tr key={inv.id}>
                              <td className="p-3 font-bold text-blue-700">{inv.number}</td>
                              <td className="p-3 text-slate-600">{formatDate(inv.date)}</td>
                              <td className="p-3 text-slate-600">{inv.due_date ? formatDate(inv.due_date) : '—'}</td>
                              <td className="p-3 text-right">{formatINR(inv.taxable || 0)}</td>
                              <td className="p-3 text-right">{formatINR(inv.tax || 0)}</td>
                              <td className="p-3 text-right font-bold text-slate-900">{formatINR(inv.total || 0)}</td>
                              <td className="p-3 text-right text-emerald-700">{formatINR(inv.received || 0)}</td>
                              <td className="p-3 text-right text-amber-700 font-bold">{formatINR(inv.balance || 0)}</td>
                              <td className="p-3 font-sans">
                                <span
                                  className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                    inv.status === 'Paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {inv.status}
                                </span>
                              </td>
                              <td className="p-3 text-center font-sans">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => downloadWithAuth(`/api/v1/portals/client/invoices/${inv.id}/html`, undefined, true).catch(() => {})}
                                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-bold text-[11px]"
                                  >
                                    View HTML
                                  </button>
                                  {inv.status !== 'Paid' && Number(inv.balance || 0) > 0 && (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => {
                                        setModalError(null);
                                        setPaymentForm({
                                          payment_reference: `UTR-${Date.now().toString().slice(-6)}`,
                                          amount_inr: String(inv.balance || inv.total || ''),
                                          payment_mode: 'NEFT / RTGS',
                                          notes: '',
                                        });
                                        setPaymentTarget(inv);
                                      }}
                                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-[11px]"
                                    >
                                      Record Payment
                                    </button>
                                  )}
                                </div>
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

            {/* TAB 3: 24x7 SLA Service Desk */}
            {activeTab === 'sla-tickets' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-emerald-100 text-emerald-800 rounded-xl">
                      <i className="fa-solid fa-headset text-lg" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">24x7 Mission-Critical SLA Support Registry</h3>
                      <p className="text-xs text-slate-500">
                        Target response: P1 &lt; {kpis.p1_sla_target_hours ?? 1.0}h, P2 &lt; {kpis.p2_sla_target_hours ?? 4.0}h &bull;{' '}
                        {kpis.sla_breaches_count ?? 0} SLA breaches recorded
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setModalError(null);
                      setTicketModalOpen(true);
                    }}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition shadow flex items-center gap-1.5"
                  >
                    <i className="fa-solid fa-plus-circle" /> Log Support Incident
                  </button>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">Ticket #</th>
                          <th className="p-3">Severity</th>
                          <th className="p-3">Category</th>
                          <th className="p-3">Subject / Incident Summary</th>
                          <th className="p-3">SLA Commitment</th>
                          <th className="p-3">Assigned SRE Lead</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Resolution Summary</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {tickets.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="p-6 text-center text-slate-400">
                              No SLA support tickets logged for this client.
                            </td>
                          </tr>
                        ) : (
                          tickets.map((t: any) => (
                            <tr key={t.id}>
                              <td className="p-3 font-mono font-bold text-emerald-700 whitespace-nowrap">{t.ticket_number}</td>
                              <td className="p-3 whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px] whitespace-nowrap">{t.severity}</span>
                              </td>
                              <td className="p-3 text-slate-600">{t.category}</td>
                              <td className="p-3">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDetailModal({
                                      title: `${t.ticket_number} — ${t.subject}`,
                                      subtitle: `${t.severity} • ${t.status}`,
                                      rows: [
                                        { label: 'Category', value: t.category || '—' },
                                        { label: 'Description', value: t.description || '—' },
                                        { label: 'SLA Target', value: `${t.sla_hours ?? 12}h` },
                                        { label: 'Assigned Engineer', value: t.assigned_engineer || '—' },
                                        { label: 'Resolution Summary', value: t.resolution_summary || 'Active in SRE queue' },
                                      ],
                                    })
                                  }
                                  className="font-bold text-slate-900 hover:text-emerald-700 text-left"
                                >
                                  {t.subject}
                                </button>
                              </td>
                              <td className="p-3 font-mono whitespace-nowrap">{t.sla_hours}h SLA</td>
                              <td className="p-3 text-slate-600 whitespace-nowrap">{t.assigned_engineer || 'SRE Lead'}</td>
                              <td className="p-3 whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px] whitespace-nowrap">{t.status}</span>
                              </td>
                              <td className="p-3 text-slate-500 max-w-xs truncate">{t.resolution_summary || 'Active in queue'}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: Scope Change Requests (CRs) */}
            {activeTab === 'change-orders' && (
              <div className="space-y-6">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <i className="fa-solid fa-code-branch text-blue-600" /> Scope Change Order Management (ISO 27001 / PMBOK)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Track and review commercial cost impacts and schedule deltas before contract baselining.
                  </p>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">CR #</th>
                          <th className="p-3">Title &amp; Scope Modification</th>
                          <th className="p-3">Business Rationale</th>
                          <th className="p-3 text-right">Cost Impact (INR)</th>
                          <th className="p-3">Schedule Delta</th>
                          <th className="p-3">Status</th>
                          <th className="p-3">Decision / Signatory</th>
                          <th className="p-3 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {changeOrders.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="p-6 text-center text-slate-400">
                              No scope change requests found.
                            </td>
                          </tr>
                        ) : (
                          changeOrders.map((cr: any) => {
                            const decided = isCrDecided(cr);
                            return (
                              <tr key={cr.id}>
                                <td className="p-3 font-mono font-bold text-purple-700">{cr.cr_number}</td>
                                <td className="p-3">
                                  <div className="font-bold text-slate-900">{cr.title}</div>
                                  <div className="text-[11px] text-slate-500">{cr.scope_impact}</div>
                                </td>
                                <td className="p-3 text-slate-600">{cr.reason}</td>
                                <td className="p-3 text-right font-mono font-bold">{formatINR(cr.cost_impact_inr || 0)}</td>
                                <td className="p-3 font-mono">{cr.schedule_impact_days ?? 0} days</td>
                                <td className="p-3">
                                  <span
                                    className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                      cr.status === 'Client Approved'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : cr.status === 'Rejected'
                                        ? 'bg-rose-100 text-rose-800'
                                        : 'bg-blue-50 text-blue-800'
                                    }`}
                                  >
                                    {cr.status}
                                  </span>
                                </td>
                                <td className="p-3 text-[11px] text-slate-600">
                                  {cr.approver ? (
                                    <div>
                                      <div className="font-semibold text-slate-800">{cr.approver}</div>
                                      <div className="text-[10px] text-slate-400">{cr.decision_date || ''}</div>
                                    </div>
                                  ) : (
                                    <span className="text-slate-400">Awaiting Client Review</span>
                                  )}
                                </td>
                                <td className="p-3 text-center">
                                  {!decided ? (
                                    <div className="flex items-center justify-center gap-1.5">
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => {
                                          setModalError(null);
                                          setCrReviewForm({ client_approver_name: `${selectedClient} Stakeholder`, review_notes: '' });
                                          setCrReviewTarget({ cr, action: 'APPROVE' });
                                        }}
                                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-bold text-[11px]"
                                      >
                                        Approve
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => {
                                          setModalError(null);
                                          setCrReviewForm({ client_approver_name: `${selectedClient} Stakeholder`, review_notes: '' });
                                          setCrReviewTarget({ cr, action: 'REJECT' });
                                        }}
                                        className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded font-bold text-[11px]"
                                      >
                                        Reject
                                      </button>
                                    </div>
                                  ) : (
                                    <span className="text-[10px] text-slate-400 font-semibold">Finalized</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: Legal Contracts & Compliance */}
            {activeTab === 'contracts' && (
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex justify-between items-center mb-3">
                  <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                    <i className="fa-solid fa-file-contract text-purple-600" /> Executed Master Services Agreement (MSA) &amp; SOWs
                  </h3>
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Courts of Bengaluru, Karnataka Jurisdiction
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Contract Ref</th>
                        <th className="p-3">Agreement Type</th>
                        <th className="p-3">Effective - Expiry</th>
                        <th className="p-3 text-right">Contract Value (INR)</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Stamp Duty</th>
                        <th className="p-3">Key Terms &amp; IP Ownership</th>
                        <th className="p-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {contracts.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="p-6 text-center text-slate-400">
                            No executed contracts found for this client.
                          </td>
                        </tr>
                      ) : (
                        contracts.map((c: any) => (
                          <tr key={c.id}>
                            <td className="p-3 font-mono font-bold text-purple-700">{c.contract_reference}</td>
                            <td className="p-3 font-bold text-slate-900">{c.contract_type}</td>
                            <td className="p-3 font-mono text-[11px] text-slate-600">
                              {c.effective_date} &ndash; {c.expiry_date || 'Perpetual'}
                            </td>
                            <td className="p-3 text-right font-mono font-bold">{formatINR(c.value_inr || 0)}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">{c.status}</span>
                            </td>
                            <td className="p-3 text-slate-600">{c.stamp_duty_paid ? 'Paid & Executed' : 'Pending'}</td>
                            <td className="p-3 text-slate-600 max-w-xs truncate">{c.ip_ownership_clause}</td>
                            <td className="p-3 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  setDetailModal({
                                    title: c.contract_reference,
                                    subtitle: `${c.contract_type} • ${c.status}`,
                                    rows: [
                                      { label: 'Effective / Expiry', value: `${c.effective_date} to ${c.expiry_date || 'Perpetual'}` },
                                      { label: 'Contract Value', value: formatINR(c.value_inr || 0) },
                                      { label: 'Governing Law', value: c.governing_law || 'India / Bengaluru Jurisdiction' },
                                      { label: 'IP Ownership Clause', value: c.ip_ownership_clause || '—' },
                                      { label: 'Special Conditions', value: c.special_conditions || 'Standard MSA Terms' },
                                    ],
                                  })
                                }
                                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded font-bold text-[11px]"
                              >
                                View Terms
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Log 24x7 SLA Support Incident Modal */}
      {ticketModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleLogTicket} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="bg-gradient-to-r from-slate-900 to-emerald-950 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <i className="fa-solid fa-headset text-emerald-400" /> Log 24x7 SLA Support Incident
              </h3>
              <button type="button" onClick={() => setTicketModalOpen(false)} className="text-slate-400 hover:text-white">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3.5 text-xs">
              {modalError && <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">{modalError}</div>}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Client Entity</label>
                <input
                  readOnly
                  value={selectedClient}
                  className="w-full px-3 py-2 border border-slate-200 bg-slate-50 text-slate-700 rounded-lg font-medium"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Severity &amp; SLA Commitment *</label>
                  <select
                    value={ticketForm.severity}
                    onChange={(e) => setTicketForm({ ...ticketForm, severity: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="P1-Critical">P1-Critical (1.0h SLA Target)</option>
                    <option value="P2-High">P2-High (4.0h SLA Target)</option>
                    <option value="P3-Medium">P3-Medium (12.0h SLA Target)</option>
                    <option value="P4-Low">P4-Low (24.0h SLA Target)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category *</label>
                  <select
                    value={ticketForm.category}
                    onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Platform Feature">Platform Feature</option>
                    <option value="Performance Latency">Performance Latency</option>
                    <option value="Technical Support">Technical Support</option>
                    <option value="Security & Access">Security &amp; Access</option>
                    <option value="Billing & Tax Invoice">Billing &amp; Tax Invoice</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Incident Subject / Summary *</label>
                <input
                  required
                  placeholder="e.g. Order webhook response latency exceeding 800ms during checkout burst"
                  value={ticketForm.subject}
                  onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Detailed Technical Description &amp; Steps to Reproduce *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Specify endpoint, timestamps, payload sample, and observed error code."
                  value={ticketForm.description}
                  onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Client Contact Email for Real-Time Escalations *</label>
                <input
                  type="email"
                  required
                  placeholder="engineering@client.com"
                  value={ticketForm.contact_email}
                  onChange={(e) => setTicketForm({ ...ticketForm, contact_email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium flex items-center gap-2">
                <i className="fa-solid fa-shield-halved text-emerald-600" />
                <span>
                  Dispatched directly to On-Call SRE &amp; Director Varadi Vijay. {kpis.contracted_uptime_pct ?? 99.98}% SLA target active.
                </span>
              </div>
            </div>
            <div className="px-6 py-4 bg-white border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onClick={() => setTicketModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm disabled:opacity-60">
                Dispatch Ticket
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Milestone UAT Sign-off Modal */}
      {signoffTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleConfirmSignoff} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-sm text-slate-900">UAT Milestone Sign-off</h3>
              <button type="button" onClick={() => setSignoffTarget(null)} className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              {modalError && <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">{modalError}</div>}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="font-bold text-slate-900">{signoffTarget.name}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Billing Linked: <strong>{formatINR(signoffTarget.billing_amount || 0)}</strong> ({signoffTarget.payment_linked_percent}%)
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Authorized Signatory Name *</label>
                <input
                  required
                  placeholder="e.g. Rajesh Menon (VP Engineering)"
                  value={signoffForm.client_signatory_name}
                  onChange={(e) => setSignoffForm({ ...signoffForm, client_signatory_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">UAT Acceptance Notes</label>
                <textarea
                  rows={2}
                  placeholder="Optional UAT sign-off remarks or test evidence reference..."
                  value={signoffForm.acceptance_notes}
                  onChange={(e) => setSignoffForm({ ...signoffForm, acceptance_notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onClick={() => setSignoffTarget(null)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold disabled:opacity-60">
                Confirm UAT Sign-off
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CR Review Modal */}
      {crReviewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleConfirmCRReview} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-sm text-slate-900">
                {crReviewTarget.action === 'APPROVE' ? 'Approve' : 'Reject'} Change Request {crReviewTarget.cr.cr_number}
              </h3>
              <button type="button" onClick={() => setCrReviewTarget(null)} className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              {modalError && <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">{modalError}</div>}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="font-bold text-slate-900">{crReviewTarget.cr.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Cost Impact: <strong>{formatINR(crReviewTarget.cr.cost_impact_inr || 0)}</strong>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Client Approver Name *</label>
                <input
                  required
                  placeholder="e.g. Priya Kapoor (Director of Product)"
                  value={crReviewForm.client_approver_name}
                  onChange={(e) => setCrReviewForm({ ...crReviewForm, client_approver_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Review Notes</label>
                <textarea
                  rows={2}
                  placeholder="Commercial or schedule review notes..."
                  value={crReviewForm.review_notes}
                  onChange={(e) => setCrReviewForm({ ...crReviewForm, review_notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onClick={() => setCrReviewTarget(null)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className={`px-4 py-2 text-white rounded-lg text-xs font-bold disabled:opacity-60 ${
                  crReviewTarget.action === 'APPROVE' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {crReviewTarget.action === 'APPROVE' ? 'Approve CR' : 'Reject CR'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Record Invoice Payment Modal */}
      {paymentTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleConfirmPayment} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-sm text-slate-900">Record Remittance — {paymentTarget.number}</h3>
              <button type="button" onClick={() => setPaymentTarget(null)} className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              {modalError && <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">{modalError}</div>}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">UTR / Payment Reference *</label>
                <input
                  required
                  placeholder="e.g. UTR-984312"
                  value={paymentForm.payment_reference}
                  onChange={(e) => setPaymentForm({ ...paymentForm, payment_reference: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Amount (INR) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    required
                    value={paymentForm.amount_inr}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount_inr: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Payment Mode</label>
                  <select
                    value={paymentForm.payment_mode}
                    onChange={(e) => setPaymentForm({ ...paymentForm, payment_mode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="NEFT / RTGS">NEFT / RTGS</option>
                    <option value="IMPS / UPI">IMPS / UPI</option>
                    <option value="SWIFT Wire">SWIFT Wire</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Notes</label>
                <input
                  placeholder="e.g. Q3 Milestone Settlement via ICICI Corporate"
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onClick={() => setPaymentTarget(null)} className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold disabled:opacity-60">
                Record Payment
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Generic Detail Inspection Modal */}
      {detailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-sm text-slate-900">{detailModal.title}</h3>
                {detailModal.subtitle && <div className="text-[11px] text-slate-500 mt-0.5">{detailModal.subtitle}</div>}
              </div>
              <button type="button" onClick={() => setDetailModal(null)} className="text-slate-400 hover:text-slate-700">
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
            <div className="p-6 space-y-2.5 text-xs">
              {detailModal.rows.map((r) => (
                <div key={r.label} className="flex justify-between gap-4 py-1.5 border-b border-slate-100 last:border-b-0">
                  <span className="font-bold text-slate-500 shrink-0">{r.label}</span>
                  <span className="text-slate-800 text-right">{r.value}</span>
                </div>
              ))}
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button type="button" onClick={() => setDetailModal(null)} className="px-4 py-1.5 bg-slate-200 text-slate-700 rounded-lg text-xs font-bold">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ClientPortalView;
