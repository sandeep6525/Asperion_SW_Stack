import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { formatINR, formatDate } from '../utils/formatters.ts';

interface Opportunity {
  id: number;
  opportunity_code: string;
  client_name: string;
  deal_title: string;
  deal_value_inr: number;
  stage: string;
  probability_pct: number;
  weighted_value_inr: number;
  deal_desk_status: string;
  expected_close_date: string;
  owner: string;
}

interface Account {
  id: number;
  client_name: string;
  tier: string;
  industry: string;
  annual_recurring_revenue_inr: number;
  health_score: number;
  health_status: string;
  nps_score: number;
  primary_csm: string;
  executive_sponsor: string;
  renewal_date: string;
  churn_risk_level: string;
}

interface Ticket {
  id: number;
  ticket_number: string;
  client_name: string;
  subject: string;
  severity: string;
  sla_response_hours: number;
  status: string;
}

interface Risk {
  id: number;
  risk_code: string;
  risk_category: string;
  risk_title: string;
  risk_description: string;
  inherent_rpn: number;
  existing_controls: string;
  residual_rpn: number;
  treatment_strategy: string;
  risk_owner: string;
  status: string;
}

interface Prospect {
  id?: number;
  company_name: string;
  contact_person: string;
  contact_email: string;
  pipeline_stage: string;
  deal_value: number;
  owner: string;
}

interface Contract {
  id?: number;
  contract_reference: string;
  client_name: string;
  contract_type: string;
  value_inr: number;
  status: string;
  effective_date: string;
}

type CRMTab = 'opportunities' | 'accounts' | 'tickets' | 'risks' | 'prospects' | 'contracts';

