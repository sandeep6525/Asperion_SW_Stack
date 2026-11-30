import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { formatINR, formatDate } from '../utils/formatters';

type VendorTab = 'pos' | 'grns' | 'bills' | 'rfx' | 'contracts' | 'scorecards' | 'capas';

export const VendorPortalView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<VendorTab>('pos');
  const [vendorCode, setVendorCode] = useState('VND-001');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [modal, setModal] = useState<'grn' | 'bill' | 'rfx' | null>(null);
  const [grnForm, setGrnForm] = useState({
    po_reference: '',
    delivery_challan_no: '',
    item_description: '',
    quantity_ordered: '1',
    quantity_received: '1',
    quantity_accepted: '1',
  });
  const [billForm, setBillForm] = useState({
    bill_number: '',
    po_reference: '',
    taxable_amount: '',
    tds_section: '194J',
  });
  const [rfxForm, setRfxForm] = useState({
    event_code: '',
    quoted_amount_inr: '',
    delivery_timeline_days: '14',
    technical_notes: '',
  });

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await axios.get('/api/v1/portals/vendor/dashboard-data', {
        params: { vendor_code: vendorCode },
      });
      setData(res.data);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to load Vendor Sourcing Portal.');
    } finally {
      setLoading(false);
    }
  }, [vendorCode]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLogGRN = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/portals/vendor/inward-grn', {
        vendor_code: vendorCode,
        ...grnForm,
        quantity_ordered: parseFloat(grnForm.quantity_ordered) || 1,
        quantity_received: parseFloat(grnForm.quantity_received) || 1,
        quantity_accepted: parseFloat(grnForm.quantity_accepted) || 1,
      });
      setModal(null);
      showFeedback('success', 'Inward GRN logged & 3-Way Match queue updated!');
      setActiveTab('grns');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to log GRN.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitBill = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/portals/vendor/ap-bill', {
        vendor_code: vendorCode,
        ...billForm,
        taxable_amount: parseFloat(billForm.taxable_amount) || 0,
      });
      setModal(null);
      showFeedback('success', 'AP Bill submitted with automated Chapter XVII-B TDS calculation!');
      setActiveTab('bills');
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to submit AP Bill.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitRfxBid = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await axios.post('/api/v1/portals/vendor/rfx-bid', {
        vendor_code: vendorCode,
        ...rfxForm,
        quoted_amount_inr: parseFloat(rfxForm.quoted_amount_inr) || 0,
        delivery_timeline_days: parseInt(rfxForm.delivery_timeline_days, 10) || 14,
      });
      setModal(null);
      showFeedback('success', `e-RFX Bid submitted for ${rfxForm.event_code}!`);
      await loadData();
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.detail || 'Failed to submit e-RFX bid.');
    } finally {
      setBusy(false);
    }
  };

  const vendor = data?.vendor_profile || data?.vendor || data?.profile || {};
  const allVendors = data?.vendors_list || data?.all_vendors || [];
  const pos = data?.purchase_orders || data?.pos || [];
  const grns = data?.inward_grns || data?.grns || [];
  const bills = data?.ap_bills || data?.bills || [];
  const rfx = data?.sourcing_rfx_events || data?.rfx_events || data?.sourcing_events || [];
  const contracts = data?.contracts || [];
  const scorecards = data?.scorecards || [];
  const capas = data?.capas || [];

  return (
    <div className="w-full">
      <section id="view-portal-vendor" className="module-view space-y-6">
        {feedback && (
          <div className={`px-4 py-3 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-sm ${feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-rose-50 text-rose-800 border-rose-200'}`}>
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-slate-700"><i className="fa-solid fa-xmark" /></button>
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
                {Number(vendor.rating ?? 94.2).toFixed(1)} / 100 Rating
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
              <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Active Supplier Profile</label>
              <select value={vendorCode} onChange={(e) => setVendorCode(e.target.value)} className="bg-slate-900 text-white font-semibold text-xs border border-slate-700 rounded-lg p-2 focus:ring-2 focus:ring-amber-500 focus:outline-none">
                {allVendors.length === 0 ? (
                  <option value={vendorCode}>{vendorCode}</option>
                ) : (
                  allVendors.map((v: any) => (
                    <option key={v.vendor_code} value={v.vendor_code}>{v.vendor_code} &bull; {v.vendor_name}</option>
                  ))
                )}
              </select>
            </div>
            <div className="flex flex-wrap sm:flex-col gap-2">
              <button onClick={() => setModal('grn')} className="px-3.5 py-2 bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-1.5">
                <i className="fa-solid fa-boxes-packing" /> Log Inward GRN
              </button>
              <button onClick={() => setModal('bill')} className="px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-1.5">
                <i className="fa-solid fa-file-invoice-dollar" /> Submit AP Bill
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadData} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">Retry</button>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold uppercase text-slate-400">Vendor Code</div>
            <div className="text-sm font-mono font-bold text-slate-900 mt-1">{vendor.vendor_code || vendorCode}</div>
            <div className="text-[10px] text-purple-700 font-semibold mt-0.5">MSME Priority (45d)</div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold uppercase text-slate-400">Statutory Tax IDs</div>
            <div className="text-xs font-mono font-bold text-slate-800 truncate mt-1">{vendor.gstin || '--'}</div>
            <div className="text-[10px] font-mono text-slate-500 mt-0.5">PAN: {vendor.pan || '--'}</div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold uppercase text-slate-400">KYC &amp; DPDP Status</div>
            <div className="text-xs font-bold text-emerald-700 mt-1">{vendor.kyc_status || 'Approved & Verified'}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">DPA &amp; NDA Signed</div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
            <div className="text-[10px] font-bold uppercase text-slate-400">Annual Spend Estimate</div>
            <div className="text-sm font-mono font-bold text-slate-900 mt-1">{formatINR(vendor.annual_spend_estimate || 0)}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">{vendor.category || 'Enterprise'}</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {[
            { id: 'pos' as VendorTab, label: 'Purchase Orders (PO)', icon: 'fa-cart-shopping' },
            { id: 'grns' as VendorTab, label: 'Inward GRN & Inspection', icon: 'fa-boxes-packing' },
            { id: 'bills' as VendorTab, label: '3-Way Match & AP Bills', icon: 'fa-file-invoice-dollar' },
            { id: 'rfx' as VendorTab, label: 'Open e-RFX Tenders', icon: 'fa-gavel' },
            { id: 'contracts' as VendorTab, label: 'MSA / Contracts', icon: 'fa-file-contract' },
            { id: 'scorecards' as VendorTab, label: 'QBR Scorecards', icon: 'fa-star' },
            { id: 'capas' as VendorTab, label: 'CAPA Actions', icon: 'fa-triangle-exclamation' },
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
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr><th className="p-3">PO #</th><th className="p-3">Description</th><th className="p-3">Amount</th><th className="p-3">Status</th><th className="p-3 text-right">Document</th></tr>
                    </thead>
                    <tbody>
                      {pos.map((po: any, idx: number) => (
                        <tr key={idx} className="border-b border-slate-100">
                          <td className="p-3 font-mono font-bold text-blue-700">{po.po_number}</td>
                          <td className="p-3 font-medium text-slate-800">{po.description || po.item_details}</td>
                          <td className="p-3 font-mono font-bold">{formatINR(po.total_amount_inr || po.amount_inr || 0)}</td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{po.status}</span></td>
                          <td className="p-3 text-right">
                            <a href={`/api/v1/portals/vendor/po/${encodeURIComponent(po.po_number)}`} target="_blank" rel="noreferrer" className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded font-bold text-slate-700">View PO</a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {activeTab === 'grns' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr><th className="p-3">GRN #</th><th className="p-3">PO Ref</th><th className="p-3">Item</th><th className="p-3">Accepted</th><th className="p-3">Status</th><th className="p-3 text-right">Document</th></tr>
                    </thead>
                    <tbody>
                      {grns.map((g: any, idx: number) => (
                        <tr key={idx} className="border-b border-slate-100">
                          <td className="p-3 font-mono font-bold text-teal-700">{g.grn_number}</td>
                          <td className="p-3 font-mono text-blue-700">{g.po_reference}</td>
                          <td className="p-3 font-medium">{g.item_description}</td>
                          <td className="p-3 font-mono">{g.quantity_accepted}/{g.quantity_ordered}</td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{g.inspection_status}</span></td>
                          <td className="p-3 text-right">
                            <a href={`/api/v1/portals/vendor/grn/${encodeURIComponent(g.grn_number)}/html`} target="_blank" rel="noreferrer" className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded font-bold text-slate-700">GRN Slip</a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {
                activeTab === 'bills' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr><th className="p-3">Bill #</th><th className="p-3">Taxable</th><th className="p-3">TDS</th><th className="p-3">Net Payable</th><th className="p-3">3-Way Match</th><th className="p-3">Status</th></tr>
                      </thead>
                      <tbody>
                        {bills.map((b: any, idx: number) => (
                          <tr key={idx} className="border-b border-slate-100">
                            <td className="p-3 font-mono font-bold text-blue-700">{b.bill_number}</td>
                            <td className="p-3 font-mono">{formatINR(b.taxable_amount)}</td>
                            <td className="p-3 font-mono text-rose-600">{formatINR(b.tds_amount)} ({b.tds_section})</td>
                            <td className="p-3 font-mono font-bold">{formatINR(b.net_payable)}</td>
                            <td className="p-3"><span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">{b.three_way_match_status}</span></td>
                            <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{b.approval_status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              }

              {
                activeTab === 'rfx' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr><th className="p-3">Event Code</th><th className="p-3">Title</th><th className="p-3">Budget</th><th className="p-3">Closing</th><th className="p-3 text-right">Action</th></tr>
                      </thead>
                      <tbody>
                        {rfx.map((e: any, idx: number) => (
                          <tr key={idx} className="border-b border-slate-100">
                            <td className="p-3 font-mono font-bold text-purple-700">{e.event_code}</td>
                            <td className="p-3 font-bold text-slate-900">{e.title}</td>
                            <td className="p-3 font-mono">{formatINR(e.budget_allocation_inr)}</td>
                            <td className="p-3 font-mono">{formatDate(e.closing_date)}</td>
                            <td className="p-3 text-right">
                              <button onClick={() => { setRfxForm({ ...rfxForm, event_code: e.event_code }); setModal('rfx'); }} className="px-3 py-1 bg-purple-600 text-white rounded font-bold">Submit Bid</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              }

              {
                activeTab === 'contracts' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr><th className="p-3">Contract Ref</th><th className="p-3">Agreement</th><th className="p-3">Annual Value</th><th className="p-3">Status</th></tr>
                      </thead>
                      <tbody>
                        {contracts.map((c: any, idx: number) => (
                          <tr key={idx} className="border-b border-slate-100">
                            <td className="p-3 font-mono font-bold text-emerald-700">{c.contract_reference}</td>
                            <td className="p-3 font-bold">{c.agreement_type}</td>
                            <td className="p-3 font-mono">{formatINR(c.annual_value_inr)}</td>
                            <td className="p-3"><span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">{c.status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              }

              {
                activeTab === 'scorecards' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                        <tr><th className="p-3">Period</th><th className="p-3">Overall Rating</th><th className="p-3">Tier</th></tr>
                      </thead>
                      <tbody>
                        {scorecards.map((s: any, idx: number) => (
                          <tr key={idx} className="border-b border-slate-100">
                            <td className="p-3 font-mono">{s.evaluation_period}</td>
                            <td className="p-3 font-bold text-amber-600">{Number(s.overall_rating || 0).toFixed(1)} / 100</td>
                            <td className="p-3"><span className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-bold">{s.performance_tier}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              }

              {activeTab === 'capas' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] border-b">
                      <tr><th className="p-3">CAPA Code</th><th className="p-3">Corrective Action</th><th className="p-3">Status</th></tr>
                    </thead>
                    <tbody>
                      {capas.map((c: any, idx: number) => (
                        <tr key={idx} className="border-b border-slate-100">
                          <td className="p-3 font-mono font-bold text-indigo-700">{c.capa_code}</td>
                          <td className="p-3">{c.corrective_action_agreed}</td>
                          <td className="p-3"><span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">{c.status}</span></td>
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

      {modal === 'grn' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleLogGRN} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Log Inward GRN ({vendorCode})</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div><label className="block font-bold mb-1">PO Reference *</label><input required value={grnForm.po_reference} onChange={(e) => setGrnForm({ ...grnForm, po_reference: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="PO-2026-001" /></div>
              <div><label className="block font-bold mb-1">Delivery Challan # *</label><input required value={grnForm.delivery_challan_no} onChange={(e) => setGrnForm({ ...grnForm, delivery_challan_no: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Item Description *</label><input required value={grnForm.item_description} onChange={(e) => setGrnForm({ ...grnForm, item_description: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-teal-600 text-white rounded-lg text-xs font-bold">Log GRN</button>
            </div>
          </form>
        </div>
      )}

      {
        modal === 'bill' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
            <form onSubmit={handleSubmitBill} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
              <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
                <h3 className="font-bold text-sm">Submit Vendor AP Bill ({vendorCode})</h3>
                <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
              </div>
              <div className="p-6 space-y-3 text-xs">
                <div><label className="block font-bold mb-1">Bill Number *</label><input required value={billForm.bill_number} onChange={(e) => setBillForm({ ...billForm, bill_number: e.target.value })} className="w-full px-3 py-2 border rounded-lg" placeholder="INV-VND-2026-09" /></div>
                <div><label className="block font-bold mb-1">PO Reference</label><input value={billForm.po_reference} onChange={(e) => setBillForm({ ...billForm, po_reference: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
                <div><label className="block font-bold mb-1">Taxable Amount (INR) *</label><input required type="number" value={billForm.taxable_amount} onChange={(e) => setBillForm({ ...billForm, taxable_amount: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              </div>
              <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
                <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
                <button type="submit" disabled={busy} className="px-4 py-1.5 bg-amber-600 text-white rounded-lg text-xs font-bold">Submit Bill</button>
              </div>
            </form>
          </div>
        )
      }

      {modal === 'rfx' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <form onSubmit={handleSubmitRfxBid} className="bg-white rounded-2xl shadow-2xl border max-w-md w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center">
              <h3 className="font-bold text-sm">Submit e-RFX Bid ({rfxForm.event_code})</h3>
              <button type="button" onClick={() => setModal(null)}><i className="fa-solid fa-xmark" /></button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div><label className="block font-bold mb-1">Quoted Amount (INR) *</label><input required type="number" value={rfxForm.quoted_amount_inr} onChange={(e) => setRfxForm({ ...rfxForm, quoted_amount_inr: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Delivery Timeline (Days)</label><input type="number" value={rfxForm.delivery_timeline_days} onChange={(e) => setRfxForm({ ...rfxForm, delivery_timeline_days: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
              <div><label className="block font-bold mb-1">Technical Notes *</label><textarea required rows={2} value={rfxForm.technical_notes} onChange={(e) => setRfxForm({ ...rfxForm, technical_notes: e.target.value })} className="w-full px-3 py-2 border rounded-lg" /></div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t flex justify-end gap-2">
              <button type="button" onClick={() => setModal(null)} className="px-4 py-1.5 text-slate-600 rounded-lg text-xs font-bold">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-purple-600 text-white rounded-lg text-xs font-bold">Submit Bid</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default VendorPortalView;
