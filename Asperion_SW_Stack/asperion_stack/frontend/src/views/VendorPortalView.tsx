import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { formatINR, formatDate } from '../utils/formatters';
import { downloadWithAuth } from '../utils/authenticatedDownload';

type VendorTab = 'pos' | 'grns' | 'bills' | 'rfx' | 'contracts' | 'scorecards' | 'capas';

export const VendorPortalView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<VendorTab>('pos');
  const [vendorCode, setVendorCode] = useState<string>('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Filters
  const [poSearch, setPoSearch] = useState('');
  const [poStatusFilter, setPoStatusFilter] = useState('ALL');
  const [selectedPo, setSelectedPo] = useState<any>(null);

  const [modal, setModal] = useState<'grn' | 'bill' | 'rfx' | 'po_detail' | null>(null);
  const todayStr = new Date().toISOString().slice(0, 10);

  const [grnForm, setGrnForm] = useState({
    po_reference: '',
    delivery_challan_no: '',
    received_date: todayStr,
    item_description: '',
    quantity_ordered: '1',
    quantity_received: '1',
    quantity_accepted: '1',
    inspection_status: 'Accepted',
    remarks: '',
  });

  const [billForm, setBillForm] = useState({
    bill_number: '',
    bill_date: todayStr,
    po_reference: '',
    grn_reference: '',
    expense_category: 'Cloud Hosting / Hardware',
    taxable_amount: '',
    gst_amount: '0',
    tds_section: '194J',
  });

  const [rfxForm, setRfxForm] = useState({
    event_id: 0,
    event_code: '',
    commercial_quote_inr: '',
    sla_guarantee_pct: '99.95',
    notes: '',
  });

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async (targetCode?: string) => {
    setLoading(true);
    setError(null);
    try {
      const code = targetCode !== undefined ? targetCode : vendorCode;
      const res = await axios.get('/api/v1/portals/vendor/dashboard-data', {
        params: code ? { vendor_code: code } : {},
      });
      setData(res.data);
      const list = res.data?.vendors_list || [];
      const activeProfileCode = res.data?.vendor_profile?.vendor_code;
      if (!code && activeProfileCode) {
        setVendorCode(activeProfileCode);
      } else if (code && list.length > 0 && !list.some((v: any) => v.vendor_code === code) && activeProfileCode) {
        setVendorCode(activeProfileCode);
      }
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load Vendor Sourcing Portal.');
    } finally {
      setLoading(false);
    }
  }, [vendorCode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModal(null);
        setModalError(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const vendor = data?.vendor_profile || {};
  const kpis = data?.kpis || {};
  const allVendors = useMemo(() => data?.vendors_list || [], [data]);
  const pos = useMemo(() => data?.purchase_orders || [], [data]);
  const grns = useMemo(() => data?.inward_grns || [], [data]);
  const bills = useMemo(() => data?.ap_bills || [], [data]);
  const rfx = useMemo(() => data?.sourcing_rfx_events || [], [data]);
  const contracts = useMemo(() => data?.contracts || [], [data]);
  const scorecards = useMemo(() => data?.scorecards || [], [data]);
  const capas = useMemo(() => data?.capas || [], [data]);

  const filteredPos = useMemo(() => {
    const q = poSearch.trim().toLowerCase();
    return pos.filter((p: any) => {
      if (poStatusFilter !== 'ALL' && p.status !== poStatusFilter) return false;
      if (!q) return true;
      return (
        String(p.po_number).toLowerCase().includes(q) ||
        String(p.project_code || '').toLowerCase().includes(q) ||
        String(p.items?.[0]?.item || '').toLowerCase().includes(q)
      );
    });
  }, [pos, poSearch, poStatusFilter]);

  const openGrnModalForPo = (po?: any) => {
    setModalError(null);
    const firstPo = po || pos[0];
    const firstItem = firstPo?.items?.[0];
    setGrnForm({
      po_reference: firstPo?.po_number || '',
      delivery_challan_no: '',
      received_date: todayStr,
      item_description: firstItem?.item || (firstPo ? `Supply against ${firstPo.po_number}` : ''),
      quantity_ordered: String(firstItem?.qty || 1),
      quantity_received: String(firstItem?.qty || 1),
      quantity_accepted: String(firstItem?.qty || 1),
      inspection_status: 'Accepted',
      remarks: '',
    });
    setModal('grn');
  };

  const openBillModalForPo = (po?: any) => {
    setModalError(null);
    const firstPo = po || pos[0];
    const matchedGrn = firstPo ? grns.find((g: any) => g.po_reference === firstPo.po_number) : grns[0];
    const taxable = Number(firstPo?.total_amount || firstPo?.amount || 0);
    setBillForm({
      bill_number: `INV-${vendor.vendor_code || 'VND'}-${String(bills.length + 1).padStart(3, '0')}`,
      bill_date: todayStr,
      po_reference: firstPo?.po_number || '',
      grn_reference: matchedGrn?.grn_number || '',
      expense_category: vendor.category || 'Cloud Hosting / Hardware',
      taxable_amount: taxable > 0 ? String(taxable) : '',
      gst_amount: taxable > 0 ? String(Math.round(taxable * 0.18)) : '0',
      tds_section: '194J',
    });
    setModal('bill');
  };

  const handleLogGRN = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const ordered = parseFloat(grnForm.quantity_ordered);
    const received = parseFloat(grnForm.quantity_received);
    const accepted = parseFloat(grnForm.quantity_accepted);
    if (!grnForm.po_reference.trim() || !grnForm.item_description.trim()) {
      setModalError('PO Reference and Item Description are required.');
      return;
    }
    if (Number.isNaN(ordered) || ordered <= 0 || Number.isNaN(received) || received < 0 || Number.isNaN(accepted) || accepted < 0) {
      setModalError('Quantities must be valid positive numbers.');
      return;
    }
    if (received > ordered) {
      setModalError('Quantity Received cannot exceed Quantity Ordered.');
      return;
    }
    if (accepted > received) {
      setModalError('Quantity Accepted cannot exceed Quantity Received.');
      return;
    }
    if (!vendor.id) {
      setModalError('Active supplier ID is missing. Please select a valid supplier.');
      return;
    }

    setModalError(null);
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/portals/vendor/inward-grn', {
        vendor_id: vendor.id,
        po_reference: grnForm.po_reference.trim(),
        delivery_challan_no: grnForm.delivery_challan_no.trim() || undefined,
        received_date: grnForm.received_date || todayStr,
        item_description: grnForm.item_description.trim(),
        quantity_ordered: ordered,
        quantity_received: received,
        quantity_accepted: accepted,
        quantity_rejected: Math.max(0, received - accepted),
        inspection_status: grnForm.inspection_status,
        remarks: grnForm.remarks.trim() || undefined,
      });
      setModal(null);
      showFeedback('success', res.data?.message || `Inward GRN ${res.data?.grn_number || ''} logged & 3-Way Match queue updated!`);
      setActiveTab('grns');
      await loadData();
    } catch (err: any) {
      setModalError(err?.response?.data?.detail || 'Failed to log Inward GRN.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const taxable = parseFloat(billForm.taxable_amount);
    const gst = parseFloat(billForm.gst_amount) || 0;
    if (!billForm.bill_number.trim() || Number.isNaN(taxable) || taxable <= 0) {
      setModalError('Invoice/Bill Number and a positive Taxable Amount are required.');
      return;
    }
    if (!vendor.vendor_name) {
      setModalError('Active supplier name is missing.');
      return;
    }

    setModalError(null);
    setBusy(true);
    try {
      const res = await axios.post('/api/v1/portals/vendor/ap-bill', {
        vendor_name: vendor.vendor_name,
        bill_number: billForm.bill_number.trim(),
        bill_date: billForm.bill_date || todayStr,
        po_reference: billForm.po_reference.trim() || undefined,
        grn_reference: billForm.grn_reference.trim() || undefined,
        expense_category: billForm.expense_category.trim() || 'Cloud Hosting / Hardware',
        taxable_amount: taxable,
        gst_amount: gst,
        tds_section: billForm.tds_section,
      });
      setModal(null);
      showFeedback(
        'success',
        `AP Bill ${res.data?.bill_number || billForm.bill_number} submitted! 3-Way Match: ${res.data?.three_way_match_status || 'Queued'} • Net Payable: ${formatINR(res.data?.net_payable || taxable)}`
      );
      setActiveTab('bills');
      await loadData();
    } catch (err: any) {
      setModalError(err?.response?.data?.detail || 'Failed to submit AP Bill.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitRfxBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const quote = parseFloat(rfxForm.commercial_quote_inr);
    if (!rfxForm.event_id || !vendor.id || Number.isNaN(quote) || quote <= 0) {
      setModalError('Valid event, supplier, and positive Commercial Quote are required.');
      return;
    }
    setModalError(null);
    setBusy(true);
    try {
      await axios.post('/api/v1/portals/vendor/rfx-bid', {
        event_id: rfxForm.event_id,
        vendor_id: vendor.id,
        commercial_quote_inr: quote,
        sla_guarantee_pct: parseFloat(rfxForm.sla_guarantee_pct) || 99.95,
        notes: rfxForm.notes.trim() || undefined,
      });
      setModal(null);
      showFeedback('success', `e-RFX Bid submitted for ${rfxForm.event_code}!`);
      await loadData();
    } catch (err: any) {
      setModalError(err?.response?.data?.detail || 'Failed to submit e-RFX bid.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full">
      <section id="view-portal-vendor" className="module-view space-y-6">
        {feedback && (
          <div className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'}`}>
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} aria-label="Dismiss message" className="text-slate-400 hover:text-slate-700"><i className="fa-solid fa-xmark" /></button>
          </div>
        )}

        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-gradient-to-r from-slate-900 via-slate-800 to-amber-950 p-6 rounded-2xl text-white shadow-xl border border-amber-900/40">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase tracking-wider">
                <i className="fa-solid fa-handshake mr-1" /> Authorized Vendor Portal
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 uppercase">
                {vendor.msme_registered ? `MSME-${vendor.msme_category || 'Micro'} Priority` : 'Standard Enterprise'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                {vendor.rating !== undefined && vendor.rating !== null ? `${Number(vendor.rating).toFixed(1)} / 100 Rating` : 'Unrated'}
              </span>
            </div>
            <div className="flex items-center gap-3.5">
              <img src="/static/img/logo.png" alt="Asperion" className="w-12 h-12 rounded-full border border-amber-400/40 shadow-lg object-contain bg-slate-950 p-0.5 shrink-0" />
              <div>
                <h2 className="text-2xl font-black text-white">Vendor Sourcing, POs &amp; Inward GRN Portal</h2>
                <p className="text-xs text-slate-300 mt-0.5 max-w-2xl leading-relaxed">
                  Official supplier interface for purchase order fulfillment, inward goods receipt notes (GRN), 3-way matching automation, Chapter XVII-B TDS deduction, and MSMED Act 2006 statutory 45-day priority settlement.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
            <div className="bg-slate-950/80 p-2 rounded-xl border border-slate-700">
              <label htmlFor="vendor-selector" className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Active Supplier Profile</label>
              <select
                id="vendor-selector"
                value={vendorCode || vendor.vendor_code || ''}
                onChange={(e) => setVendorCode(e.target.value)}
                className="bg-slate-900 text-white font-semibold text-xs border border-slate-700 rounded-lg p-2 focus:ring-2 focus:ring-amber-500 focus:outline-none w-full"
              >
                {allVendors.length === 0 ? (
                  <option value={vendorCode}>{vendorCode || 'Loading...'}</option>
                ) : (
                  allVendors.map((v: any) => (
                    <option key={v.vendor_code} value={v.vendor_code}>{v.vendor_code} &bull; {v.vendor_name}</option>
                  ))
                )}
              </select>
            </div>
            <div className="flex flex-wrap sm:flex-col gap-2">
              <button onClick={() => openGrnModalForPo()} className="px-3.5 py-2 bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-1.5">
                <i className="fa-solid fa-boxes-packing" /> Log Inward GRN
              </button>
              <button onClick={() => openBillModalForPo()} className="px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-1.5">
                <i className="fa-solid fa-file-invoice-dollar" /> Submit AP Bill
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => loadData()} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">Retry</button>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold uppercase text-slate-400">Vendor Code</div>
            <div className="text-sm font-mono font-bold text-slate-900 mt-1">{vendor.vendor_code || '--'}</div>
            <div className="text-[10px] text-purple-700 font-semibold mt-0.5">
              {vendor.msme_registered ? `MSME Priority (${vendor.msme_payment_due_days || 45}d)` : `Net ${vendor.payment_terms_days || 30} Days`}
            </div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold uppercase text-slate-400">Statutory Tax IDs</div>
            <div className="text-xs font-mono font-bold text-slate-800 truncate mt-1">{vendor.gstin || '--'}</div>
            <div className="text-[10px] font-mono text-slate-500 mt-0.5">PAN: {vendor.pan || '--'}</div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold uppercase text-slate-400">KYC &amp; DPDP Status</div>
            <div className="text-xs font-bold text-emerald-700 mt-1">{vendor.kyc_status || 'Pending'}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">DPDP: {vendor.dpdp_compliance_status || 'Pending'}</div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold uppercase text-slate-400">Total PO Value</div>
            <div className="text-sm font-mono font-bold text-slate-900 mt-1">{formatINR(kpis.total_po_value_inr || 0)}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">{kpis.active_pos_count ?? 0} Active POs &bull; {vendor.category || 'Supplier'}</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {[
            { id: 'pos' as VendorTab, label: `Purchase Orders (${pos.length})`, icon: 'fa-cart-shopping' },
            { id: 'grns' as VendorTab, label: `Inward GRN & Inspection (${grns.length})`, icon: 'fa-boxes-packing' },
            { id: 'bills' as VendorTab, label: `3-Way Match & AP Bills (${bills.length})`, icon: 'fa-file-invoice-dollar' },
            { id: 'rfx' as VendorTab, label: `e-RFX Sourcing & Bids (${rfx.length})`, icon: 'fa-gavel' },
            { id: 'contracts' as VendorTab, label: `Contracts & CLM Vault (${contracts.length})`, icon: 'fa-file-contract' },
            { id: 'scorecards' as VendorTab, label: `Scorecard & QBR (${scorecards.length})`, icon: 'fa-star' },
            { id: 'capas' as VendorTab, label: `CAPA Actions (${capas.length})`, icon: 'fa-triangle-exclamation' },
          ].map((t) => (
            <button key={t.id} onClick={() => setActiveTab(t.id)} className={`px-4 py-2 text-xs font-bold rounded-lg flex items-center gap-2 transition ${activeTab === t.id ? 'bg-amber-700 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'}`}>
              <i className={`fa-solid ${t.icon}`} /> {t.label}
            </button>
          ))}
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          {loading ? (
            <div className="p-8 text-center text-xs text-slate-400"><i className="fa-solid fa-spinner fa-spin mr-2" /> Loading vendor portal data...</div>
          ) : (
            <>
              {activeTab === 'pos' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-800 text-sm">Purchase Orders for {vendor.vendor_name || vendorCode}</h3>
                    <div className="flex gap-2 text-xs">
                      <input
                        type="text"
                        value={poSearch}
                        onChange={(e) => setPoSearch(e.target.value)}
                        placeholder="Search PO #, project..."
                        aria-label="Search Purchase Orders"
                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg w-44"
                      />
                      <select
                        value={poStatusFilter}
                        onChange={(e) => setPoStatusFilter(e.target.value)}
                        aria-label="Filter PO by status"
                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg"
                      >
                        <option value="ALL">All Statuses</option>
                        {Array.from(new Set(pos.map((p: any) => p.status).filter(Boolean))).map((st: any) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr>
                          <th className="p-3">PO #</th>
                          <th className="p-3">Dates &amp; Project</th>
                          <th className="p-3">Line Items</th>
                          <th className="p-3">Amount</th>
                          <th className="p-3">Status</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPos.length === 0 ? (
                          <tr><td colSpan={6} className="p-6 text-center text-slate-400">No purchase orders match the current filter.</td></tr>
                        ) : (
                          filteredPos.map((po: any) => (
                            <tr key={po.id || po.po_number} className="border-b border-slate-100 hover:bg-slate-50">
                              <td className="p-3 font-mono font-bold text-blue-700">{po.po_number}</td>
                              <td className="p-3">
                                <div className="font-semibold text-slate-800">{po.project_code}</div>
                                <div className="text-[11px] text-slate-500">Issued: {formatDate(po.po_date)} {po.delivery_due_date ? `• Due: ${formatDate(po.delivery_due_date)}` : ''}</div>
                              </td>
                              <td className="p-3 font-medium text-slate-700 max-w-xs truncate">
                                {po.items?.length > 0 ? po.items.map((it: any) => `${it.item} (${it.qty})`).join(', ') : 'Standard Delivery'}
                              </td>
                              <td className="p-3 font-mono font-bold">{formatINR(po.total_amount || po.amount || 0)}</td>
                              <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{po.status}</span></td>
                              <td className="p-3 text-right whitespace-nowrap space-x-1.5">
                                <button
                                  onClick={() => { setSelectedPo(po); setModal('po_detail'); }}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded font-bold text-slate-700"
                                >
                                  Details
                                </button>
                                <button
                                  onClick={() => openGrnModalForPo(po)}
                                  className="px-2.5 py-1 bg-teal-50 hover:bg-teal-100 text-teal-800 rounded font-bold"
                                >
                                  + GRN
                                </button>
                                <button type="button" onClick={() => downloadWithAuth(po.html_url || `/api/v1/portals/vendor/po/${encodeURIComponent(po.po_number)}`, undefined, true).catch(() => {})} className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 rounded font-bold text-blue-700">
                                  View PO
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

              {activeTab === 'grns' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr><th className="p-3">GRN #</th><th className="p-3">PO Ref</th><th className="p-3">Item</th><th className="p-3">Accepted / Ordered</th><th className="p-3">Inspection</th><th className="p-3 text-right">Document</th></tr>
                    </thead>
                    <tbody>
                      {grns.length === 0 ? (
                        <tr><td colSpan={6} className="p-6 text-center text-slate-400">No inward GRNs logged for this supplier.</td></tr>
                      ) : (
                        grns.map((g: any) => (
                          <tr key={g.id || g.grn_number} className="border-b border-slate-100">
                            <td className="p-3 font-mono font-bold text-teal-700">{g.grn_number}</td>
                            <td className="p-3 font-mono text-blue-700">{g.po_reference}</td>
                            <td className="p-3 font-medium">{g.item_description}</td>
                            <td className="p-3 font-mono">{g.quantity_accepted}/{g.quantity_ordered}</td>
                            <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{g.inspection_status}</span></td>
                            <td className="p-3 text-right">
                              <button type="button" onClick={() => downloadWithAuth(g.certificate_url || `/api/v1/portals/vendor/grn/${encodeURIComponent(g.grn_number)}/html`, undefined, true).catch(() => {})} className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded font-bold text-slate-700">GRN Slip</button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'bills' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr><th className="p-3">Bill #</th><th className="p-3">PO / GRN</th><th className="p-3">Taxable</th><th className="p-3">TDS</th><th className="p-3">Net Payable</th><th className="p-3">3-Way Match</th><th className="p-3">Status</th></tr>
                    </thead>
                    <tbody>
                      {bills.length === 0 ? (
                        <tr><td colSpan={7} className="p-6 text-center text-slate-400">No AP bills submitted for this supplier.</td></tr>
                      ) : (
                        bills.map((b: any) => (
                          <tr key={b.id || b.bill_number} className="border-b border-slate-100">
                            <td className="p-3 font-mono font-bold text-blue-700">{b.bill_number}</td>
                            <td className="p-3 font-mono text-[11px] text-slate-500">{b.po_reference || '-'} / {b.grn_reference || '-'}</td>
                            <td className="p-3 font-mono">{formatINR(b.taxable_amount)}</td>
                            <td className="p-3 font-mono text-rose-600">{formatINR(b.tds_amount)} ({b.tds_section})</td>
                            <td className="p-3 font-mono font-bold">{formatINR(b.net_payable)}</td>
                            <td className="p-3">
                              <span className={`px-2 py-0.5 rounded font-bold ${b.three_way_match_status === 'Matched' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                                {b.three_way_match_status}
                              </span>
                            </td>
                            <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{b.approval_status}</span></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'rfx' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr><th className="p-3">Event Code</th><th className="p-3">Title</th><th className="p-3">Budget</th><th className="p-3">Closing</th><th className="p-3 text-right">Action</th></tr>
                    </thead>
                    <tbody>
                      {rfx.length === 0 ? (
                        <tr><td colSpan={5} className="p-6 text-center text-slate-400">No open e-RFX sourcing events.</td></tr>
                      ) : (
                        rfx.map((e: any) => (
                          <tr key={e.id || e.event_code} className="border-b border-slate-100">
                            <td className="p-3 font-mono font-bold text-purple-700">{e.event_code}</td>
                            <td className="p-3 font-bold text-slate-900">{e.title}</td>
                            <td className="p-3 font-mono">{formatINR(e.budget_allocation_inr)}</td>
                            <td className="p-3 font-mono">{formatDate(e.closing_date)}</td>
                            <td className="p-3 text-right">
                              <button
                                onClick={() => {
                                  setModalError(null);
                                  setRfxForm({
                                    event_id: e.id,
                                    event_code: e.event_code,
                                    commercial_quote_inr: String(e.budget_allocation_inr || ''),
                                    sla_guarantee_pct: '99.95',
                                    notes: '',
                                  });
                                  setModal('rfx');
                                }}
                                className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white rounded font-bold"
                              >
                                {e.vendor_bid_submitted ? 'Update Bid' : 'Submit Bid'}
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'contracts' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr><th className="p-3">Contract Ref</th><th className="p-3">Agreement</th><th className="p-3">Annual Value</th><th className="p-3">Status</th></tr>
                    </thead>
                    <tbody>
                      {contracts.length === 0 ? (
                        <tr><td colSpan={4} className="p-6 text-center text-slate-400">No contracts found for this supplier.</td></tr>
                      ) : (
                        contracts.map((c: any) => (
                          <tr key={c.id || c.contract_reference} className="border-b border-slate-100">
                            <td className="p-3 font-mono font-bold text-emerald-700">{c.contract_reference}</td>
                            <td className="p-3 font-bold">{c.agreement_type}</td>
                            <td className="p-3 font-mono">{formatINR(c.annual_value_inr)}</td>
                            <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{c.status}</span></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'scorecards' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr><th className="p-3">Period</th><th className="p-3">Quality</th><th className="p-3">SLA</th><th className="p-3">Overall Rating</th><th className="p-3">Tier</th></tr>
                    </thead>
                    <tbody>
                      {scorecards.length === 0 ? (
                        <tr><td colSpan={5} className="p-6 text-center text-slate-400">No QBR scorecards recorded yet.</td></tr>
                      ) : (
                        scorecards.map((s: any) => (
                          <tr key={s.id || s.evaluation_period} className="border-b border-slate-100">
                            <td className="p-3 font-mono">{s.evaluation_period}</td>
                            <td className="p-3 font-mono">{s.quality_score}</td>
                            <td className="p-3 font-mono">{s.sla_adherence_score}</td>
                            <td className="p-3 font-bold text-amber-600">{Number(s.overall_rating || 0).toFixed(1)} / 100</td>
                            <td className="p-3"><span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-bold">{s.performance_tier}</span></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'capas' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr><th className="p-3">CAPA Code</th><th className="p-3">Corrective Action</th><th className="p-3">Target Closure</th><th className="p-3">Status</th></tr>
                    </thead>
                    <tbody>
                      {capas.length === 0 ? (
                        <tr><td colSpan={4} className="p-6 text-center text-slate-400">No CAPA actions open for this supplier.</td></tr>
                      ) : (
                        capas.map((c: any) => (
                          <tr key={c.id || c.capa_code} className="border-b border-slate-100">
                            <td className="p-3 font-mono font-bold text-indigo-700">{c.capa_code}</td>
                            <td className="p-3">{c.corrective_action_agreed}</td>
                            <td className="p-3 font-mono">{formatDate(c.target_closure_date)}</td>
                            <td className="p-3"><span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">{c.status}</span></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Modal: PO Details */}
      {modal === 'po_detail' && selectedPo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Purchase Order — {selectedPo.po_number}</h3>
              <button onClick={() => setModal(null)} aria-label="Close PO detail"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border">
                <div><strong>Vendor:</strong> {selectedPo.vendor_name}</div>
                <div><strong>Status:</strong> {selectedPo.status}</div>
                <div><strong>PO Date:</strong> {formatDate(selectedPo.po_date)}</div>
                <div><strong>Due Date:</strong> {selectedPo.delivery_due_date ? formatDate(selectedPo.delivery_due_date) : 'N/A'}</div>
                <div><strong>Project:</strong> {selectedPo.project_code}</div>
                <div><strong>Total:</strong> {formatINR(selectedPo.total_amount || selectedPo.amount || 0)}</div>
              </div>
              <div className="font-bold text-slate-800">Line Items</div>
              <div className="border rounded-lg divide-y">
                {(selectedPo.items || []).map((it: any, i: number) => (
                  <div key={i} className="p-2 flex justify-between">
                    <span>{it.item} (Qty: {it.qty})</span>
                    <span className="font-mono font-bold">{formatINR(it.amount || 0)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button onClick={() => openGrnModalForPo(selectedPo)} className="px-3 py-1.5 bg-teal-600 text-white rounded-lg text-xs font-bold">Log GRN</button>
              <button onClick={() => openBillModalForPo(selectedPo)} className="px-3 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold">Submit Bill</button>
              <button onClick={() => setModal(null)} className="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Log Inward GRN */}
      {modal === 'grn' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleLogGRN} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Log Inward GRN ({vendor.vendor_code || vendorCode})</h3>
              <button type="button" onClick={() => setModal(null)} aria-label="Close GRN modal"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              {modalError && <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">{modalError}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">PO Reference *</label>
                  {pos.length > 0 ? (
                    <select
                      value={grnForm.po_reference}
                      onChange={(e) => {
                        const po = pos.find((p: any) => p.po_number === e.target.value);
                        const it = po?.items?.[0];
                        setGrnForm({
                          ...grnForm,
                          po_reference: e.target.value,
                          item_description: it?.item || grnForm.item_description,
                          quantity_ordered: String(it?.qty || 1),
                          quantity_received: String(it?.qty || 1),
                          quantity_accepted: String(it?.qty || 1),
                        });
                      }}
                      className="w-full px-3 py-2 border rounded-lg"
                    >
                      {pos.map((p: any) => <option key={p.po_number} value={p.po_number}>{p.po_number} ({formatINR(p.total_amount || 0)})</option>)}
                    </select>
                  ) : (
                    <input required value={grnForm.po_reference} onChange={(e) => setGrnForm({ ...grnForm, po_reference: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="PO-2026-001" />
                  )}
                </div>
                <div>
                  <label className="block font-bold mb-1">Received Date *</label>
                  <input required type="date" value={grnForm.received_date} onChange={(e) => setGrnForm({ ...grnForm, received_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Delivery Challan #</label>
                  <input value={grnForm.delivery_challan_no} onChange={(e) => setGrnForm({ ...grnForm, delivery_challan_no: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="DC-2026-001" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Inspection Status</label>
                  <select value={grnForm.inspection_status} onChange={(e) => setGrnForm({ ...grnForm, inspection_status: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="Accepted">Accepted</option>
                    <option value="Partial Rejection">Partial Rejection</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Item Description *</label>
                <input required value={grnForm.item_description} onChange={(e) => setGrnForm({ ...grnForm, item_description: e.target.value })} className="w-full px-3 py-2 border rounded-lg" />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><label className="block font-bold mb-1">Ordered Qty *</label><input required type="number" min={1} step="any" value={grnForm.quantity_ordered} onChange={(e) => setGrnForm({ ...grnForm, quantity_ordered: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                <div><label className="block font-bold mb-1">Received Qty *</label><input required type="number" min={0} step="any" value={grnForm.quantity_received} onChange={(e) => setGrnForm({ ...grnForm, quantity_received: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                <div><label className="block font-bold mb-1">Accepted Qty *</label><input required type="number" min={0} step="any" value={grnForm.quantity_accepted} onChange={(e) => setGrnForm({ ...grnForm, quantity_accepted: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-teal-600 text-white rounded-lg text-xs font-bold">{busy ? 'Logging...' : 'Log GRN'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Submit AP Bill */}
      {modal === 'bill' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSubmitBill} className="bg-white rounded-2xl shadow-2xl border max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Submit Vendor AP Bill ({vendor.vendor_code || vendorCode})</h3>
              <button type="button" onClick={() => setModal(null)} aria-label="Close AP bill modal"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              {modalError && <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">{modalError}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div><label className="block font-bold mb-1">Bill Number *</label><input required value={billForm.bill_number} onChange={(e) => setBillForm({ ...billForm, bill_number: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="INV-VND-2026-09" /></div>
                <div><label className="block font-bold mb-1">Bill Date *</label><input required type="date" value={billForm.bill_date} onChange={(e) => setBillForm({ ...billForm, bill_date: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">PO Reference</label>
                  <select value={billForm.po_reference} onChange={(e) => setBillForm({ ...billForm, po_reference: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="">No PO / Direct Expense</option>
                    {pos.map((p: any) => <option key={p.po_number} value={p.po_number}>{p.po_number}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">GRN Reference</label>
                  <select value={billForm.grn_reference} onChange={(e) => setBillForm({ ...billForm, grn_reference: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="">None</option>
                    {grns.map((g: any) => <option key={g.grn_number} value={g.grn_number}>{g.grn_number} ({g.inspection_status})</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div><label className="block font-bold mb-1">Taxable (INR) *</label><input required type="number" min={1} step="any" value={billForm.taxable_amount} onChange={(e) => setBillForm({ ...billForm, taxable_amount: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                <div><label className="block font-bold mb-1">GST (INR)</label><input type="number" min={0} step="any" value={billForm.gst_amount} onChange={(e) => setBillForm({ ...billForm, gst_amount: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                <div>
                  <label className="block font-bold mb-1">TDS Section</label>
                  <select value={billForm.tds_section} onChange={(e) => setBillForm({ ...billForm, tds_section: e.target.value })} className="w-full px-3 py-2 border rounded-lg">
                    <option value="194J">194J (Prof/Tech)</option>
                    <option value="194C">194C (Contractor)</option>
                  </select>
                </div>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold">{busy ? 'Submitting...' : 'Submit Bill'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Submit e-RFX Bid */}
      {modal === 'rfx' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4" role="dialog" aria-modal="true">
          <form onSubmit={handleSubmitRfxBid} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Submit e-RFX Bid ({rfxForm.event_code})</h3>
              <button type="button" onClick={() => setModal(null)} aria-label="Close e-RFX modal"><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              {modalError && <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">{modalError}</div>}
              <div><label className="block font-bold mb-1">Commercial Quote (INR) *</label><input required type="number" min={1} step="any" value={rfxForm.commercial_quote_inr} onChange={(e) => setRfxForm({ ...rfxForm, commercial_quote_inr: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">SLA Guarantee (%)</label><input type="number" min={90} max={100} step="0.01" value={rfxForm.sla_guarantee_pct} onChange={(e) => setRfxForm({ ...rfxForm, sla_guarantee_pct: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Technical Proposal Notes</label><textarea rows={2} value={rfxForm.notes} onChange={(e) => setRfxForm({ ...rfxForm, notes: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-bold">{busy ? 'Submitting...' : 'Submit Bid'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default VendorPortalView;