export const CRMView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<CRMTab>('opportunities');
  const [crmTabModal, setCrmTabModal] = useState<'account' | 'risk' | 'prospect' | 'contract' | null>(null);
  const [tabForm, setTabForm] = useState<Record<string, string>>({});
  const [tabSaving, setTabSaving] = useState(false);
  const [summary, setSummary] = useState({
    total_pipeline_value_inr: 0,
    weighted_pipeline_value_inr: 0,
    managed_arr_inr: 0,
    win_rate_pct: 0,
    average_health_score: 0,
    open_tickets: 0,
  });

  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [risks, setRisks] = useState<Risk[]>([]);
  const [prospects, setProspects] = useState<Prospect[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);

  const [isOppModalOpen, setIsOppModalOpen] = useState(false);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);
  const [savingOpp, setSavingOpp] = useState(false);
  const [savingTicket, setSavingTicket] = useState(false);
  const [resolvingTicketId, setResolvingTicketId] = useState<number | null>(null);
  const [resolveTarget, setResolveTarget] = useState<Ticket | null>(null);
  const [resolutionSummary, setResolutionSummary] = useState('');
  const [resolveCsat, setResolveCsat] = useState('5');
  const [resolveError, setResolveError] = useState<string | null>(null);
  const [crmFeedback, setCrmFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [oppError, setOppError] = useState<string | null>(null);
  const [ticketError, setTicketError] = useState<string | null>(null);

  // New Opp Form State
  const [newOpp, setNewOpp] = useState({
    opportunity_code: '',
    client_name: '',
    deal_title: '',
    deal_value_inr: 1500000,
    stage: 'Solution Architecture',
    probability_pct: 50,
    expected_close_date: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    discount_offered_pct: 0,
    owner: 'Director / Sales Lead',
  });

  // New Ticket Form State
  const [newTicket, setNewTicket] = useState({
    ticket_number: '',
    client_name: '',
    contact_email: '',
    subject: '',
    severity: 'P3-Medium',
    description: '',
  });

  const fetchCRMData = async () => {
    try {
      const [sumRes, oppRes, accRes, tktRes, rskRes, prsRes, ctrRes] = await Promise.all([
        axios.get('/api/v1/crm-enterprise/pipeline-summary').catch(() => null),
        axios.get('/api/v1/crm-enterprise/opportunities').catch(() => null),
        axios.get('/api/v1/crm-enterprise/accounts').catch(() => null),
        axios.get('/api/v1/crm-enterprise/tickets').catch(() => null),
        axios.get('/api/v1/crm-enterprise/enterprise-risks').catch(() => null),
        axios.get('/api/v1/crm-legal/prospects').catch(() => null),
        axios.get('/api/v1/crm-legal/contracts').catch(() => null),
      ]);

      if (sumRes?.data?.pipeline) {
        const p = sumRes.data.pipeline;
        const cs = sumRes.data.customer_success;
        const sd = sumRes.data.service_desk;
        setSummary({
          total_pipeline_value_inr: p.total_pipeline_value_inr ?? 0,
          weighted_pipeline_value_inr: p.weighted_pipeline_value_inr ?? 0,
          managed_arr_inr: cs?.managed_arr_inr ?? 0,
          win_rate_pct: p.win_rate_pct ?? 0,
          average_health_score: cs?.average_health_score ?? 0,
          open_tickets: sd?.open_tickets ?? 0,
        });
      }

      if (oppRes?.data && Array.isArray(oppRes.data)) {
        setOpportunities(oppRes.data);
      }
      if (accRes?.data && Array.isArray(accRes.data)) {
        setAccounts(accRes.data);
      }
      if (tktRes?.data && Array.isArray(tktRes.data)) {
        setTickets(tktRes.data);
      }
      if (rskRes?.data && Array.isArray(rskRes.data)) {
        setRisks(rskRes.data);
      }
      if (prsRes?.data && Array.isArray(prsRes.data)) {
        setProspects(prsRes.data);
      }
      if (ctrRes?.data && Array.isArray(ctrRes.data)) {
        setContracts(ctrRes.data);
      }
    } catch (err: any) {
      setCrmFeedback({
        type: 'error',
        message: err?.response?.data?.detail || 'Failed to load CRM & Service Desk data.',
      });
    }
  };

  useEffect(() => {
    fetchCRMData();
  }, []);

  const handleAdvanceStage = async (id: number, newStage: string) => {
    try {
      await axios.patch(`/api/v1/crm-enterprise/opportunities/${id}/stage`, { stage: newStage });
      setOpportunities((prev) =>
        prev.map((o) => (o.id === id ? { ...o, stage: newStage } : o))
      );
      setCrmFeedback({ type: 'success', message: `Opportunity moved to ${newStage}.` });
      await fetchCRMData();
    } catch (err: any) {
      setCrmFeedback({
        type: 'error',
        message: err?.response?.data?.detail || 'Failed to update opportunity stage.',
      });
    }
  };

  const handleConfirmResolveTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolveTarget || resolvingTicketId !== null) return;
    const summaryText = resolutionSummary.trim();
    if (!summaryText) {
      setResolveError('Resolution summary is required before closing an SLA ticket.');
      return;
    }
    setResolveError(null);
    setResolvingTicketId(resolveTarget.id);
    try {
      const res = await axios.patch(`/api/v1/crm-enterprise/tickets/${resolveTarget.id}/status`, {
        status: 'Resolved',
        resolution_summary: summaryText,
        csat_rating: Number(resolveCsat) || 5,
      });
      if (res?.data) {
        setTickets((prev) => prev.map((t) => (t.id === resolveTarget.id ? res.data : t)));
      }
      setCrmFeedback({
        type: 'success',
        message: `Ticket ${resolveTarget.ticket_number} resolved and synced with Client Portal.`,
      });
      setResolveTarget(null);
      setResolutionSummary('');
      await fetchCRMData();
    } catch (err: any) {
      setResolveError(err?.response?.data?.detail || err?.message || 'Failed to resolve support ticket.');
    } finally {
      setResolvingTicketId(null);
    }
  };

  const handleCreateOpp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingOpp) return;
    const code = newOpp.opportunity_code.trim().toUpperCase();
    if (!code || !newOpp.client_name.trim() || !newOpp.deal_title.trim() || newOpp.deal_value_inr <= 0) {
      setOppError('Deal Code, Client Name, Deal Title, and a positive Deal Value are required.');
      return;
    }
    setOppError(null);
    setSavingOpp(true);
    try {
      const res = await axios.post('/api/v1/crm-enterprise/opportunities', {
        ...newOpp,
        opportunity_code: code,
        client_name: newOpp.client_name.trim(),
        deal_title: newOpp.deal_title.trim(),
      });
      if (res?.data) {
        setOpportunities((prev) => [res.data, ...prev]);
      }
      setIsOppModalOpen(false);
      fetchCRMData();
    } catch (err: any) {
      setOppError(err?.response?.data?.detail || 'Failed to register opportunity.');
    } finally {
      setSavingOpp(false);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingTicket) return;
    const tktNum = newTicket.ticket_number.trim().toUpperCase();
    if (!tktNum || !newTicket.client_name.trim() || !newTicket.contact_email.trim() || !newTicket.subject.trim() || !newTicket.description.trim()) {
      setTicketError('Ticket Number, Client Name, Contact Email, Subject, and Detailed Description are required.');
      return;
    }
    setTicketError(null);
    setSavingTicket(true);
    try {
      const res = await axios.post('/api/v1/crm-enterprise/tickets', {
        ...newTicket,
        ticket_number: tktNum,
        client_name: newTicket.client_name.trim(),
        contact_email: newTicket.contact_email.trim(),
        subject: newTicket.subject.trim(),
        description: newTicket.description.trim(),
      });
      if (res?.data) {
        setTickets((prev) => [res.data, ...prev]);
      }
      setIsTicketModalOpen(false);
      fetchCRMData();
    } catch (err: any) {
      setTicketError(err?.response?.data?.detail || 'Failed to submit support ticket.');
    } finally {
      setSavingTicket(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <section id="view-crm" className="module-view space-y-6">
        {crmFeedback && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${
              crmFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            <span>{crmFeedback.message}</span>
            <button type="button" onClick={() => setCrmFeedback(null)} className="text-slate-400 hover:text-slate-700">
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        )}
        {/* Balanced Two-Column Enterprise CRM Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-800 text-white shadow-md">
          {/* Main Content Area (~67% width on desktop) */}
          <div className="lg:col-span-8 flex flex-col justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-slate-950 border border-cyan-500/30 p-1.5 flex items-center justify-center shrink-0 shadow-sm">
                <img src="/static/img/logo.png" alt="Asperion Brand" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-2xl font-bold text-white tracking-tight">
                  Enterprise CRM, Contracting &amp; Service Desk
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                  Pipeline opportunities, Deal Desk approvals, customer health scores, SLA service desk, and Enterprise Risk Management (ERM).
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-blue-300 border border-blue-500/30">
                DEAL DESK &amp; CONTRACTS
              </span>
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-cyan-300 border border-cyan-500/30">
                CUSTOMER HEALTH SCORING
              </span>
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-emerald-300 border border-emerald-500/30">
                SLA SERVICE DESK
              </span>
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-950 text-purple-300 border border-purple-500/30">
                ISO 31000 ERM
              </span>
            </div>
          </div>

          {/* Right-Side Actions Panel (~33% width on desktop) */}
          <div className="lg:col-span-4 bg-slate-950/80 rounded-xl border border-slate-800 p-4 flex flex-col justify-between gap-3">
            <div className="text-xs text-slate-300 font-semibold border-b border-slate-800/80 pb-2 flex items-center justify-between">
              <span>CRM &amp; Contracting Actions</span>
              <span className="text-[10px] font-mono text-cyan-400">REVENUE OPS</span>
            </div>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => setIsOppModalOpen(true)}
                className="w-full px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg transition flex items-center justify-center gap-2 shadow-sm"
              >
                <i className="fa-solid fa-plus"></i> New Deal / Opportunity
              </button>
              <button
                onClick={() => setIsTicketModalOpen(true)}
                className="w-full px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/30 text-xs font-semibold rounded-lg transition flex items-center justify-center gap-2 shadow-sm"
              >
                <i className="fa-solid fa-ticket"></i> New Support Ticket
              </button>
            </div>
          </div>
        </div>

        {/* CRM Top Stat Cards */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-400 font-semibold uppercase">Total Pipeline</div>
            <div id="crm-stat-pipeline" className="text-lg font-bold text-slate-900 mt-1">
              {formatINR(summary.total_pipeline_value_inr)}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Active enterprise deals</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-400 font-semibold uppercase">Weighted Pipeline</div>
            <div id="crm-stat-weighted" className="text-lg font-bold text-emerald-700 mt-1">
              {formatINR(summary.weighted_pipeline_value_inr)}
            </div>
            <div className="text-[10px] text-emerald-600 mt-0.5 font-medium">Probability weighted</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-400 font-semibold uppercase">Managed ARR</div>
            <div id="crm-stat-arr" className="text-lg font-bold text-blue-700 mt-1">
              {formatINR(summary.managed_arr_inr)}
            </div>
            <div className="text-[10px] text-blue-600 mt-0.5 font-medium">Contracted recurring</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-400 font-semibold uppercase">Win Rate</div>
            <div id="crm-stat-winrate" className="text-lg font-bold text-emerald-600 mt-1">
              {summary.win_rate_pct}%
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">Qualified closed-won</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-400 font-semibold uppercase">Client Health</div>
            <div id="crm-stat-health" className="text-lg font-bold text-cyan-600 mt-1">
              {summary.average_health_score}%
            </div>
            <div className="text-[10px] text-cyan-600 mt-0.5 font-medium">Composite CS metric</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-xs text-slate-400 font-semibold uppercase">Open Tickets</div>
            <div id="crm-stat-tickets" className="text-lg font-bold text-amber-600 mt-1">
              {summary.open_tickets}
            </div>
            <div className="text-[10px] text-amber-600 mt-0.5 font-medium">Active SLA tickets</div>
          </div>
        </div>

        {/* CRM & Contracting Menu Bar */}
        <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'opportunities' as CRMTab, label: `1. Opportunities (${opportunities.length})`, icon: 'fa-briefcase' },
              { id: 'accounts' as CRMTab, label: `2. Client Accounts (${accounts.length})`, icon: 'fa-users-viewfinder' },
              { id: 'tickets' as CRMTab, label: `3. SLA Tickets (${tickets.length})`, icon: 'fa-headset' },
              { id: 'risks' as CRMTab, label: `4. Enterprise Risks (${risks.length})`, icon: 'fa-triangle-exclamation' },
              { id: 'prospects' as CRMTab, label: `5. Prospects (${prospects.length})`, icon: 'fa-address-book' },
              { id: 'contracts' as CRMTab, label: `6. Client Contracts (${contracts.length})`, icon: 'fa-file-contract' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition flex items-center gap-2 ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <i className={`fa-solid ${tab.icon}`} /> {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 1. Enterprise Opportunities & Deal Desk */}
        {activeTab === 'opportunities' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <i className="fa-solid fa-briefcase text-purple-600"></i> Enterprise Opportunities &amp; Deal Desk
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Qualified pipeline deals subject to Board/Director approval and legal contract sign-off.
              </p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-center">
              <span className="text-xs font-semibold px-2.5 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded-lg">
                Active Deals ({opportunities.length})
              </span>
              <button
                type="button"
                onClick={() => setIsOppModalOpen(true)}
                className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-xs font-semibold transition"
              >
                <i className="fa-solid fa-plus mr-1"></i> New Opportunity
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b">
                <tr>
                  <th className="p-3">Deal Code</th>
                  <th className="p-3">Client &amp; Deal Title</th>
                  <th className="p-3 text-right">Deal Value</th>
                  <th className="p-3">Stage</th>
                  <th className="p-3 text-right">Prob %</th>
                  <th className="p-3 text-right">Weighted Value</th>
                  <th className="p-3">Deal Desk</th>
                  <th className="p-3">Close Date</th>
                  <th className="p-3">Owner</th>
                </tr>
              </thead>
              <tbody id="table-crm-opportunities">
                {opportunities.map((o) => {
                  let deskBadge = 'bg-slate-100 text-slate-700';
                  if (o.deal_desk_status.includes('Approved')) {
                    deskBadge = 'bg-emerald-100 text-emerald-800 font-semibold';
                  } else if (o.deal_desk_status.includes('Director Approval')) {
                    deskBadge = 'bg-amber-100 text-amber-800 font-bold';
                  }

                  const stageOptions = [
                    'Lead Qualified',
                    'Discovery',
                    'Solution Architecture',
                    'Legal/Deal Desk',
                    'Closed Won',
                    'Closed Lost',
                  ];

                  return (
                    <tr key={o.id} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                      <td className="p-3 font-mono font-bold text-purple-800">{o.opportunity_code}</td>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{o.client_name}</div>
                        <div className="text-slate-500 text-[11px]">{o.deal_title}</div>
                      </td>
                      <td className="p-3 text-right font-bold text-slate-900">{formatINR(o.deal_value_inr)}</td>
                      <td className="p-3">
                        <select
                          value={o.stage}
                          onChange={(e) => handleAdvanceStage(o.id, e.target.value)}
                          className="text-xs font-semibold px-2 py-1 rounded border border-slate-300 bg-white shadow-sm focus:outline-none focus:ring-1 focus:ring-purple-500"
                        >
                          {stageOptions.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3 text-right font-bold text-slate-700">{o.probability_pct}%</td>
                      <td className="p-3 text-right font-mono font-bold text-emerald-700">
                        {formatINR(o.weighted_value_inr)}
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded text-[11px] ${deskBadge}`}>
                          {o.deal_desk_status}
                        </span>
                      </td>
                      <td className="p-3 text-slate-500">{formatDate(o.expected_close_date)}</td>
                      <td className="p-3 text-slate-600 font-medium">{o.owner}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {/* Customer Accounts & CS Health */}
        {activeTab === 'accounts' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm flex flex-col justify-between">
            <div>
              <div className="p-4 border-b flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                    <i className="fa-solid fa-users-viewfinder text-cyan-600"></i> Customer Accounts &amp; Health Scorecard
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Key accounts, annual recurring revenue (ARR), and health scores.</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded">
                    {accounts.length} Accounts
                  </span>
                  <button
                    type="button"
                    onClick={() => { setTabForm({}); setCrmTabModal('account'); }}
                    className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-xs font-semibold transition"
                  >
                    <i className="fa-solid fa-plus mr-1"></i> Add Client
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b">
                    <tr>
                      <th className="p-2.5">Company / Account Name</th>
                      <th className="p-2.5">Industry</th>
                      <th className="p-2.5 text-right">ARR (INR)</th>
                      <th className="p-2.5 text-center">Health Score</th>
                      <th className="p-2.5">CSM Lead</th>
                      <th className="p-2.5">Renewal Date</th>
                      <th className="p-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody id="table-crm-accounts">
                    {accounts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-6 text-center text-slate-400 text-xs">
                          No customer accounts recorded yet. Click "+ Add Client" to create one.
                        </td>
                      </tr>
                    ) : (
                    accounts.map((a) => {
                      let healthColor = 'text-emerald-700 bg-emerald-100';
                      if (a.health_score < 70) healthColor = 'text-rose-700 bg-rose-100';
                      else if (a.health_score < 90) healthColor = 'text-amber-700 bg-amber-100';

                      return (
                        <tr key={a.id} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                          <td className="p-2.5 font-bold text-slate-900">{a.client_name}</td>
                          <td className="p-2.5 text-slate-600">{a.tier || 'Enterprise'}</td>
                          <td className="p-2.5 text-right font-bold text-slate-900">
                            {formatINR(a.annual_recurring_revenue_inr)}
                          </td>
                          <td className="p-2.5 text-center">
                            <span className={`px-2 py-0.5 rounded font-bold text-[11px] ${healthColor}`}>
                              {a.health_score}%
                            </span>
                          </td>
                          <td className="p-2.5 text-slate-600">{a.primary_csm}</td>
                          <td className="p-2.5 text-slate-500">{formatDate(a.renewal_date)}</td>
                          <td className="p-2.5 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setTabForm({
                                  id: String(a.id),
                                  company_name: a.client_name,
                                  industry: a.tier,
                                  arr_inr: String(a.annual_recurring_revenue_inr),
                                  health_score: String(a.health_score),
                                  primary_csm: a.primary_csm,
                                  renewal_date: a.renewal_date ? String(a.renewal_date).slice(0, 10) : '',
                                });
                                setCrmTabModal('account');
                              }}
                              className="text-blue-600 hover:text-blue-800 font-semibold"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await axios.delete(`/api/v1/crm-enterprise/accounts/${a.id}`);
                                window.location.reload();
                              }}
                              className="text-rose-600 hover:text-rose-800 font-semibold"
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      );
                    }))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SLA Service Desk & Support Tickets */}
        {activeTab === 'tickets' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm flex flex-col justify-between">
            <div>
              <div className="p-4 border-b flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                    <i className="fa-solid fa-headset text-blue-600"></i> SLA Service Desk &amp; Active Tickets
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">24x7 Enterprise support tickets and SLA countdown commitments.</p>
                </div>
                <button
                  onClick={() => setIsTicketModalOpen(true)}
                  className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-xs font-semibold transition"
                >
                  <i className="fa-solid fa-plus mr-1"></i> New Ticket
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b">
                    <tr>
                      <th className="p-2.5">Ticket #</th>
                      <th className="p-2.5">Subject &amp; Client</th>
                      <th className="p-2.5">Severity / SLA</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody id="table-crm-tickets">
                    {tickets.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-slate-400">
                          No SLA support tickets recorded yet.
                        </td>
                      </tr>
                    ) : (
                      tickets.map((t) => {
                        let sevBadge = 'bg-slate-100 text-slate-700';
                        if (t.severity?.includes('Critical')) sevBadge = 'bg-rose-100 text-rose-800 font-bold';
                        else if (t.severity?.includes('High')) sevBadge = 'bg-amber-100 text-amber-800 font-semibold';

                        let statusBadge = 'bg-amber-50 text-amber-700';
                        if (t.status === 'Resolved' || t.status === 'Closed') statusBadge = 'bg-emerald-50 text-emerald-700 font-bold';
                        else if (t.status === 'In Progress') statusBadge = 'bg-blue-50 text-blue-700 font-medium';

                        const isClosed = t.status === 'Resolved' || t.status === 'Closed';
                        return (
                          <tr key={t.id} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                            <td className="p-2.5 font-mono font-bold text-blue-800 whitespace-nowrap">{t.ticket_number}</td>
                            <td className="p-2.5">
                              <div className="font-bold text-slate-900">{t.client_name}</div>
                              <div className="text-slate-600 text-[11px]">{t.subject}</div>
                            </td>
                            <td className="p-2.5 whitespace-nowrap">
                              <span className={`px-2 py-0.5 rounded text-[10px] ${sevBadge}`}>
                                {t.severity} ({t.sla_response_hours}h SLA)
                              </span>
                            </td>
                            <td className="p-2.5 whitespace-nowrap">
                              <span className={`px-2 py-0.5 rounded text-[10px] ${statusBadge}`}>
                                {t.status}
                              </span>
                            </td>
                            <td className="p-2.5 text-right whitespace-nowrap">
                              {!isClosed ? (
                                <button
                                  type="button"
                                  disabled={resolvingTicketId === t.id}
                                  onClick={() => {
                                    setResolveError(null);
                                    setResolutionSummary('Root cause mitigated, service telemetry verified normal.');
                                    setResolveCsat('5');
                                    setResolveTarget(t);
                                  }}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded text-[11px] font-semibold transition shadow-sm"
                                >
                                  <i className="fa-solid fa-check mr-1"></i>
                                  {resolvingTicketId === t.id ? 'Resolving...' : 'Resolve'}
                                </button>
                              ) : (
                                <span className="text-emerald-700 font-bold text-[11px]">
                                  <i className="fa-solid fa-circle-check mr-1"></i> Closed
                                </span>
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

        {/* 3. Enterprise Risk Management (ERM) ISO 31000 */}
        {activeTab === 'risks' && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="p-4 border-b flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <i className="fa-solid fa-triangle-exclamation text-rose-600"></i> Enterprise Risk Management (ERM) ISO 31000
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Proactive risk register, Risk Priority Numbers (RPN), mitigation strategies, and risk ownership.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded">
                ISO 31000 Register ({risks.length})
              </span>
              <button
                type="button"
                onClick={() => { setTabForm({}); setCrmTabModal('risk'); }}
                className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-xs font-semibold transition"
              >
                <i className="fa-solid fa-plus mr-1"></i> Add Risk
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b">
                <tr>
                  <th className="p-3">Risk Code</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Risk Title &amp; Description</th>
                  <th className="p-3 text-center">Inherent RPN</th>
                  <th className="p-3">Controls</th>
                  <th className="p-3 text-center">Residual RPN</th>
                  <th className="p-3">Strategy</th>
                  <th className="p-3">Owner</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody id="table-crm-risks">
                {risks.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                    <td className="p-3 font-mono font-bold text-rose-800">{r.risk_code}</td>
                    <td className="p-3 font-semibold text-slate-700">{r.risk_category}</td>
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{r.risk_title}</div>
                      <div className="text-slate-500 text-[11px]">{r.risk_description}</div>
                    </td>
                    <td className="p-3 text-center">
                      <span className="px-2 py-1 rounded bg-red-100 text-red-800 font-bold text-xs">
                        RPN {r.inherent_rpn}
                      </span>
                    </td>
                    <td className="p-3 text-slate-700 text-[11px]">{r.existing_controls || 'In progress'}</td>
                    <td className="p-3 text-center">
                      <span className="px-2 py-1 rounded bg-emerald-100 text-emerald-800 font-bold text-xs">
                        RPN {r.residual_rpn}
                      </span>
                    </td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-semibold">
                        {r.treatment_strategy}
                      </span>
                    </td>
                    <td className="p-3 text-slate-600">{r.risk_owner}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {/* Prospects Pipeline */}
        {activeTab === 'prospects' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-4 border-b flex items-center justify-between">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <i className="fa-solid fa-address-book text-indigo-600"></i> Qualified Prospects Pipeline
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{prospects.length} Prospects</span>
                <button
                  type="button"
                  onClick={() => { setTabForm({}); setCrmTabModal('prospect'); }}
                  className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-xs font-semibold transition"
                >
                  <i className="fa-solid fa-plus mr-1"></i> Add Prospect
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b">
                  <tr>
                    <th className="p-3">Company</th>
                    <th className="p-3">Contact</th>
                    <th className="p-3">Stage</th>
                    <th className="p-3 text-right">Value</th>
                    <th className="p-3">Owner</th>
                  </tr>
                </thead>
                <tbody id="table-prospects">
                  {prospects.map((p, idx) => (
                    <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-3 font-medium text-slate-900">{p.company_name}</td>
                      <td className="p-3 text-slate-600">
                        {p.contact_person} <br />
                        <span className="text-[10px] text-slate-400">{p.contact_email}</span>
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 text-[10px] rounded bg-purple-50 text-purple-700 font-medium">
                          {p.pipeline_stage}
                        </span>
                      </td>
                      <td className="p-3 text-right font-semibold text-slate-800">{formatINR(p.deal_value)}</td>
                      <td className="p-3 text-slate-500">{p.owner}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Client Contracts Register */}
        {activeTab === 'contracts' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-4 border-b flex items-center justify-between">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <i className="fa-solid fa-file-contract text-emerald-600"></i> Client Contracts Register
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">{contracts.length} Active Contracts</span>
                <button
                  type="button"
                  onClick={() => { setTabForm({}); setCrmTabModal('contract'); }}
                  className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded text-xs font-semibold transition"
                >
                  <i className="fa-solid fa-plus mr-1"></i> Add Contract
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b">
                  <tr>
                    <th className="p-3">Ref No</th>
                    <th className="p-3">Client</th>
                    <th className="p-3">Type</th>
                    <th className="p-3 text-right">Value</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Effective</th>
                  </tr>
                </thead>
                <tbody id="table-contracts">
                  {contracts.map((c, idx) => (
                    <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-3 font-mono text-[11px] text-blue-700 font-semibold">{c.contract_reference}</td>
                      <td className="p-3 font-medium text-slate-800">{c.client_name}</td>
                      <td className="p-3 text-slate-600">{c.contract_type}</td>
                      <td className="p-3 text-right font-semibold text-slate-800">{formatINR(c.value_inr)}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 text-[10px] rounded bg-emerald-50 text-emerald-700 font-medium">
                          {c.status}
                        </span>
                      </td>
                      <td className="p-3 text-slate-500">{formatDate(c.effective_date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* MODAL: Register Opportunity */}
      {isOppModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-briefcase text-purple-600"></i> Register New Enterprise Opportunity
              </h3>
              <button onClick={() => setIsOppModalOpen(false)} aria-label="Close opportunity modal" className="text-slate-400 hover:text-slate-600 p-1">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <form onSubmit={handleCreateOpp} className="space-y-3 text-xs">
              {oppError && (
                <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                  {oppError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Deal Code</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ADT-OPP-2026-005"
                    value={newOpp.opportunity_code}
                    onChange={(e) => setNewOpp({ ...newOpp, opportunity_code: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Client / Company Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Apex Financial Corp"
                    value={newOpp.client_name}
                    onChange={(e) => setNewOpp({ ...newOpp, client_name: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Deal Title &amp; Project Scope</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Cloud Banking Modernization & Migration"
                  value={newOpp.deal_title}
                  onChange={(e) => setNewOpp({ ...newOpp, deal_title: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Deal Value (INR)</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={newOpp.deal_value_inr}
                    onChange={(e) => setNewOpp({ ...newOpp, deal_value_inr: parseFloat(e.target.value) || 0 })}
                    className="w-full border border-slate-200 rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Initial Stage</label>
                  <select
                    value={newOpp.stage}
                    onChange={(e) => setNewOpp({ ...newOpp, stage: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2"
                  >
                    <option value="Lead Qualified">Lead Qualified</option>
                    <option value="Discovery">Discovery</option>
                    <option value="Solution Architecture">Solution Architecture</option>
                    <option value="Legal/Deal Desk">Legal/Deal Desk</option>
                    <option value="Closed Won">Closed Won</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Close Target Date</label>
                  <input
                    type="date"
                    required
                    value={newOpp.expected_close_date}
                    onChange={(e) => setNewOpp({ ...newOpp, expected_close_date: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Discount Offered %</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    value={newOpp.discount_offered_pct}
                    onChange={(e) => setNewOpp({ ...newOpp, discount_offered_pct: parseFloat(e.target.value) || 0 })}
                    className="w-full border border-slate-200 rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Owner</label>
                  <input
                    type="text"
                    value={newOpp.owner}
                    onChange={(e) => setNewOpp({ ...newOpp, owner: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2"
                  />
                </div>
              </div>
              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsOppModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-900 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOpp}
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg font-semibold shadow"
                >
                  {savingOpp ? 'Creating...' : 'Create Opportunity'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Open Ticket */}
      {isTicketModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-headset text-blue-600"></i> Open Enterprise Support Ticket
              </h3>
              <button onClick={() => setIsTicketModalOpen(false)} aria-label="Close ticket modal" className="text-slate-400 hover:text-slate-600 p-1">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <form onSubmit={handleCreateTicket} className="space-y-3 text-xs">
              {ticketError && (
                <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                  {ticketError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Ticket Number</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ADT-SRV-2026-003"
                    value={newTicket.ticket_number}
                    onChange={(e) => setNewTicket({ ...newTicket, ticket_number: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Client Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Nexus Fintech Solutions"
                    value={newTicket.client_name}
                    onChange={(e) => setNewTicket({ ...newTicket, client_name: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Contact Email</label>
                  <input
                    type="email"
                    required
                    placeholder="client.contact@nexusfintech.in"
                    value={newTicket.contact_email}
                    onChange={(e) => setNewTicket({ ...newTicket, contact_email: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Severity / SLA</label>
                  <select
                    value={newTicket.severity}
                    onChange={(e) => setNewTicket({ ...newTicket, severity: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg p-2"
                  >
                    <option value="P1-Critical">P1 - Critical (1 Hour SLA)</option>
                    <option value="P2-High">P2 - High (4 Hours SLA)</option>
                    <option value="P3-Medium">P3 - Medium (12 Hours SLA)</option>
                    <option value="P4-Low">P4 - Low (24 Hours SLA)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Subject</label>
                <input
                  type="text"
                  required
                  placeholder="Brief description of the query or incident..."
                  value={newTicket.subject}
                  onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Detailed Description</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Include error messages, steps to reproduce, or requested changes..."
                  value={newTicket.description}
                  onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg p-2"
                />
              </div>
              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsTicketModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-900 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTicket}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg font-semibold shadow"
                >
                  {savingTicket ? 'Submitting...' : 'Submit Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Resolve Support Ticket Modal */}
      {resolveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <i className="fa-solid fa-circle-check text-emerald-400"></i> Resolve SLA Ticket ({resolveTarget.ticket_number})
              </h3>
              <button type="button" onClick={() => setResolveTarget(null)} className="text-slate-400 hover:text-white">
                <i className="fa-solid fa-xmark"></i>
              </button>
            </div>
            <form onSubmit={handleConfirmResolveTicket} className="p-6 space-y-4 text-xs">
              {resolveError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                  {resolveError}
                </div>
              )}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <div className="font-bold text-slate-900">{resolveTarget.client_name}</div>
                <div className="text-slate-600 mt-0.5">{resolveTarget.subject}</div>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Resolution Summary *</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Describe the root cause fix and verification steps..."
                  value={resolutionSummary}
                  onChange={(e) => setResolutionSummary(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">CSAT Rating (1-5)</label>
                <select
                  value={resolveCsat}
                  onChange={(e) => setResolveCsat(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-2 bg-white"
                >
                  <option value="5">5 - Excellent</option>
                  <option value="4">4 - Good</option>
                  <option value="3">3 - Satisfactory</option>
                  <option value="2">2 - Needs Improvement</option>
                  <option value="1">1 - Poor</option>
                </select>
              </div>
              <div className="pt-3 border-t flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResolveTarget(null)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-900 rounded-lg font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resolvingTicketId === resolveTarget.id}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg font-semibold shadow"
                >
                  {resolvingTicketId === resolveTarget.id ? 'Resolving...' : 'Confirm Resolution'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {crmTabModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (tabSaving) return;
              setTabSaving(true);
              try {
                if (crmTabModal === 'account') {
                  const payload = {
                    client_name: (tabForm.company_name || '').trim(),
                    tier: tabForm.industry || 'Enterprise',
                    annual_recurring_revenue_inr: Math.max(0, Number(tabForm.arr_inr || 0)),
                    health_score: Math.min(100, Math.max(0, Number(tabForm.health_score ?? 90))),
                    primary_csm: tabForm.primary_csm || 'Varadi Vijay',
                    renewal_date: tabForm.renewal_date || new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
                  };
                  if (tabForm.id) {
                    await axios.patch(`/api/v1/crm-enterprise/accounts/${tabForm.id}`, payload);
                  } else {
                    await axios.post('/api/v1/crm-enterprise/accounts', payload);
                  }
                } else if (crmTabModal === 'risk') {
                  const prob = Math.min(5, Math.max(1, Number(tabForm.probability || 3)));
                  const imp = Math.min(5, Math.max(1, Number(tabForm.impact || 3)));
                  const resProb = Math.min(5, Math.max(1, Number(tabForm.residual_probability || prob)));
                  const resImp = Math.min(5, Math.max(1, Number(tabForm.residual_impact || imp)));
                  const payload = {
                    risk_code: tabForm.risk_code || `ERM-${Date.now().toString().slice(-6)}`,
                    risk_category: tabForm.category || 'Operational',
                    risk_title: (tabForm.title || '').trim(),
                    risk_description: tabForm.description || tabForm.title || '',
                    inherent_probability: prob,
                    inherent_severity: imp,
                    controls_in_place: tabForm.controls || 'Standard operating controls',
                    residual_probability: resProb,
                    residual_severity: resImp,
                    mitigation_strategy: tabForm.mitigation_plan || 'Mitigate',
                    risk_owner: tabForm.owner_name || 'Varadi Vijay',
                    status: tabForm.status || 'Open',
                  };
                  if (tabForm.id) {
                    await axios.patch(`/api/v1/crm-enterprise/enterprise-risks/${tabForm.id}`, payload);
                  } else {
                    await axios.post('/api/v1/crm-enterprise/enterprise-risks', payload);
                  }
                } else if (crmTabModal === 'prospect') {
                  await axios.post('/api/v1/crm-legal/prospects', {
                    company_name: (tabForm.company_name || '').trim(),
                    contact_name: (tabForm.contact_person || '').trim(),
                    email: tabForm.email || '',
                    phone: tabForm.phone || '',
                    industry: tabForm.industry || 'Technology',
                    estimated_value_inr: Math.max(0, Number(tabForm.estimated_deal_value || 0)),
                    expected_closing_date: tabForm.follow_up_date || null,
                    stage: tabForm.stage || 'Qualified',
                    owner: tabForm.assigned_salesperson || 'Varadi Vijay',
                    notes: tabForm.notes || '',
                  });
                } else if (crmTabModal === 'contract') {
                  if (tabForm.start_date && tabForm.end_date && tabForm.end_date < tabForm.start_date) {
                    alert('Expiry Date cannot be earlier than Effective Date.');
                    return;
                  }
                  await axios.post('/api/v1/crm-legal/contracts', {
                    client_name: (tabForm.client_name || '').trim(),
                    contract_number: (tabForm.contract_number || '').trim(),
                    contract_type: tabForm.contract_type || 'MSA',
                    contract_value_inr: Math.max(0, Number(tabForm.contract_value || 0)),
                    effective_date: tabForm.start_date || new Date().toISOString().slice(0, 10),
                    expiry_date: tabForm.end_date || new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
                    status: tabForm.status || 'Draft',
                    description: tabForm.description || '',
                  });
                }
                setCrmTabModal(null);
                setTabForm({});
                fetchCRMData();
              } finally {
                setTabSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">
              {crmTabModal === 'account' && (tabForm.id ? 'Edit Client Account' : 'Add Client Account')}
              {crmTabModal === 'risk' && 'Add Enterprise Risk'}
              {crmTabModal === 'prospect' && 'Add Prospect'}
              {crmTabModal === 'contract' && 'Add Client Contract'}
            </h3>
            {crmTabModal === 'account' && (
              <>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Company Name *</label>
                  <input required placeholder="e.g. Acme FinTech Pvt Ltd" value={tabForm.company_name || ''} onChange={(e) => setTabForm({ ...tabForm, company_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Industry</label>
                    <input placeholder="e.g. FinTech / SaaS" value={tabForm.industry || ''} onChange={(e) => setTabForm({ ...tabForm, industry: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">ARR (INR) *</label>
                    <input type="number" min={0} required placeholder="0" value={tabForm.arr_inr ?? ''} onChange={(e) => setTabForm({ ...tabForm, arr_inr: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Health Score (0-100) *</label>
                    <input type="number" min={0} max={100} required placeholder="90" value={tabForm.health_score ?? ''} onChange={(e) => setTabForm({ ...tabForm, health_score: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Renewal Date *</label>
                    <input type="date" required value={tabForm.renewal_date || ''} onChange={(e) => setTabForm({ ...tabForm, renewal_date: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">CSM Lead *</label>
                  <input required placeholder="e.g. Varadi Vijay" value={tabForm.primary_csm || ''} onChange={(e) => setTabForm({ ...tabForm, primary_csm: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </>
            )}
            {crmTabModal === 'risk' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Risk Code</label>
                    <input readOnly value={tabForm.risk_code || 'Auto-generated'} className="w-full border rounded-lg px-3 py-2 bg-slate-50 text-slate-500 font-mono" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Category *</label>
                    <select value={tabForm.category || 'Operational'} onChange={(e) => setTabForm({ ...tabForm, category: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="Operational">Operational</option>
                      <option value="Cybersecurity">Cybersecurity</option>
                      <option value="Financial">Financial</option>
                      <option value="Compliance">Compliance</option>
                      <option value="Strategic">Strategic</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Risk Title *</label>
                  <input required placeholder="e.g. Cloud IAM Privilege Escalation" value={tabForm.title || ''} onChange={(e) => setTabForm({ ...tabForm, title: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Risk Description</label>
                  <textarea rows={2} placeholder="Describe the risk scenario..." value={tabForm.description || ''} onChange={(e) => setTabForm({ ...tabForm, description: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Inherent Probability (1-5) *</label>
                    <input type="number" min={1} max={5} required value={tabForm.probability || '3'} onChange={(e) => setTabForm({ ...tabForm, probability: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Inherent Impact (1-5) *</label>
                    <input type="number" min={1} max={5} required value={tabForm.impact || '3'} onChange={(e) => setTabForm({ ...tabForm, impact: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Residual Probability (1-5) *</label>
                    <input type="number" min={1} max={5} required value={tabForm.residual_probability || '2'} onChange={(e) => setTabForm({ ...tabForm, residual_probability: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Residual Impact (1-5) *</label>
                    <input type="number" min={1} max={5} required value={tabForm.residual_impact || '2'} onChange={(e) => setTabForm({ ...tabForm, residual_impact: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Risk Owner *</label>
                    <input required placeholder="e.g. Varadi Vijay" value={tabForm.owner_name || ''} onChange={(e) => setTabForm({ ...tabForm, owner_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Status</label>
                    <select value={tabForm.status || 'Open'} onChange={(e) => setTabForm({ ...tabForm, status: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="Open">Open</option>
                      <option value="Mitigating">Mitigating</option>
                      <option value="Accepted">Accepted</option>
                      <option value="Closed">Closed</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Controls</label>
                  <textarea rows={2} placeholder="Existing controls in place..." value={tabForm.controls || ''} onChange={(e) => setTabForm({ ...tabForm, controls: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mitigation Plan / Strategy</label>
                  <textarea rows={2} placeholder="Mitigation strategy..." value={tabForm.mitigation_plan || ''} onChange={(e) => setTabForm({ ...tabForm, mitigation_plan: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </>
            )}
            {crmTabModal === 'prospect' && (
              <>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Company Name *</label>
                  <input required placeholder="e.g. Acme FinTech Pvt Ltd" value={tabForm.company_name || ''} onChange={(e) => setTabForm({ ...tabForm, company_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Contact Person *</label>
                    <input required placeholder="Full Name" value={tabForm.contact_person || ''} onChange={(e) => setTabForm({ ...tabForm, contact_person: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Contact Email</label>
                    <input type="email" placeholder="name@company.com" value={tabForm.email || ''} onChange={(e) => setTabForm({ ...tabForm, email: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Contact Phone</label>
                    <input type="tel" placeholder="+91 98765 43210" value={tabForm.phone || ''} onChange={(e) => setTabForm({ ...tabForm, phone: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Industry</label>
                    <input placeholder="e.g. FinTech / SaaS" value={tabForm.industry || ''} onChange={(e) => setTabForm({ ...tabForm, industry: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Estimated Deal Value (INR)</label>
                    <input type="number" min={0} placeholder="0" value={tabForm.estimated_deal_value || ''} onChange={(e) => setTabForm({ ...tabForm, estimated_deal_value: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Expected Closing Date</label>
                    <input type="date" value={tabForm.follow_up_date || ''} onChange={(e) => setTabForm({ ...tabForm, follow_up_date: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Stage</label>
                    <select value={tabForm.stage || 'Qualified'} onChange={(e) => setTabForm({ ...tabForm, stage: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="New">New</option>
                      <option value="Qualified">Qualified</option>
                      <option value="Proposal">Proposal</option>
                      <option value="Negotiation">Negotiation</option>
                      <option value="Won">Won</option>
                      <option value="Lost">Lost</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Assigned Salesperson *</label>
                    <input required placeholder="e.g. Varadi Vijay" value={tabForm.assigned_salesperson || ''} onChange={(e) => setTabForm({ ...tabForm, assigned_salesperson: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Notes</label>
                  <textarea rows={2} placeholder="Qualification notes..." value={tabForm.notes || ''} onChange={(e) => setTabForm({ ...tabForm, notes: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </>
            )}
            {crmTabModal === 'contract' && (
              <>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Client Name *</label>
                  <select required value={tabForm.client_name || ''} onChange={(e) => setTabForm({ ...tabForm, client_name: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                    <option value="">Select Client Account...</option>
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.client_name}>{acc.client_name}</option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Contract / Ref Number *</label>
                    <input required placeholder="e.g. CTR-2026-001" value={tabForm.contract_number || ''} onChange={(e) => setTabForm({ ...tabForm, contract_number: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Contract Type *</label>
                    <select value={tabForm.contract_type || 'MSA'} onChange={(e) => setTabForm({ ...tabForm, contract_type: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="MSA">MSA</option>
                      <option value="SOW">SOW</option>
                      <option value="SLA">SLA</option>
                      <option value="NDA">NDA</option>
                      <option value="Service Agreement">Service Agreement</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Contract Value (INR)</label>
                    <input type="number" min={0} placeholder="0" value={tabForm.contract_value || ''} onChange={(e) => setTabForm({ ...tabForm, contract_value: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Contract Status</label>
                    <select value={tabForm.status || 'Draft'} onChange={(e) => setTabForm({ ...tabForm, status: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="Draft">Draft</option>
                      <option value="Pending Approval">Pending Approval</option>
                      <option value="Active">Active</option>
                      <option value="Expired">Expired</option>
                      <option value="Terminated">Terminated</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Effective Date *</label>
                    <input type="date" required value={tabForm.start_date || ''} onChange={(e) => setTabForm({ ...tabForm, start_date: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Expiry Date *</label>
                    <input type="date" required value={tabForm.end_date || ''} onChange={(e) => setTabForm({ ...tabForm, end_date: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Description / Notes</label>
                  <textarea rows={2} placeholder="Scope, renewal terms, or notes..." value={tabForm.description || ''} onChange={(e) => setTabForm({ ...tabForm, description: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCrmTabModal(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={tabSaving} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg font-semibold">
                {tabSaving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
export default CRMView;
