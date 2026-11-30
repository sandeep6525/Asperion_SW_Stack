import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { formatINR, formatDate } from '../utils/formatters';

type ClientTab = 'deliverables' | 'invoices' | 'change-requests' | 'tickets' | 'slas';

export const ClientPortalView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ClientTab>('deliverables');
  const [selectedClient, setSelectedClient] = useState('Zenith Global Corp');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [ticketForm, setTicketForm] = useState({
    subject: '',
    category: 'Technical Support',
    priority: 'P2 - High',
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
      const res = await axios.get('/api/v1/portals/client/dashboard-data', {
        params: { customer_name: selectedClient },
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
    setBusy(true);
    try {
      await axios.post('/api/v1/portals/client/tickets', {
        customer_name: selectedClient,
        ...ticketForm,
      });
      setTicketModalOpen(false);
      setTicketForm({ subject: '', category: 'Technical Support', priority: 'P2 - High', description: '' });
      showFeedback('success', 'Client Support Ticket logged with 24x7 SLA timer.');
      setActiveTab('tickets');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to log ticket.');
    } finally {
      setBusy(false);
    }
  };

  const handleMilestoneSignoff = async (milestoneId: number) => {
    setBusy(true);
    try {
      await axios.post(`/api/v1/portals/client/milestones/${milestoneId}/signoff`, {
        signed_by: `${selectedClient} VP Tech`,
      });
      showFeedback('success', `Milestone #${milestoneId} signed off in UAT!`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to sign off milestone.');
    } finally {
      setBusy(false);
    }
  };

  const handleReviewCR = async (crId: number, decision: 'Approved' | 'Rejected') => {
    setBusy(true);
    try {
      await axios.post(`/api/v1/portals/client/change-requests/${crId}/review`, {
        decision,
        reviewed_by: `${selectedClient} Stakeholder`,
      });
      showFeedback('success', `Change Request #${crId} ${decision}.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to review Change Request.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayment = async (invoiceId: number) => {
    setBusy(true);
    try {
      await axios.post(`/api/v1/portals/client/invoices/${invoiceId}/record-payment`, {
        payment_reference: `UTR-${Date.now().toString().slice(-6)}`,
      });
      showFeedback('success', `Payment recorded for Invoice #${invoiceId}.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to record payment.');
    } finally {
      setBusy(false);
    }
  };

  const kpis = data?.kpis || data?.summary || {};
  const milestones = data?.milestones || data?.deliverables || [];
  const invoices = data?.invoices || [];
  const changeRequests = data?.change_requests || [];
  const tickets = data?.tickets || [];
  const slas = data?.slas || data?.sla_metrics || [];

  return (
    <div className="w-full">
      <section id="view-portal-client" className="module-view space-y-6">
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

        {/* Header & Client Switcher */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 p-6 rounded-2xl text-white shadow-xl border border-emerald-900/40">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 uppercase tracking-wider">
                <i className="fa-solid fa-handshake-angle mr-1" /> Authorized Client SLA Portal
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/40">
                Active MSA &amp; Retainer
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                99.98% SLA Availability (0 Breaches)
              </span>
            </div>
            <div className="flex items-center gap-3.5">
              <img src="/static/img/logo.png" alt="Asperion" className="w-12 h-12 rounded-full border border-emerald-400/40 shadow-lg object-contain bg-slate-950 p-0.5 shrink-0" />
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
                onChange={(e) => setSelectedClient(e.target.value)}
                className="bg-transparent text-white text-xs font-semibold focus:outline-none cursor-pointer"
              >
                <option value="Zenith Global Corp" className="bg-slate-900 text-white">Zenith Global Corp (Enterprise Retainer)</option>
                <option value="Nexus Fintech Solutions India Pvt Ltd" className="bg-slate-900 text-white">Nexus Fintech Solutions India Pvt Ltd</option>
                <option value="Helios Cloud Technologies Pvt Ltd" className="bg-slate-900 text-white">Helios Cloud Technologies Pvt Ltd</option>
              </select>
            </div>
            <button onClick={() => setTicketModalOpen(true)} className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition shadow flex items-center gap-1.5">
              <i className="fa-solid fa-plus-circle" /> Log Support Ticket
            </button>
            <a
              href={`/api/v1/portals/client/statement-of-account?customer_name=${encodeURIComponent(selectedClient)}`}
              target="_blank"
              rel="noreferrer"
              className="px-3.5 py-2 bg-slate-700/80 hover:bg-slate-700 text-white font-bold text-xs rounded-xl transition shadow flex items-center gap-1.5 border border-slate-600"
            >
              <i className="fa-solid fa-file-invoice" /> Statement of Account (SOA)
            </a>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadData} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">Retry</button>
          </div>
        )}

        {/* KPI Ribbon */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Contracted SLA</div>
            <div className="text-xl font-black text-emerald-600 mt-1">{kpis.sla_uptime_pct ?? 99.98}%</div>
            <div className="text-[10px] text-slate-500 mt-0.5">P1 &lt; 1.0h</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active SOW Budget</div>
            <div className="text-xl font-black text-blue-600 mt-1">{formatINR(kpis.sow_budget_inr ?? 3600000)}</div>
            <div className="text-[10px] text-blue-600 mt-0.5">Master Services (MSA)</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Invoiced &amp; Billed</div>
            <div className="text-xl font-black text-slate-800 mt-1">{formatINR(kpis.total_billed_inr ?? 0)}</div>
            <div className="text-[10px] text-emerald-600 font-semibold mt-0.5">{formatINR(kpis.total_paid_inr ?? 0)} Remitted</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Balance Due</div>
            <div className="text-xl font-black text-amber-600 mt-1">{formatINR(kpis.balance_due_inr ?? 0)}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Net 30 Days Terms</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Milestone Progress</div>
            <div className="text-xl font-black text-purple-600 mt-1">{kpis.milestone_progress_pct ?? 50}%</div>
            <div className="text-[10px] text-purple-600 mt-0.5 truncate">{kpis.active_sprint || 'Sprint Active'}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Open Support Tickets</div>
            <div className="text-xl font-black text-rose-600 mt-1">{tickets.filter((t: any) => t.status !== 'Resolved').length}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">24x7 SLA Desk</div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex border-b border-slate-200 gap-2 overflow-x-auto text-xs">
          {[
            { id: 'deliverables' as ClientTab, label: 'SOW Milestones & UAT Sign-off', icon: 'fa-clipboard-check' },
            { id: 'invoices' as ClientTab, label: 'B2B GST Invoices & Payments', icon: 'fa-file-invoice-dollar' },
            { id: 'change-requests' as ClientTab, label: 'Change Orders (CR)', icon: 'fa-code-branch' },
            { id: 'tickets' as ClientTab, label: 'Support Tickets', icon: 'fa-headset' },
            { id: 'slas' as ClientTab, label: 'SLA Compliance Telemetry', icon: 'fa-gauge-high' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2.5 border-b-2 whitespace-nowrap flex items-center gap-2 transition ${activeTab === t.id ? 'border-emerald-600 text-emerald-700 font-bold' : 'border-transparent text-slate-500 hover:text-slate-800 font-medium'
                }`}
            >
              <i className={`fa-solid ${t.icon}`} /> {t.label}
            </button>
          ))}
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400">
              <i className="fa-solid fa-spinner fa-spin mr-2" /> Loading client portal data...
            </div>
          ) : (
            <>
              {activeTab === 'deliverables' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Milestone</th>
                        <th className="p-3">Due Date</th>
                        <th className="p-3">Amount</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">UAT Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {milestones.map((m: any) => (
                        <tr key={m.id} className="border-b border-slate-100">
                          <td className="p-3 font-bold text-slate-900">{m.title || m.milestone_name}</td>
                          <td className="p-3 text-slate-500">{formatDate(m.due_date)}</td>
                          <td className="p-3 font-mono font-bold">{formatINR(m.amount_inr || m.billing_amount)}</td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">{m.status}</span></td>
                          <td className="p-3 text-right">
                            {m.status !== 'Signed Off' && m.status !== 'SIGNED_OFF' && (
                              <button onClick={() => handleMilestoneSignoff(m.id)} disabled={busy} className="px-3 py-1 bg-emerald-600 text-white rounded font-bold">
                                Sign Off UAT
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'invoices' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Invoice #</th>
                        <th className="p-3">Date</th>
                        <th className="p-3">Total (incl. GST)</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv: any) => (
                        <tr key={inv.id} className="border-b border-slate-100">
                          <td className="p-3 font-mono font-bold text-blue-700">{inv.invoice_number}</td>
                          <td className="p-3 text-slate-500">{formatDate(inv.invoice_date)}</td>
                          <td className="p-3 font-mono font-bold">{formatINR(inv.total_invoice_value)}</td>
                          <td className="p-3"><span className={`px-2 py-0.5 rounded font-bold ${inv.status === 'Paid' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>{inv.status}</span></td>
                          <td className="p-3 text-right space-x-1.5">
                            <a href={`/api/v1/portals/client/invoices/${inv.id}/html`} target="_blank" rel="noreferrer" className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded font-bold">
                              View HTML
                            </a>
                            {inv.status !== 'Paid' && (
                              <button onClick={() => handleRecordPayment(inv.id)} disabled={busy} className="px-2.5 py-1 bg-emerald-600 text-white rounded font-bold">
                                Record Payment
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'change-requests' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">CR #</th>
                        <th className="p-3">Scope Change</th>
                        <th className="p-3">Impact (INR)</th>
                        <th className="p-3">Status</th>
                        <th className="p-3 text-right">Decision</th>
                      </tr>
                    </thead>
                    <tbody>
                      {changeRequests.map((cr: any) => (
                        <tr key={cr.id} className="border-b border-slate-100">
                          <td className="p-3 font-mono font-bold text-purple-700">{cr.cr_code || `CR-${cr.id}`}</td>
                          <td className="p-3 font-bold text-slate-900">{cr.title}</td>
                          <td className="p-3 font-mono font-bold">{formatINR(cr.estimated_cost_inr || 0)}</td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 font-bold">{cr.status}</span></td>
                          <td className="p-3 text-right space-x-1.5">
                            <button onClick={() => handleReviewCR(cr.id, 'Approved')} disabled={busy} className="px-2.5 py-1 bg-emerald-600 text-white rounded font-bold">Approve</button>
                            <button onClick={() => handleReviewCR(cr.id, 'Rejected')} disabled={busy} className="px-2.5 py-1 bg-rose-600 text-white rounded font-bold">Reject</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'tickets' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Ticket #</th>
                        <th className="p-3">Subject</th>
                        <th className="p-3">Priority</th>
                        <th className="p-3">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tickets.map((t: any) => (
                        <tr key={t.id} className="border-b border-slate-100">
                          <td className="p-3 font-mono font-bold text-emerald-700">{t.ticket_number || `TKT-${t.id}`}</td>
                          <td className="p-3 font-bold text-slate-900">{t.subject}</td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">{t.priority}</span></td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">{t.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'slas' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {slas.length === 0 ? (
                    <div className="col-span-full text-slate-500">99.98% Contracted Availability &bull; 0 SLA Breaches in FY 2026-27.</div>
                  ) : (
                    slas.map((s: any, idx: number) => (
                      <div key={idx} className="p-4 bg-slate-50 rounded-xl border">
                        <div className="font-bold text-slate-900">{s.metric || s.service_name}</div>
                        <div className="text-xl font-black text-emerald-600 mt-1">{s.actual || s.actual_pct}%</div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {ticketModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleLogTicket} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Log Client Support Ticket</h3>
              <button type="button" onClick={() => setTicketModalOpen(false)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Subject *</label>
                <input required value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div>
                <label className="block font-bold mb-1">Priority</label>
                <select value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  <option value="P1 - Critical">P1 - Critical</option>
                  <option value="P2 - High">P2 - High</option>
                  <option value="P3 - Medium">P3 - Medium</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Description *</label>
                <textarea required rows={3} value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setTicketModalOpen(false)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-bold">Submit Ticket</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default ClientPortalView;
