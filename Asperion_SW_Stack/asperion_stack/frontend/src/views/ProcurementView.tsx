import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { formatINR } from '../utils/formatters';

type ProcurementTab = 'sourcing' | 'prs' | 'vendors' | 'contracts_grn' | 'qbr_risk' | 'categories_rfp';

export const ProcurementView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ProcurementTab>('sourcing');
  const [overview, setOverview] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [prs, setPrs] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [grns, setGrns] = useState<any[]>([]);
  const [scorecards, setScorecards] = useState<any[]>([]);
  const [risks, setRisks] = useState<any[]>([]);
  const [capas, setCapas] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [rfps, setRfps] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [activeModal, setActiveModal] = useState<'pr' | 'event' | 'vendor' | 'grn' | 'award' | 'contract' | 'vendor_detail' | null>(null);
  const [procModal, setProcModal] = useState<'qbr' | 'tprm' | 'capa' | 'category' | 'rfp' | null>(null);
  const [procForm, setProcForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [eventSearch, setEventSearch] = useState('');
  const [eventStatusFilter, setEventStatusFilter] = useState('ALL');
  const [vendorSearch, setVendorSearch] = useState('');
  const [vendorMsmeFilter, setVendorMsmeFilter] = useState('ALL');
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [selectedVendor, setSelectedVendor] = useState<any>(null);

  const [awardForm, setAwardForm] = useState({
    awarded_vendor_name: '',
    awarded_amount_inr: '',
  });

  const [contractForm, setContractForm] = useState({
    vendor_id: '',
    contract_reference: '',
    agreement_type: 'MSA + SOW',
    effective_date: new Date().toISOString().split('T')[0],
    expiry_date: '2027-12-31',
    annual_value_inr: '',
    sla_uptime_commitment: '99.9',
  });

  const [prForm, setPrForm] = useState({
    pr_number: '',
    department: 'Engineering',
    requester_name: 'Varadi Vijay',
    requester_email: 'director@asperion.in',
    category: 'Cloud & SaaS',
    estimated_amount_inr: '',
    item_details: '',
    urgency: 'Normal',
    business_justification: '',
  });

  const [eventForm, setEventForm] = useState({
    event_code: '',
    event_type: 'RFP',
    title: '',
    category: 'Cloud & SaaS',
    budget_allocation_inr: '',
    baseline_cost_inr: '',
    closing_date: '2026-12-31',
  });

  const [vendorForm, setVendorForm] = useState({
    vendor_code: '',
    vendor_name: '',
    email: '',
    category: 'Cloud & SaaS',
    criticality_tier: 'Tier 1 - Strategic',
    pan: '',
    gstin: '',
    msme_category: 'Micro',
    annual_spend_estimate: '',
  });

  const [grnForm, setGrnForm] = useState({
    grn_number: '',
    vendor_id: '',
    po_reference: '',
    delivery_challan_no: '',
    item_description: '',
    quantity_ordered: '',
    quantity_received: '',
    quantity_accepted: '',
    inspection_status: 'Accepted',
    warehouse_location: 'Bangalore HQ',
  });

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rOv, rEv, rPr, rVen, rCon, rGrn, rSc, rRsk, rCap, rCat, rRfp] = await Promise.all([
        axios.get('/api/v1/procurement/overview').catch(() => ({ data: null })),
        axios.get('/api/v1/procurement/sourcing-events').catch(() => ({ data: [] })),
        axios.get('/api/v1/procurement/requisitions').catch(() => ({ data: [] })),
        axios.get('/api/v1/procurement/vendors').catch(() => ({ data: [] })),
        axios.get('/api/v1/procurement/contracts').catch(() => ({ data: [] })),
        axios.get('/api/v1/procurement/grns').catch(() => ({ data: [] })),
        axios.get('/api/v1/procurement/scorecards').catch(() => ({ data: [] })),
        axios.get('/api/v1/procurement/risk-assessments').catch(() => ({ data: [] })),
        axios.get('/api/v1/procurement/capas').catch(() => ({ data: [] })),
        axios.get('/api/v1/procurement/categories').catch(() => ({ data: [] })),
        axios.get('/api/v1/procurement/rfp-comparisons').catch(() => ({ data: [] })),
      ]);
      setOverview(rOv.data || null);
      setEvents(Array.isArray(rEv.data) ? rEv.data : []);
      setPrs(Array.isArray(rPr.data) ? rPr.data : []);
      const vens = Array.isArray(rVen.data) ? rVen.data : [];
      setVendors(vens);
      if (vens.length > 0) {
        const firstVid = String(vens[0].id);
        setGrnForm((p) => (p.vendor_id ? p : { ...p, vendor_id: firstVid }));
        setContractForm((p) => (p.vendor_id ? p : { ...p, vendor_id: firstVid }));
      }
      setContracts(Array.isArray(rCon.data) ? rCon.data : []);
      setGrns(Array.isArray(rGrn.data) ? rGrn.data : []);
      setScorecards(Array.isArray(rSc.data) ? rSc.data : []);
      setRisks(Array.isArray(rRsk.data) ? rRsk.data : []);
      setCapas(Array.isArray(rCap.data) ? rCap.data : []);
      setCategories(Array.isArray(rCat.data) ? rCat.data : []);
      setRfps(Array.isArray(rRfp.data) ? rRfp.data : []);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load Procurement & Sourcing data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitPR = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.post('/api/v1/procurement/requisitions', {
        ...prForm,
        estimated_amount_inr: parseFloat(prForm.estimated_amount_inr) || 0,
      });
      setActiveModal(null);
      showFeedback('success', 'Spend Requisition (PR) submitted successfully!');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to submit requisition.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.post('/api/v1/procurement/sourcing-events', {
        ...eventForm,
        budget_allocation_inr: parseFloat(eventForm.budget_allocation_inr) || 0,
        baseline_cost_inr: parseFloat(eventForm.baseline_cost_inr) || 0,
      });
      setActiveModal(null);
      showFeedback('success', 'Strategic Sourcing Event published successfully!');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to publish sourcing event.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.post('/api/v1/procurement/vendors', {
        ...vendorForm,
        msme_registered: vendorForm.msme_category !== 'Non-MSME',
        annual_spend_estimate: parseFloat(vendorForm.annual_spend_estimate) || 0,
      });
      setActiveModal(null);
      showFeedback('success', 'Vendor onboarded successfully!');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to onboard vendor.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitGRN = async (e: React.FormEvent) => {
    e.preventDefault();
    const ord = parseFloat(grnForm.quantity_ordered) || 0;
    const acc = parseFloat(grnForm.quantity_accepted) || 0;
    if (ord <= 0 || acc < 0 || acc > ord) {
      showFeedback('error', 'Quantity accepted must be between 0 and Quantity ordered.');
      return;
    }
    setSaving(true);
    try {
      await axios.post('/api/v1/procurement/grns', {
        ...grnForm,
        grn_number: grnForm.grn_number.trim() || `GRN-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
        vendor_id: Number(grnForm.vendor_id || vendors[0]?.id || 1),
        received_date: new Date().toISOString().split('T')[0],
        quantity_ordered: ord,
        quantity_received: parseFloat(grnForm.quantity_received) || ord,
        quantity_accepted: acc,
        inspection_status: grnForm.inspection_status || 'Accepted',
      });
      setActiveModal(null);
      showFeedback('success', 'Inbound GRN logged and accepted!');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to log GRN.');
    } finally {
      setSaving(false);
    }
  };

  const handlePRStatus = async (prId: number, status: 'Approved' | 'Rejected' | 'Converted to PO') => {
    setSaving(true);
    try {
      const linkedPo = status === 'Converted to PO' ? `PO-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}` : undefined;
      await axios.patch(`/api/v1/procurement/requisitions/${prId}/status`, {
        approval_status: status,
        approved_by: 'Varadi Vijay (Sole Director)',
        linked_po_number: linkedPo,
      });
      showFeedback('success', `Requisition #${prId} updated to ${status}.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update PR status.');
    } finally {
      setSaving(false);
    }
  };

  const handleAwardEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;
    setSaving(true);
    try {
      await axios.post(`/api/v1/procurement/sourcing-events/${selectedEvent.id}/award`, {
        awarded_vendor_name: awardForm.awarded_vendor_name,
        awarded_amount_inr: parseFloat(awardForm.awarded_amount_inr) || 0,
      });
      setActiveModal(null);
      showFeedback('success', `Sourcing Event ${selectedEvent.event_code} awarded to ${awardForm.awarded_vendor_name}!`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to award sourcing event.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitContract = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.post('/api/v1/procurement/contracts', {
        ...contractForm,
        vendor_id: Number(contractForm.vendor_id || vendors[0]?.id || 1),
        contract_reference: contractForm.contract_reference.trim() || `CLM-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
        annual_value_inr: parseFloat(contractForm.annual_value_inr) || 0,
        sla_uptime_commitment: parseFloat(contractForm.sla_uptime_commitment) || 99.9,
      });
      setActiveModal(null);
      showFeedback('success', 'Vendor Contract (CLM) created!');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to create contract.');
    } finally {
      setSaving(false);
    }
  };

  const handleCAPAStatus = async (capaId: number, status: string) => {
    setSaving(true);
    try {
      await axios.patch(`/api/v1/procurement/capas/${capaId}/status`, { status });
      showFeedback('success', `CAPA #${capaId} updated to ${status}.`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to update CAPA status.');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenVendorDetail = async (vendorId: number) => {
    try {
      const res = await axios.get(`/api/v1/procurement/vendors/${vendorId}`);
      setSelectedVendor(res.data);
      setActiveModal('vendor_detail');
    } catch {
      showFeedback('error', 'Failed to load vendor details.');
    }
  };

  const kpi = overview?.procurement_kpis;

  return (
    <div className="w-full">
      <section id="view-procurement" className="module-view space-y-6">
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

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                CIPS &amp; ISO 20400 Standard
              </span>
              <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-blue-100 text-blue-800 border border-blue-200">
                MSMED Act 2006 (45-Day Rule)
              </span>
              <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-purple-100 text-purple-800 border border-purple-200">
                DPDP Act 2023 DPA Enforced
              </span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900">Vendor Management &amp; Strategic Sourcing Cockpit</h2>
            <p className="text-sm text-slate-500">
              End-to-end strategic procurement: spend requisitions, e-RFX competitive events, approved vendor due diligence, CLM, GRN inspection, and third-party risk.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveModal('pr')}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg transition shadow flex items-center gap-1.5"
            >
              <i className="fa-solid fa-file-invoice-dollar" /> New Spend PR
            </button>
            <button
              onClick={() => setActiveModal('event')}
              className="px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-lg transition shadow flex items-center gap-1.5"
            >
              <i className="fa-solid fa-bullhorn" /> New Sourcing Event
            </button>
            <button
              onClick={() => setActiveModal('vendor')}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition shadow flex items-center gap-1.5"
            >
              <i className="fa-solid fa-handshake" /> Onboard Vendor
            </button>
            <button
              onClick={() => setActiveModal('grn')}
              className="px-3.5 py-2 bg-slate-700 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition shadow flex items-center gap-1.5"
            >
              <i className="fa-solid fa-boxes-packing" /> Log GRN Receipt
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

        {/* 8 Procurement KPI Telemetry Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span className="font-medium">Total Managed Spend</span>
              <i className="fa-solid fa-indian-rupee-sign text-emerald-600" />
            </div>
            <div className="text-xl font-bold text-slate-900">
              {loading ? '...' : kpi?.managed_spend_inr != null ? formatINR(kpi.managed_spend_inr) : 'N/A'}
            </div>
            <div className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1">
              <i className="fa-solid fa-check-circle" /> {vendors.length} Approved Vendors
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span className="font-medium">MSME Spend Share</span>
              <i className="fa-solid fa-building-wheat text-amber-600" />
            </div>
            <div className="text-xl font-bold text-amber-700">
              {loading ? '...' : kpi?.msme_spend_share_pct != null ? `${kpi.msme_spend_share_pct}%` : 'N/A'}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
              <i className="fa-solid fa-clock" /> MSMED Act 45-day Rule
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span className="font-medium">Realized Sourcing Savings</span>
              <i className="fa-solid fa-piggy-bank text-indigo-600" />
            </div>
            <div className="text-xl font-bold text-indigo-700">
              {loading ? '...' : kpi?.savings_realized_inr != null ? formatINR(kpi.savings_realized_inr) : 'N/A'}
            </div>
            <div className="text-[11px] text-indigo-600 mt-1 flex items-center gap-1">
              <i className="fa-solid fa-arrow-trend-up" />{' '}
              {(() => {
                const base = events.filter((e) => e.status === 'Awarded').reduce((s, e) => s + Number(e.baseline_cost_inr || 0), 0);
                const sav = events.filter((e) => e.status === 'Awarded').reduce((s, e) => s + Number(e.savings_realized_inr || 0), 0);
                return base > 0 ? `${((sav / base) * 100).toFixed(1)}% BAFO Reduction` : 'BAFO Competitive Savings';
              })()}
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span className="font-medium">Spend Requisitions (PR)</span>
              <i className="fa-solid fa-clipboard-check text-blue-600" />
            </div>
            <div className="text-xl font-bold text-blue-700">
              {loading ? '...' : `${kpi?.purchase_requisitions_count ?? prs.length} PRs`}
            </div>
            <div className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1">
              <i className="fa-solid fa-circle-check" />{' '}
              {prs.filter((p) => p.approval_status === 'Approved' || p.approval_status === 'Converted to PO').length} Approved / PO Linked
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span className="font-medium">Active e-RFX Sourcing</span>
              <i className="fa-solid fa-gavel text-purple-600" />
            </div>
            <div className="text-xl font-bold text-purple-700">
              {loading ? '...' : `${kpi?.active_sourcing_events ?? events.length} Events`}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
              <i className="fa-solid fa-layer-group" /> {categories.length} Sourcing Categories
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span className="font-medium">Active Contracts (CLM)</span>
              <i className="fa-solid fa-file-contract text-cyan-600" />
            </div>
            <div className="text-xl font-bold text-cyan-800">
              {loading ? '...' : kpi?.active_contracts_value_inr != null ? `${formatINR(kpi.active_contracts_value_inr)}/yr` : 'N/A'}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
              <i className="fa-solid fa-bell" /> {contracts.length} Active Agreements
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span className="font-medium">Inbound GRN Inspection</span>
              <i className="fa-solid fa-box-open text-teal-600" />
            </div>
            <div className="text-xl font-bold text-teal-700">
              {loading ? '...' : `${kpi?.total_grns_inspected ?? grns.length} Batches`}
            </div>
            <div className="text-[11px] text-teal-600 mt-1 flex items-center gap-1">
              <i className="fa-solid fa-shield" /> 3-Way Match Verified
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span className="font-medium">Avg Vendor Rating</span>
              <i className="fa-solid fa-star text-amber-500" />
            </div>
            <div className="text-xl font-bold text-amber-600">
              {loading ? '...' : kpi?.average_vendor_quality_score != null ? `${Number(kpi.average_vendor_quality_score).toFixed(1)} / 100` : 'N/A'}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">QBR SLA Performance</div>
          </div>
        </div>

        {/* Procurement Menu Bar */}
        <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'sourcing' as ProcurementTab, label: `1. e-RFX Sourcing (${events.length})`, icon: 'fa-gavel' },
              { id: 'prs' as ProcurementTab, label: `2. Purchase Requisitions (${prs.length})`, icon: 'fa-clipboard-check' },
              { id: 'vendors' as ProcurementTab, label: `3. Vendor Master (${vendors.length})`, icon: 'fa-building-shield' },
              { id: 'contracts_grn' as ProcurementTab, label: `4. Contracts & GRNs (${contracts.length + grns.length})`, icon: 'fa-file-contract' },
              { id: 'qbr_risk' as ProcurementTab, label: '5. QBR, TPRM & CAPA', icon: 'fa-shield-halved' },
              { id: 'categories_rfp' as ProcurementTab, label: '6. Categories & 3-Quote RFPs', icon: 'fa-layer-group' },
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

        {/* e-RFX Sourcing Events */}
        {activeTab === 'sourcing' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
            <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <i className="fa-solid fa-gavel text-purple-600" /> Strategic Sourcing e-RFX Events ({events.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              <input
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
                placeholder="Search event code, title..."
                className="px-2.5 py-1 text-xs border rounded-lg bg-slate-50 w-44"
              />
              <select
                value={eventStatusFilter}
                onChange={(e) => setEventStatusFilter(e.target.value)}
                className="px-2.5 py-1 text-xs border rounded-lg bg-slate-50"
              >
                <option value="ALL">All Statuses</option>
                {Array.from(new Set(events.map((ev) => ev.status).filter(Boolean))).map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                <tr>
                  <th className="p-2.5">Event Code</th>
                  <th className="p-2.5">Type</th>
                  <th className="p-2.5">Title</th>
                  <th className="p-2.5">Category</th>
                  <th className="p-2.5">Budget</th>
                  <th className="p-2.5">Baseline</th>
                  <th className="p-2.5">Awarded / Savings</th>
                  <th className="p-2.5">Closing</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {events
                  .filter((e) => {
                    const q = eventSearch.trim().toLowerCase();
                    const mQ = !q || (e.event_code || '').toLowerCase().includes(q) || (e.title || '').toLowerCase().includes(q);
                    const mS = eventStatusFilter === 'ALL' || e.status === eventStatusFilter;
                    return mQ && mS;
                  })
                  .map((e) => (
                  <tr key={e.id || e.event_code} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-2.5 font-mono text-purple-700 font-bold">{e.event_code}</td>
                    <td className="p-2.5">
                      <span
                        className={`px-2 py-0.5 rounded font-semibold text-[10px] ${e.event_type === 'RFP' ? 'bg-purple-100 text-purple-800' : 'bg-blue-100 text-blue-800'
                          }`}
                      >
                        {e.event_type}
                      </span>
                    </td>
                    <td className="p-2.5 font-medium text-slate-800">{e.title}</td>
                    <td className="p-2.5 text-slate-600">{e.category}</td>
                    <td className="p-2.5 font-mono font-medium">{formatINR(e.budget_allocation_inr)}</td>
                    <td className="p-2.5 font-mono text-slate-500">{formatINR(e.baseline_cost_inr)}</td>
                    <td className="p-2.5">
                      {e.awarded_vendor_name ? (
                        <div>
                          <span className="font-semibold text-emerald-700">{e.awarded_vendor_name}</span>
                          <div className="text-[10px] text-emerald-600 font-mono">
                            Saved {formatINR(e.savings_realized_inr)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Evaluation in progress</span>
                      )}
                    </td>
                    <td className="p-2.5 font-mono text-slate-500">{e.closing_date}</td>
                    <td className="p-2.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${e.status === 'Awarded'
                          ? 'bg-emerald-100 text-emerald-800'
                          : e.status === 'Commercial BAFO'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                          }`}
                      >
                        {e.status}
                      </span>
                    </td>
                    <td className="p-2.5 text-right">
                      {e.status !== 'Awarded' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedEvent(e);
                            setAwardForm({
                              awarded_vendor_name: vendors[0]?.vendor_name || '',
                              awarded_amount_inr: String(e.budget_allocation_inr || e.baseline_cost_inr || ''),
                            });
                            setActiveModal('award');
                          }}
                          className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded text-[10px] font-bold"
                        >
                          Award
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {/* Purchase Requisitions */}
        {activeTab === 'prs' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-3 text-sm flex items-center gap-2">
            <i className="fa-solid fa-clipboard-check text-blue-600" /> Purchase Requisitions (PR)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                <tr>
                  <th className="p-2.5">PR #</th>
                  <th className="p-2.5">Requester</th>
                  <th className="p-2.5">Category</th>
                  <th className="p-2.5">Items</th>
                  <th className="p-2.5">Est. Amount</th>
                  <th className="p-2.5">Urgency</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Approved By</th>
                  <th className="p-2.5">PO Ref</th>
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {prs.map((pr) => (
                  <tr key={pr.id || pr.pr_number} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="p-2.5 font-mono text-blue-700 font-bold">{pr.pr_number}</td>
                    <td className="p-2.5 font-medium text-slate-800">
                      {pr.requester_name}
                      <div className="text-[10px] text-slate-400">{pr.department}</div>
                    </td>
                    <td className="p-2.5 text-slate-600">{pr.category}</td>
                    <td className="p-2.5 text-slate-700 max-w-xs truncate" title={pr.item_details}>
                      {pr.item_details}
                    </td>
                    <td className="p-2.5 font-mono font-bold text-slate-900">{formatINR(pr.estimated_amount_inr)}</td>
                    <td className="p-2.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${pr.urgency === 'Critical'
                          ? 'bg-rose-100 text-rose-800'
                          : pr.urgency === 'Urgent'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-700'
                          }`}
                      >
                        {pr.urgency}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${pr.approval_status === 'Approved' || pr.approval_status === 'Converted to PO'
                          ? 'bg-emerald-100 text-emerald-800'
                          : pr.approval_status === 'Rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                          }`}
                      >
                        {pr.approval_status}
                      </span>
                    </td>
                    <td className="p-2.5 text-slate-600 text-[11px]">{pr.approved_by || 'Pending Review'}</td>
                    <td className="p-2.5 font-mono text-emerald-700 font-semibold">{pr.linked_po_number || '-'}</td>
                    <td className="p-2.5 text-right whitespace-nowrap space-x-1">
                      {pr.approval_status !== 'Approved' && pr.approval_status !== 'Converted to PO' && pr.approval_status !== 'Rejected' && (
                        <>
                          <button type="button" disabled={saving} onClick={() => handlePRStatus(pr.id, 'Approved')} className="px-2 py-0.5 bg-emerald-600 text-white rounded text-[10px] font-bold">
                            Approve
                          </button>
                          <button type="button" disabled={saving} onClick={() => handlePRStatus(pr.id, 'Rejected')} className="px-2 py-0.5 bg-rose-600 text-white rounded text-[10px] font-bold">
                            Reject
                          </button>
                        </>
                      )}
                      {pr.approval_status === 'Approved' && !pr.linked_po_number && (
                        <button type="button" disabled={saving} onClick={() => handlePRStatus(pr.id, 'Converted to PO')} className="px-2 py-0.5 bg-blue-600 text-white rounded text-[10px] font-bold">
                          Link PO
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {/* Approved Vendors & Contracts */}
        {activeTab === 'vendors' && (
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <i className="fa-solid fa-building-shield text-emerald-600" /> Approved Vendors Master ({vendors.length})
              </h3>
              <div className="flex gap-1.5">
                <input
                  value={vendorSearch}
                  onChange={(e) => setVendorSearch(e.target.value)}
                  placeholder="Search vendor..."
                  className="px-2 py-1 text-xs border rounded-lg bg-slate-50 w-32"
                />
                <select value={vendorMsmeFilter} onChange={(e) => setVendorMsmeFilter(e.target.value)} className="px-2 py-1 text-xs border rounded-lg bg-slate-50">
                  <option value="ALL">All</option>
                  <option value="MSME">MSME</option>
                  <option value="NON">Non-MSME</option>
                </select>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                  <tr>
                    <th className="p-2.5">Code</th>
                    <th className="p-2.5">Vendor</th>
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5">MSME / DUNS</th>
                    <th className="p-2.5">KYC / DPDP</th>
                    <th className="p-2.5">Est. Spend</th>
                    <th className="p-2.5">Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {vendors
                    .filter((v) => {
                      const q = vendorSearch.trim().toLowerCase();
                      const mQ = !q || (v.vendor_name || '').toLowerCase().includes(q) || (v.vendor_code || '').toLowerCase().includes(q);
                      const mM = vendorMsmeFilter === 'ALL' || (vendorMsmeFilter === 'MSME' ? v.msme_registered : !v.msme_registered);
                      return mQ && mM;
                    })
                    .map((v) => (
                    <tr key={v.id || v.vendor_code} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-2.5 font-mono text-blue-700 font-bold">
                        <button type="button" onClick={() => handleOpenVendorDetail(v.id)} className="hover:underline">
                          {v.vendor_code}
                        </button>
                      </td>
                      <td className="p-2.5 font-medium text-slate-800">
                        <button type="button" onClick={() => handleOpenVendorDetail(v.id)} className="hover:text-blue-700 text-left font-semibold">
                          {v.vendor_name}
                        </button>
                        <div className="text-[10px] text-slate-400">{v.email}</div>
                      </td>
                      <td className="p-2.5 text-slate-600">
                        {v.category}
                        <div>
                          <span className="px-1.5 py-0.5 text-[9px] rounded font-semibold bg-slate-100 text-slate-700">
                            {v.criticality_tier}
                          </span>
                        </div>
                      </td>
                      <td className="p-2.5">
                        {v.msme_registered ? (
                          <span className="px-1.5 py-0.5 text-[9px] rounded font-bold bg-amber-100 text-amber-800">
                            MSME-{v.msme_category || 'Micro'}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">Non-MSME</span>
                        )}
                        <div className="text-[10px] text-slate-500 font-mono">DUNS: {v.duns_number || 'N/A'}</div>
                      </td>
                      <td className="p-2.5 space-y-0.5">
                        <div>
                          <span className="px-1.5 py-0.5 text-[9px] rounded font-semibold bg-emerald-100 text-emerald-800">
                            {v.kyc_status}
                          </span>
                        </div>
                        <div>
                          <span className="px-1.5 py-0.5 text-[9px] rounded font-semibold bg-blue-100 text-blue-800">
                            {v.dpdp_compliance_status}
                          </span>
                        </div>
                      </td>
                      <td className="p-2.5 font-mono font-semibold">{formatINR(v.annual_spend_estimate)}</td>
                      <td className="p-2.5 font-bold text-amber-600">
                        {v.rating != null ? `${Number(v.rating).toFixed(1)}/100` : 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'contracts_grn' && (
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <i className="fa-solid fa-file-contract text-cyan-600" /> Vendor Contracts (CLM) &amp; GRNs
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal('contract')}
                className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-700 text-white rounded text-[11px] font-bold"
              >
                + New Contract
              </button>
            </div>
            <div className="overflow-x-auto mb-4">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                  <tr>
                    <th className="p-2">Contract Ref</th>
                    <th className="p-2">Agreement</th>
                    <th className="p-2">Term</th>
                    <th className="p-2">Value/yr</th>
                    <th className="p-2">SLA</th>
                    <th className="p-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {contracts.map((c) => (
                    <tr key={c.id || c.contract_reference} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-2 font-mono text-emerald-700 font-bold">{c.contract_reference}</td>
                      <td className="p-2 font-medium text-slate-800">{c.agreement_type}</td>
                      <td className="p-2 font-mono text-[10px] text-slate-600">
                        {c.effective_date} to {c.expiry_date || 'Perpetual'}
                      </td>
                      <td className="p-2 font-mono font-bold">{formatINR(c.annual_value_inr)}</td>
                      <td className="p-2 font-semibold text-blue-700">{c.sla_uptime_commitment}%</td>
                      <td className="p-2">
                        <span className="px-1.5 py-0.5 rounded font-bold text-[9px] bg-emerald-100 text-emerald-800">
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h4 className="font-bold text-slate-700 mb-2 text-xs">Inbound GRN Inspections</h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                  <tr>
                    <th className="p-2">GRN #</th>
                    <th className="p-2">PO Ref</th>
                    <th className="p-2">Item</th>
                    <th className="p-2">Accepted</th>
                    <th className="p-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {grns.map((g) => (
                    <tr key={g.id || g.grn_number} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="p-2 font-mono text-teal-700 font-bold">{g.grn_number}</td>
                      <td className="p-2 font-mono text-blue-700">{g.po_reference}</td>
                      <td className="p-2 text-slate-800">{g.item_description}</td>
                      <td className="p-2 font-mono text-emerald-700 font-bold">
                        {g.quantity_accepted}/{g.quantity_ordered}
                      </td>
                      <td className="p-2">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800">
                          {g.inspection_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Scorecards, TPRM, CAPA */}
        {activeTab === 'qbr_risk' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 justify-end">
            <button type="button" onClick={() => { setProcForm({}); setProcModal('qbr'); }} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg">+ Create QBR Scorecard</button>
            <button type="button" onClick={() => { setProcForm({}); setProcModal('tprm'); }} className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg">+ Add Third-Party Risk Assessment</button>
            <button type="button" onClick={() => { setProcForm({}); setProcModal('capa'); }} className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg">+ Create Vendor CAPA</button>
          </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-3 text-sm">QBR Scorecards</h3>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                <tr>
                  <th className="p-2">Period</th>
                  <th className="p-2">Vendor</th>
                  <th className="p-2">Rating</th>
                  <th className="p-2">Tier</th>
                </tr>
              </thead>
              <tbody>
                {scorecards.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100">
                    <td className="p-2 font-mono text-slate-600">{s.evaluation_period}</td>
                    <td className="p-2 font-medium">Vendor #{s.vendor_id}</td>
                    <td className="p-2 font-bold text-amber-600">{Number(s.overall_rating || 0).toFixed(1)}/100</td>
                    <td className="p-2">
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-purple-100 text-purple-800">
                        {s.performance_tier}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-3 text-sm">Third-Party Risk (TPRM)</h3>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                <tr>
                  <th className="p-2">Vendor</th>
                  <th className="p-2">Data Access</th>
                  <th className="p-2">ISO 27001</th>
                  <th className="p-2">Risk</th>
                </tr>
              </thead>
              <tbody>
                {risks.map((r) => (
                  <tr key={r.id} className="border-b border-slate-100">
                    <td className="p-2 font-medium">Vendor #{r.vendor_id}</td>
                    <td className="p-2 text-slate-600">{r.data_access_level}</td>
                    <td className={`p-2 font-semibold ${r.iso27001_certified ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {r.iso27001_certified ? 'Certified' : 'Pending'}
                    </td>
                    <td className="p-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${r.residual_risk_level === 'Low' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}
                      >
                        {r.residual_risk_level}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-3 text-sm">Vendor CAPA Register</h3>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                <tr>
                  <th className="p-2">CAPA</th>
                  <th className="p-2">Vendor</th>
                  <th className="p-2">Action</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {capas.map((c) => (
                  <tr key={c.id} className="border-b border-slate-100">
                    <td className="p-2 font-mono text-indigo-700 font-bold">{c.capa_code}</td>
                    <td className="p-2 font-medium">{c.vendor_name}</td>
                    <td className="p-2 text-slate-600 truncate max-w-[120px]" title={c.corrective_action_agreed}>
                      {c.corrective_action_agreed}
                    </td>
                    <td className="p-2 space-x-1">
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800">
                        {c.status}
                      </span>
                      {c.status !== 'Closed' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleCAPAStatus(c.id, 'Closed')}
                          className="px-1.5 py-0.5 bg-emerald-600 text-white rounded text-[9px] font-bold"
                        >
                          Close
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </div>
        )}

        {/* Sourcing Categories & 3-Quote RFP Comparisons */}
        {activeTab === 'categories_rfp' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 justify-end">
            <button type="button" onClick={() => { setProcForm({}); setProcModal('category'); }} className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg">+ Add Procurement Category</button>
            <button type="button" onClick={() => { setProcForm({}); setProcModal('rfp'); }} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg">+ Create 3-Quote RFP</button>
          </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-3 text-sm">Sourcing Categories &amp; ESG Weights</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                  <tr>
                    <th className="p-2.5">Code</th>
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5">Annual Budget</th>
                    <th className="p-2.5">Strategy</th>
                    <th className="p-2.5">Lead Buyer</th>
                    <th className="p-2.5 text-center">Vendors</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr key={c.id || c.category_code} className="border-b border-slate-100">
                      <td className="p-2.5 font-mono font-bold text-slate-700">{c.category_code}</td>
                      <td className="p-2.5 font-semibold text-slate-900">{c.category_name}</td>
                      <td className="p-2.5 font-mono font-bold">{formatINR(c.annual_budget_inr)}</td>
                      <td className="p-2.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-800">
                          {c.sourcing_strategy}
                        </span>
                      </td>
                      <td className="p-2.5 text-slate-600">{c.lead_buyer}</td>
                      <td className="p-2.5 text-center font-semibold">{c.active_vendors_count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-3 text-sm">3-Quote RFP Commercial Comparisons</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] border-b">
                  <tr>
                    <th className="p-2.5">RFP Ref</th>
                    <th className="p-2.5">Item</th>
                    <th className="p-2.5">Quote A</th>
                    <th className="p-2.5">Quote B</th>
                    <th className="p-2.5">Selected</th>
                  </tr>
                </thead>
                <tbody>
                  {rfps.map((r) => (
                    <tr key={r.id || r.rfp_reference} className="border-b border-slate-100">
                      <td className="p-2.5 font-mono text-blue-700 font-bold">{r.rfp_reference}</td>
                      <td className="p-2.5 font-medium text-slate-800">{r.item_title}</td>
                      <td className="p-2.5 text-slate-600">
                        {r.vendor_a_name}: {formatINR(r.vendor_a_quote)}
                      </td>
                      <td className="p-2.5 text-slate-600">
                        {r.vendor_b_name}: {formatINR(r.vendor_b_quote)}
                      </td>
                      <td className="p-2.5 font-bold text-emerald-700">{r.selected_vendor}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        </div>
        )}
      </section>

      {/* Modals */}
      {activeModal === 'pr' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleSubmitPR} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-file-invoice-dollar text-blue-600" /> New Spend Purchase Requisition (PR)
              </h3>
              <button type="button" onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-700"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">PR Number *</label>
                <input required value={prForm.pr_number} onChange={(e) => setPrForm({ ...prForm, pr_number: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" placeholder="ADT-PR-2026-005" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Department</label>
                <select value={prForm.department} onChange={(e) => setPrForm({ ...prForm, department: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Engineering & Product">Engineering &amp; Product</option>
                  <option value="Cloud & Infrastructure">Cloud &amp; Infrastructure</option>
                  <option value="Finance & Legal">Finance &amp; Legal</option>
                  <option value="Operations & Admin">Operations &amp; Admin</option>
                  <option value="Cybersecurity">Cybersecurity</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Requester Name *</label>
                <input required value={prForm.requester_name} onChange={(e) => setPrForm({ ...prForm, requester_name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Arjun Sharma" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Requester Email *</label>
                <input required type="email" value={prForm.requester_email} onChange={(e) => setPrForm({ ...prForm, requester_email: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="arjun.sharma@asperion.in" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Sourcing Category</label>
                <select value={prForm.category} onChange={(e) => setPrForm({ ...prForm, category: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Hardware & Workstations">Hardware &amp; Workstations</option>
                  <option value="Cloud & SaaS">Cloud &amp; SaaS</option>
                  <option value="Cybersecurity & Compliance">Cybersecurity &amp; Compliance</option>
                  <option value="Professional Services">Professional Services</option>
                  <option value="Office & Facilities">Office &amp; Facilities</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Estimated Amount (INR) *</label>
                <input required type="number" min="1" value={prForm.estimated_amount_inr} onChange={(e) => setPrForm({ ...prForm, estimated_amount_inr: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono font-bold" placeholder="180000" />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Item Details &amp; Specifications *</label>
                <input required value={prForm.item_details} onChange={(e) => setPrForm({ ...prForm, item_details: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="e.g. 2x Ultra-wide 4K Monitors and docking hubs" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Urgency Level</label>
                <select value={prForm.urgency} onChange={(e) => setPrForm({ ...prForm, urgency: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Normal">Normal (Standard Approval)</option>
                  <option value="Urgent">Urgent (48h Fast-Track)</option>
                  <option value="Critical">Critical (Same-Day)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Business Justification *</label>
                <input required value={prForm.business_justification} onChange={(e) => setPrForm({ ...prForm, business_justification: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Required for dual-screen telemetry..." />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow disabled:opacity-50">Submit Requisition</button>
            </div>
          </form>
        </div>
      )}

      {activeModal === 'event' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleSubmitEvent} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-bullhorn text-purple-600" /> New Strategic Sourcing Event (e-RFX)
              </h3>
              <button type="button" onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-700"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Event Code *</label>
                <input required value={eventForm.event_code} onChange={(e) => setEventForm({ ...eventForm, event_code: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" placeholder="ADT-RFX-2026-004" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Event Type</label>
                <select value={eventForm.event_type} onChange={(e) => setEventForm({ ...eventForm, event_type: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="RFP">RFP - Request for Proposal (Weighted)</option>
                  <option value="RFQ">RFQ - Request for Quotation (Lowest Bid)</option>
                  <option value="BAFO">BAFO - Best and Final Offer</option>
                  <option value="RFI">RFI - Request for Information</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Sourcing Scope Title *</label>
                <input required value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="e.g. Multi-Cloud Disaster Recovery & Object Storage Cold Tier" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category</label>
                <input value={eventForm.category} onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Cloud Hosting & Infrastructure" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Closing Date *</label>
                <input required type="date" value={eventForm.closing_date} onChange={(e) => setEventForm({ ...eventForm, closing_date: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Budget Allocation (INR) *</label>
                <input required type="number" min="1" value={eventForm.budget_allocation_inr} onChange={(e) => setEventForm({ ...eventForm, budget_allocation_inr: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono font-bold" placeholder="450000" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Baseline Cost (INR) *</label>
                <input required type="number" min="1" value={eventForm.baseline_cost_inr} onChange={(e) => setEventForm({ ...eventForm, baseline_cost_inr: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono font-bold" placeholder="500000" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold shadow disabled:opacity-50">Publish Sourcing Event</button>
            </div>
          </form>
        </div>
      )}

      {activeModal === 'vendor' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleSubmitVendor} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-handshake text-emerald-600" /> Onboard Approved Enterprise Vendor
              </h3>
              <button type="button" onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-700"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Vendor Code *</label>
                <input required value={vendorForm.vendor_code} onChange={(e) => setVendorForm({ ...vendorForm, vendor_code: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" placeholder="ADT-VEN-006" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Criticality Tier</label>
                <select value={vendorForm.criticality_tier} onChange={(e) => setVendorForm({ ...vendorForm, criticality_tier: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Tier 1 - Strategic">Tier 1 - Strategic</option>
                  <option value="Tier 2 - High">Tier 2 - High</option>
                  <option value="Tier 3 - Standard">Tier 3 - Standard</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Company / Entity Name *</label>
                <input required value={vendorForm.vendor_name} onChange={(e) => setVendorForm({ ...vendorForm, vendor_name: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="e.g. Cloudflare India Pvt Ltd" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Contact Email *</label>
                <input required type="email" value={vendorForm.email} onChange={(e) => setVendorForm({ ...vendorForm, email: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="support@vendor.com" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Category</label>
                <input value={vendorForm.category} onChange={(e) => setVendorForm({ ...vendorForm, category: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Cloud & CDN Security" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">PAN *</label>
                <input required value={vendorForm.pan} onChange={(e) => setVendorForm({ ...vendorForm, pan: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" placeholder="AABCC9988D" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">GSTIN *</label>
                <input required value={vendorForm.gstin} onChange={(e) => setVendorForm({ ...vendorForm, gstin: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" placeholder="29AABCC9988D1Z5" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">MSME Category</label>
                <select value={vendorForm.msme_category} onChange={(e) => setVendorForm({ ...vendorForm, msme_category: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Micro">Micro (MSMED 45-day Rule)</option>
                  <option value="Small">Small (MSMED 45-day Rule)</option>
                  <option value="Medium">Medium Enterprise</option>
                  <option value="Non-MSME">Non-MSME (Large Enterprise)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Annual Spend Est (INR)</label>
                <input type="number" value={vendorForm.annual_spend_estimate} onChange={(e) => setVendorForm({ ...vendorForm, annual_spend_estimate: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono font-bold" placeholder="200000" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow disabled:opacity-50">Onboard Vendor</button>
            </div>
          </form>
        </div>
      )}

      {activeModal === 'grn' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleSubmitGRN} className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <i className="fa-solid fa-boxes-packing text-teal-600" /> Log Inward Goods Received Note (GRN)
              </h3>
              <button type="button" onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-700"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 grid grid-cols-6 gap-3 text-xs">
              <div className="col-span-3">
                <label className="block font-semibold text-slate-700 mb-1">GRN Number *</label>
                <input required value={grnForm.grn_number} onChange={(e) => setGrnForm({ ...grnForm, grn_number: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" placeholder="ADT-GRN-2026-003" />
              </div>
              <div className="col-span-3">
                <label className="block font-semibold text-slate-700 mb-1">PO Reference *</label>
                <input required value={grnForm.po_reference} onChange={(e) => setGrnForm({ ...grnForm, po_reference: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" placeholder="ADT/PO/2026/001" />
              </div>
              <div className="col-span-3">
                <label className="block font-semibold text-slate-700 mb-1">Vendor *</label>
                <select required value={grnForm.vendor_id} onChange={(e) => setGrnForm({ ...grnForm, vendor_id: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>{v.vendor_code} &mdash; {v.vendor_name}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-3">
                <label className="block font-semibold text-slate-700 mb-1">Inspection Status</label>
                <select value={grnForm.inspection_status} onChange={(e) => setGrnForm({ ...grnForm, inspection_status: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white">
                  <option value="Accepted">Accepted</option>
                  <option value="Partial">Partial</option>
                  <option value="Pending Inspection">Pending Inspection</option>
                  <option value="Rejected">Rejected</option>
                </select>
              </div>
              <div className="col-span-6">
                <label className="block font-semibold text-slate-700 mb-1">Item Description *</label>
                <input required value={grnForm.item_description} onChange={(e) => setGrnForm({ ...grnForm, item_description: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Apple Magic Keyboards & Multi-touch Trackpads x 4" />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Qty Ordered *</label>
                <input required type="number" min="1" value={grnForm.quantity_ordered} onChange={(e) => setGrnForm({ ...grnForm, quantity_ordered: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Qty Received *</label>
                <input required type="number" min="0" value={grnForm.quantity_received} onChange={(e) => setGrnForm({ ...grnForm, quantity_received: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" />
              </div>
              <div className="col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Qty Accepted *</label>
                <input required type="number" min="0" value={grnForm.quantity_accepted} onChange={(e) => setGrnForm({ ...grnForm, quantity_accepted: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono font-bold text-emerald-700" />
              </div>
              <div className="col-span-3">
                <label className="block font-semibold text-slate-700 mb-1">Delivery Challan</label>
                <input value={grnForm.delivery_challan_no} onChange={(e) => setGrnForm({ ...grnForm, delivery_challan_no: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono" placeholder="DC-NEX-9902" />
              </div>
              <div className="col-span-3">
                <label className="block font-semibold text-slate-700 mb-1">Warehouse Location</label>
                <input value={grnForm.warehouse_location} onChange={(e) => setGrnForm({ ...grnForm, warehouse_location: e.target.value })} className="w-full px-3 py-2 border border-slate-200 rounded-lg" placeholder="Horamavu Bangalore HQ" />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-2 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold shadow disabled:opacity-50">Accept Inward GRN</button>
            </div>
          </form>
        </div>
      )}

      {activeModal === 'award' && selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleAwardEvent} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Award Event &mdash; {selectedEvent.event_code}</h3>
              <button type="button" onClick={() => setActiveModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Awarded Vendor *</label>
                <select
                  required
                  value={awardForm.awarded_vendor_name}
                  onChange={(e) => setAwardForm({ ...awardForm, awarded_vendor_name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  <option value="">Select Approved Vendor</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.vendor_name}>{v.vendor_code} &mdash; {v.vendor_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Awarded Amount (INR) *</label>
                <input
                  required
                  type="number"
                  value={awardForm.awarded_amount_inr}
                  onChange={(e) => setAwardForm({ ...awardForm, awarded_amount_inr: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-bold">Confirm Award</button>
            </div>
          </form>
        </div>
      )}

      {activeModal === 'contract' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleSubmitContract} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">New Vendor Contract (CLM)</h3>
              <button type="button" onClick={() => setActiveModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-3 text-xs">
              <div className="col-span-2">
                <label className="block font-bold mb-1">Vendor *</label>
                <select required value={contractForm.vendor_id} onChange={(e) => setContractForm({ ...contractForm, vendor_id: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                  {vendors.map((v) => <option key={v.id} value={v.id}>{v.vendor_code} &mdash; {v.vendor_name}</option>)}
                </select>
              </div>
              <div><label className="block font-bold mb-1">Contract Ref</label><input value={contractForm.contract_reference} onChange={(e) => setContractForm({ ...contractForm, contract_reference: e.target.value })} placeholder="CLM-2026-01" className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Agreement Type</label><input value={contractForm.agreement_type} onChange={(e) => setContractForm({ ...contractForm, agreement_type: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Effective Date</label><input type="date" value={contractForm.effective_date} onChange={(e) => setContractForm({ ...contractForm, effective_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Expiry Date</label><input type="date" value={contractForm.expiry_date} onChange={(e) => setContractForm({ ...contractForm, expiry_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Annual Value (INR) *</label><input required type="number" value={contractForm.annual_value_inr} onChange={(e) => setContractForm({ ...contractForm, annual_value_inr: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">SLA Uptime (%)</label><input type="number" step="0.1" value={contractForm.sla_uptime_commitment} onChange={(e) => setContractForm({ ...contractForm, sla_uptime_commitment: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setActiveModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-1.5 bg-cyan-600 text-white rounded-lg text-xs font-bold">Create Contract</button>
            </div>
          </form>
        </div>
      )}

      {activeModal === 'vendor_detail' && selectedVendor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">{selectedVendor.vendor_code} &mdash; {selectedVendor.vendor_name}</h3>
              <button onClick={() => setActiveModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-2 text-xs text-slate-700">
              <div><strong>Email:</strong> {selectedVendor.email}</div>
              <div><strong>Category:</strong> {selectedVendor.category} ({selectedVendor.criticality_tier})</div>
              <div><strong>MSME:</strong> {selectedVendor.msme_registered ? `Yes (${selectedVendor.msme_category})` : 'No'}</div>
              <div><strong>KYC / DPDP:</strong> {selectedVendor.kyc_status} / {selectedVendor.dpdp_compliance_status}</div>
              <div><strong>Annual Spend Est:</strong> {formatINR(selectedVendor.annual_spend_estimate)}</div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end">
              <button onClick={() => setActiveModal(null)} className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}
      {procModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              try {
                if (procModal === 'qbr') {
                  const rating = Math.min(100, Math.max(0, Number(procForm.overall_rating || 90)));
                  const computedTier = rating >= 90 ? 'Strategic' : rating >= 75 ? 'Preferred' : 'Watchlist';
                  await axios.post('/api/v1/procurement/scorecards', {
                    vendor_id: Number(procForm.vendor_id),
                    evaluation_period: procForm.evaluation_period || 'Q4 2026',
                    overall_rating: rating,
                    tier: computedTier,
                  });
                } else if (procModal === 'tprm') {
                  await axios.post('/api/v1/procurement/risk-assessments', {
                    vendor_id: Number(procForm.vendor_id),
                    data_access_level: procForm.data_access_level || 'Restricted',
                    risk_severity: procForm.risk_severity || 'Medium',
                    iso_27001_certified: procForm.iso_27001_certified === 'true',
                    findings: procForm.findings || '',
                  });
                } else if (procModal === 'capa') {
                  await axios.post('/api/v1/procurement/capas', {
                    vendor_id: Number(procForm.vendor_id),
                    issue_description: procForm.issue_description || 'CAPA Issue',
                    corrective_action: procForm.corrective_action || '',
                    status: procForm.status || 'Open',
                    target_date: procForm.target_date || '',
                  });
                } else if (procModal === 'category') {
                  await axios.post('/api/v1/procurement/categories', {
                    category_code: procForm.category_code || 'CAT-01',
                    name: procForm.name || 'New Category',
                    annual_budget_inr: Number(procForm.annual_budget_inr || 0),
                    strategy: procForm.strategy || 'Competitive Bidding',
                  });
                } else if (procModal === 'rfp') {
                  await axios.post('/api/v1/procurement/rfp-comparisons', {
                    rfp_title: procForm.rfp_title || 'New 3-Quote RFP',
                    estimated_budget: Number(procForm.estimated_budget || 0),
                    deadline: procForm.deadline || '',
                  });
                }
                setProcModal(null);
                setProcForm({});
                loadData();
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">
              {procModal === 'qbr' && 'Create QBR Scorecard'}
              {procModal === 'tprm' && 'Add Third-Party Risk Assessment'}
              {procModal === 'capa' && 'Create Vendor CAPA'}
              {procModal === 'category' && 'Add Procurement Category'}
              {procModal === 'rfp' && 'Create 3-Quote RFP'}
            </h3>
            {(procModal === 'qbr' || procModal === 'tprm' || procModal === 'capa') && (
              <div>
                <label className="block font-bold text-slate-700 mb-1">Vendor *</label>
                <select required value={procForm.vendor_id || ''} onChange={(e) => setProcForm({ ...procForm, vendor_id: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                  <option value="">Select Vendor from Master...</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={String(v.id)}>{v.vendor_code || `VND-${v.id}`} &mdash; {v.legal_name || v.name}</option>
                  ))}
                </select>
              </div>
            )}
            {procModal === 'qbr' && (
              <>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Review Period *</label>
                  <input required placeholder="e.g. Q4 2026" value={procForm.evaluation_period || ''} onChange={(e) => setProcForm({ ...procForm, evaluation_period: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Overall Rating (0-100) *</label>
                  <input type="number" min={0} max={100} required placeholder="0-100" value={procForm.overall_rating || ''} onChange={(e) => setProcForm({ ...procForm, overall_rating: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </>
            )}
            {procModal === 'tprm' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Data Access Level *</label>
                    <select value={procForm.data_access_level || 'Restricted'} onChange={(e) => setProcForm({ ...procForm, data_access_level: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="None">None</option>
                      <option value="Public">Public</option>
                      <option value="Internal">Internal</option>
                      <option value="Restricted">Restricted</option>
                      <option value="PII / Confidential">PII / Confidential</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">ISO 27001 Certified *</label>
                    <select value={procForm.iso_27001_certified || 'true'} onChange={(e) => setProcForm({ ...procForm, iso_27001_certified: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="true">Yes (Verified)</option>
                      <option value="false">No / Pending</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Risk Level *</label>
                  <select value={procForm.risk_severity || 'Medium'} onChange={(e) => setProcForm({ ...procForm, risk_severity: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Identified Risks &amp; Mitigation</label>
                  <textarea rows={2} placeholder="Describe risks and mitigation controls..." value={procForm.findings || ''} onChange={(e) => setProcForm({ ...procForm, findings: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </>
            )}
            {procModal === 'capa' && (
              <>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Problem Description *</label>
                  <textarea rows={2} required placeholder="Describe non-conformance or SLA breach..." value={procForm.issue_description || ''} onChange={(e) => setProcForm({ ...procForm, issue_description: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Corrective &amp; Preventive Action *</label>
                  <textarea rows={2} required placeholder="Action plan..." value={procForm.corrective_action || ''} onChange={(e) => setProcForm({ ...procForm, corrective_action: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Status</label>
                  <select value={procForm.status || 'Open'} onChange={(e) => setProcForm({ ...procForm, status: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Verified">Verified</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
              </>
            )}
            {procModal === 'category' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Category Code *</label>
                    <input required placeholder="e.g. CAT-CLOUD-01" value={procForm.category_code || ''} onChange={(e) => setProcForm({ ...procForm, category_code: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Annual Budget (INR) *</label>
                    <input type="number" min={0} required placeholder="0" value={procForm.annual_budget_inr || ''} onChange={(e) => setProcForm({ ...procForm, annual_budget_inr: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category Name *</label>
                  <input required placeholder="e.g. Cloud Infrastructure & SaaS" value={procForm.name || ''} onChange={(e) => setProcForm({ ...procForm, name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Sourcing Strategy</label>
                    <select value={procForm.strategy || 'Competitive Bidding'} onChange={(e) => setProcForm({ ...procForm, strategy: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="Competitive Bidding">Competitive Bidding</option>
                      <option value="Strategic Partnership">Strategic Partnership</option>
                      <option value="Consolidated Volume">Consolidated Volume</option>
                      <option value="Single Source / OEM">Single Source / OEM</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Lead Buyer</label>
                    <input placeholder="e.g. Varadi Vijay" value={procForm.lead_buyer || ''} onChange={(e) => setProcForm({ ...procForm, lead_buyer: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
              </>
            )}
            {procModal === 'rfp' && (
              <>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">RFP Title / Item *</label>
                  <input required placeholder="e.g. Enterprise SIEM & EDR Renewal" value={procForm.rfp_title || ''} onChange={(e) => setProcForm({ ...procForm, rfp_title: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Procurement Category</label>
                    <select value={procForm.category_id || ''} onChange={(e) => setProcForm({ ...procForm, category_id: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="">Select Category...</option>
                      {categories.map((c) => (
                        <option key={c.id} value={String(c.id)}>{c.category_code} &mdash; {c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Estimated Budget (INR) *</label>
                    <input type="number" min={0} required placeholder="0" value={procForm.estimated_budget || ''} onChange={(e) => setProcForm({ ...procForm, estimated_budget: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Quote A (INR)</label>
                    <input type="number" min={0} placeholder="0" value={procForm.quote_a_inr || ''} onChange={(e) => setProcForm({ ...procForm, quote_a_inr: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Quote B (INR)</label>
                    <input type="number" min={0} placeholder="0" value={procForm.quote_b_inr || ''} onChange={(e) => setProcForm({ ...procForm, quote_b_inr: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Quote C (INR)</label>
                    <input type="number" min={0} placeholder="0" value={procForm.quote_c_inr || ''} onChange={(e) => setProcForm({ ...procForm, quote_c_inr: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Selection Rationale</label>
                  <textarea rows={2} placeholder="Technical & commercial evaluation notes..." value={procForm.rationale || ''} onChange={(e) => setProcForm({ ...procForm, rationale: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setProcModal(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg font-semibold">
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default ProcurementView;
