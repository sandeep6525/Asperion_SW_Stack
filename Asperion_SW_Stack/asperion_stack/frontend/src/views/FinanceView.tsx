import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { formatINR, formatDate } from '../utils/formatters';

interface Invoice {
  id: number;
  invoice_number: string;
  customer_name: string;
  invoice_date: string;
  taxable_value: number;
  total_tax: number;
  total_invoice_value: number;
  status: string;
}

interface APBill {
  id: number;
  bill_number: string;
  vendor_name: string;
  taxable_amount: number;
  tds_amount: number;
  tds_section: string;
  net_payable: number;
  three_way_match_status: string;
  approval_status: string;
}

interface CashflowWeek {
  week_label: string;
  opening_cash: number;
  inflows: number;
  payroll_outflow: number;
  vendor_outflow: number;
  statutory_tax_outflow: number;
  closing_cash: number;
}

interface CashflowForecast {
  estimated_runway_months: number;
  closing_cash_13wk_inr: number;
  weeks: CashflowWeek[];
}

interface ChartOfAccount {
  id: number;
  account_code: string;
  account_name: string;
  account_group: string;
  normal_balance: string;
  cost_center: string;
}

type FinanceTab = 'cashflow' | 'ar_invoices' | 'ap_bills' | 'coa';

export const FinanceView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<FinanceTab>('cashflow');
  const [modalType, setModalType] = useState<FinanceTab | null>(null);
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [apBills, setApBills] = useState<APBill[]>([]);
  const [coa, setCoa] = useState<ChartOfAccount[]>([]);
  const [cashflow, setCashflow] = useState<CashflowForecast | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [invRes, billRes, coaRes, cfRes] = await Promise.all([
        axios.get<Invoice[]>('/api/v1/finance/invoices'),
        axios.get<APBill[]>('/api/v1/finance/ap-bills'),
        axios.get<ChartOfAccount[]>('/api/v1/finance/chart-of-accounts'),
        axios.get<CashflowForecast>('/api/v1/finance/13-week-forecast'),
      ]);
      setInvoices(Array.isArray(invRes.data) ? invRes.data : []);
      setApBills(Array.isArray(billRes.data) ? billRes.data : []);
      setCoa(Array.isArray(coaRes.data) ? coaRes.data : []);
      setCashflow(cfRes.data || null);
    } catch (err: any) {
      console.error('Error loading finance:', err);
      setError(err?.response?.data?.detail || 'Failed to load Finance, Tax & AP/AR data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="w-full">
      <section id="view-finance" className="module-view space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Finance, Invoicing, Tax &amp; AP/AR</h2>
            <p className="text-sm text-slate-500">
              Accounts Receivable (GST bifurcated), Accounts Payable (with TDS deduction), 13-Week Cashflow, and Chart of Accounts.
            </p>
          </div>
          <button
            onClick={loadData}
            disabled={loading}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5"
          >
            <i className={`fa-solid fa-rotate ${loading ? 'fa-spin' : ''}`} /> Refresh Ledger
          </button>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between">
            <span>
              <i className="fa-solid fa-triangle-exclamation mr-2" />
              {error}
            </span>
            <button onClick={loadData} className="px-3 py-1 bg-rose-600 text-white rounded-lg font-bold">
              Retry
            </button>
          </div>
        )}

        {/* Finance, Tax & AP/AR Menu Bar */}
        <div className="bg-white p-2 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'cashflow' as FinanceTab, label: '1. 13-Week Cash Flow', icon: 'fa-chart-line' },
              { id: 'ar_invoices' as FinanceTab, label: `2. Invoices / AR (${invoices.length})`, icon: 'fa-receipt' },
              { id: 'ap_bills' as FinanceTab, label: `3. Vendor Bills & TDS (${apBills.length})`, icon: 'fa-file-invoice' },
              { id: 'coa' as FinanceTab, label: `4. Chart of Accounts (${coa.length})`, icon: 'fa-list-ol' },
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

        {/* 13-Week Cashflow Forecast Widget */}
        {activeTab === 'cashflow' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-4">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <i className="fa-solid fa-chart-line text-blue-600" /> 13-Week Direct Cash Flow Forecast
            </h3>
            <div className="flex gap-4 text-xs font-semibold">
              <span className="text-slate-500">
                Closing Cash:{' '}
                <strong className="text-emerald-700 font-bold">
                  {cashflow ? formatINR(cashflow.closing_cash_13wk_inr) : '-'}
                </strong>
              </span>
              <span className="text-slate-500">
                Estimated Runway:{' '}
                <strong className="text-blue-700 font-bold">
                  {cashflow ? `${cashflow.estimated_runway_months} Months` : '-'}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => { setFormData({}); setModalType('cashflow'); }}
                className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm"
              >
                + Add Forecast
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[11px] border-b">
                <tr>
                  <th className="p-2.5">Forecast Period</th>
                  <th className="p-2.5 text-right">Opening Cash</th>
                  <th className="p-2.5 text-right">Inflows (Collections)</th>
                  <th className="p-2.5 text-right">Payroll Outflow</th>
                  <th className="p-2.5 text-right">Vendor Outflow</th>
                  <th className="p-2.5 text-right">Statutory Taxes</th>
                  <th className="p-2.5 text-right">Closing Cash</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-400">
                      Calculating 13-week cashflow forecast...
                    </td>
                  </tr>
                ) : !cashflow?.weeks || cashflow.weeks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-400">
                      No cashflow forecast periods available.
                    </td>
                  </tr>
                ) : (
                  cashflow.weeks.map((w) => (
                    <tr key={w.week_label} className="border-b border-slate-100 hover:bg-slate-50 text-xs">
                      <td className="p-2.5 font-semibold text-slate-800">{w.week_label}</td>
                      <td className="p-2.5 text-slate-600 text-right">{formatINR(w.opening_cash)}</td>
                      <td className="p-2.5 text-emerald-600 font-medium text-right">+{formatINR(w.inflows)}</td>
                      <td className="p-2.5 text-rose-600 text-right">-{formatINR(w.payroll_outflow)}</td>
                      <td className="p-2.5 text-rose-600 text-right">-{formatINR(w.vendor_outflow)}</td>
                      <td className="p-2.5 text-rose-600 text-right">-{formatINR(w.statutory_tax_outflow)}</td>
                      <td className="p-2.5 font-bold text-slate-900 text-right">{formatINR(w.closing_cash)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        )}

        <div className="grid grid-cols-1 gap-6">
          {/* Invoices Register */}
          {activeTab === 'ar_invoices' && (
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <i className="fa-solid fa-receipt text-emerald-600" /> Invoices Register (Accounts Receivable - AR)
              </h3>
              <button
                type="button"
                onClick={() => { setFormData({}); setModalType('ar_invoices'); }}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm"
              >
                + Create Invoice
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                  <tr>
                    <th className="p-3">Invoice No</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Date</th>
                    <th className="p-3">Taxable Value</th>
                    <th className="p-3">GST Total</th>
                    <th className="p-3">Gross Total</th>
                    <th className="p-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-400 text-xs">
                        Loading AR invoices...
                      </td>
                    </tr>
                  ) : invoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-400 text-xs">
                        No invoices recorded.
                      </td>
                    </tr>
                  ) : (
                    invoices.map((i) => (
                      <tr key={i.id || i.invoice_number} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="p-3 font-mono text-xs text-blue-700 font-semibold">{i.invoice_number}</td>
                        <td className="p-3 font-medium text-slate-800">{i.customer_name}</td>
                        <td className="p-3 text-slate-500">{formatDate(i.invoice_date)}</td>
                        <td className="p-3 text-slate-600">{formatINR(i.taxable_value)}</td>
                        <td className="p-3 text-slate-600">{formatINR(i.total_tax)} (18%)</td>
                        <td className="p-3 font-semibold text-slate-900">{formatINR(i.total_invoice_value)}</td>
                        <td className="p-3">
                          <span
                            className={`px-2 py-1 text-xs rounded font-medium ${i.status === 'Paid' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                              }`}
                          >
                            {i.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          )}

          {/* Vendor Bills & TDS Control */}
          {activeTab === 'ap_bills' && (
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <i className="fa-solid fa-file-invoice text-rose-600" /> Vendor Bills &amp; TDS Control (Accounts Payable - AP)
              </h3>
              <button
                type="button"
                onClick={() => { setFormData({}); setModalType('ap_bills'); }}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-sm"
              >
                + Create Vendor Bill
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                  <tr>
                    <th className="p-3">Bill No</th>
                    <th className="p-3">Vendor</th>
                    <th className="p-3">Taxable Amount</th>
                    <th className="p-3">TDS Deducted</th>
                    <th className="p-3">Net Payable</th>
                    <th className="p-3">3-Way Match</th>
                    <th className="p-3">Approval</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-400 text-xs">
                        Loading AP vendor bills...
                      </td>
                    </tr>
                  ) : apBills.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-400 text-xs">
                        No AP vendor bills found.
                      </td>
                    </tr>
                  ) : (
                    apBills.map((b) => (
                      <tr key={b.id || b.bill_number} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="p-3 font-mono text-xs text-blue-700 font-semibold">{b.bill_number}</td>
                        <td className="p-3 font-medium text-slate-800">{b.vendor_name}</td>
                        <td className="p-3 text-slate-600">{formatINR(b.taxable_amount)}</td>
                        <td className="p-3 text-rose-600 font-medium">
                          {formatINR(b.tds_amount)} ({b.tds_section})
                        </td>
                        <td className="p-3 font-semibold text-slate-900">{formatINR(b.net_payable)}</td>
                        <td className="p-3">
                          <span className="px-2 py-1 text-xs rounded bg-blue-50 text-blue-700 font-semibold">
                            {b.three_way_match_status}
                          </span>
                        </td>
                        <td className="p-3">
                          <span className="px-2 py-1 text-xs rounded bg-emerald-50 text-emerald-700 font-medium">
                            {b.approval_status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          )}

          {/* Chart of Accounts */}
          {activeTab === 'coa' && (
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <i className="fa-solid fa-list-ol text-blue-600" /> Chart of Accounts (COA)
              </h3>
              <button
                type="button"
                onClick={() => { setFormData({}); setModalType('coa'); }}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold shadow-sm"
              >
                + Add Account
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600 uppercase text-xs border-b">
                  <tr>
                    <th className="p-3">Account Code</th>
                    <th className="p-3">Account Name</th>
                    <th className="p-3">Group</th>
                    <th className="p-3">Normal Balance</th>
                    <th className="p-3">Cost Center</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400 text-xs">
                        Loading Chart of Accounts...
                      </td>
                    </tr>
                  ) : coa.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400 text-xs">
                        No Chart of Accounts entries found.
                      </td>
                    </tr>
                  ) : (
                    coa.map((a) => (
                      <tr key={a.id || a.account_code} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="p-3 font-mono text-xs text-blue-700 font-semibold">{a.account_code}</td>
                        <td className="p-3 font-medium text-slate-800">{a.account_name}</td>
                        <td className="p-3">
                          <span className="px-2 py-1 text-xs rounded bg-slate-100 text-slate-700">{a.account_group}</span>
                        </td>
                        <td className="p-3 text-slate-600">{a.normal_balance}</td>
                        <td className="p-3 text-slate-500">{a.cost_center}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          )}
        </div>
      </section>

      {modalType && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              setFormError(null);
              try {
                if (modalType === 'cashflow') {
                  await axios.post('/api/v1/finance/cashflow-forecast', {
                    period_label: formData.period_label || 'Wk 1',
                    opening_balance: Number(formData.opening_balance || 0),
                    customer_collections: Number(formData.customer_collections || 0),
                    other_inflows: Number(formData.other_inflows || 0),
                    payroll_payout: Number(formData.payroll_payout || 0),
                    vendor_payments: Number(formData.vendor_payments || 0),
                    tax_statutory_payout: Number(formData.tax_statutory_payout || 0),
                    capex_admin: Number(formData.capex_admin || 0),
                    runway_months: Number(formData.runway_months || 12),
                  });
                } else if (modalType === 'ar_invoices') {
                  await axios.post('/api/v1/finance/invoices', {
                    customer_name: formData.customer_name || 'Client',
                    customer_gstin: formData.customer_gstin || undefined,
                    invoice_date: formData.invoice_date,
                    due_date: formData.due_date,
                    taxable_value: Number(formData.taxable_value || 0),
                    gst_rate: Number(formData.gst_rate || 18) / 100,
                    is_interstate: formData.is_interstate === 'true',
                    project_ref: formData.project_ref || undefined,
                    payment_terms: formData.payment_terms || 'Net 30 Days',
                    status: formData.status || 'Issued',
                  });
                } else if (modalType === 'ap_bills') {
                  await axios.post('/api/v1/finance/ap-bills', {
                    bill_number: formData.bill_number,
                    vendor_name: formData.vendor_name,
                    bill_date: formData.bill_date,
                    due_date: formData.due_date,
                    taxable_amount: Number(formData.taxable_amount || 0),
                    gst_amount: Number(formData.gst_amount || 0),
                    tds_section: formData.tds_section || '194J',
                    expense_category: formData.expense_category || 'Cloud Hosting / SaaS',
                    po_reference: formData.po_reference || undefined,
                    grn_reference: formData.grn_reference || undefined,
                  });
                } else if (modalType === 'coa') {
                  await axios.post('/api/v1/finance/chart-of-accounts', {
                    account_code: formData.account_code,
                    account_name: formData.account_name,
                    account_group: formData.account_group || 'Asset',
                    normal_balance: formData.normal_balance || 'Debit',
                    cost_center: formData.cost_center || 'Corporate',
                    is_active: formData.is_active !== 'false',
                    notes: formData.notes || '',
                  });
                }
                setModalType(null);
                setFormData({});
                loadData();
              } catch (err: any) {
                setFormError(err?.response?.data?.detail || 'Failed to save record. Please check all required fields.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-3 shadow-2xl text-xs"
          >
            <h3 className="font-bold text-slate-900 text-sm">
              {modalType === 'cashflow' && 'Add Cash Flow Forecast Period'}
              {modalType === 'ar_invoices' && 'Create AR Invoice'}
              {modalType === 'ap_bills' && 'Add Vendor Bill'}
              {modalType === 'coa' && 'Add Chart of Accounts Entry'}
            </h3>
            {formError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3 py-2 rounded-lg text-xs">
                {formError}
              </div>
            )}
            {modalType === 'cashflow' && (
              <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Forecast Period / Week *</label>
                  <input required placeholder="e.g. Wk 1 (15 Dec)" value={formData.period_label || ''} onChange={(e) => setFormData({ ...formData, period_label: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Opening Cash (INR) *</label>
                    <input required type="number" min={0} step="0.01" value={formData.opening_balance || ''} onChange={(e) => setFormData({ ...formData, opening_balance: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Customer Collections *</label>
                    <input required type="number" min={0} step="0.01" value={formData.customer_collections || ''} onChange={(e) => setFormData({ ...formData, customer_collections: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Other Inflows</label>
                    <input type="number" min={0} step="0.01" value={formData.other_inflows || ''} onChange={(e) => setFormData({ ...formData, other_inflows: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Payroll Outflow</label>
                    <input type="number" min={0} step="0.01" value={formData.payroll_payout || ''} onChange={(e) => setFormData({ ...formData, payroll_payout: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Vendor Outflow</label>
                    <input type="number" min={0} step="0.01" value={formData.vendor_payments || ''} onChange={(e) => setFormData({ ...formData, vendor_payments: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Statutory Taxes</label>
                    <input type="number" min={0} step="0.01" value={formData.tax_statutory_payout || ''} onChange={(e) => setFormData({ ...formData, tax_statutory_payout: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Capex / Admin Outflow</label>
                    <input type="number" min={0} step="0.01" value={formData.capex_admin || ''} onChange={(e) => setFormData({ ...formData, capex_admin: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex justify-between items-center">
                  <span className="font-bold text-slate-600">Preview Closing Cash:</span>
                  <strong className="text-emerald-700">
                    {formatINR(
                      Number(formData.opening_balance || 0) +
                        Number(formData.customer_collections || 0) +
                        Number(formData.other_inflows || 0) -
                        (Number(formData.payroll_payout || 0) +
                          Number(formData.vendor_payments || 0) +
                          Number(formData.tax_statutory_payout || 0) +
                          Number(formData.capex_admin || 0))
                    )}
                  </strong>
                </div>
              </div>
            )}
            {modalType === 'ar_invoices' && (
              <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Invoice Number</label>
                    <input readOnly value={formData.invoice_number || 'Auto-generated'} className="w-full border rounded-lg px-3 py-2 bg-slate-50 text-slate-500 font-mono" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Payment Status</label>
                    <select value={formData.status || 'Unpaid'} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="Unpaid">Unpaid</option>
                      <option value="Partially Paid">Partially Paid</option>
                      <option value="Paid">Paid</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Customer Name *</label>
                    <input required placeholder="e.g. Acme FinTech Pvt Ltd" value={formData.customer_name || ''} onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Customer GSTIN</label>
                    <input placeholder="e.g. 29AABCA1234D1Z5" value={formData.customer_gstin || ''} onChange={(e) => setFormData({ ...formData, customer_gstin: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">GST Supply Type</label>
                    <select value={formData.is_interstate || 'false'} onChange={(e) => setFormData({ ...formData, is_interstate: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="false">Intrastate (CGST + SGST)</option>
                      <option value="true">Interstate (IGST)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Payment Terms</label>
                    <select value={formData.payment_terms || 'Net 30 Days'} onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="Net 15 Days">Net 15 Days</option>
                      <option value="Net 30 Days">Net 30 Days</option>
                      <option value="Net 45 Days">Net 45 Days</option>
                      <option value="Due on Receipt">Due on Receipt</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Invoice Date *</label>
                    <input type="date" required value={formData.invoice_date || ''} onChange={(e) => setFormData({ ...formData, invoice_date: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Due Date *</label>
                    <input type="date" required value={formData.due_date || ''} onChange={(e) => setFormData({ ...formData, due_date: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Taxable Value (INR) *</label>
                    <input required type="number" min={0} value={formData.taxable_value || ''} onChange={(e) => setFormData({ ...formData, taxable_value: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">GST Rate (%)</label>
                    <select value={formData.gst_rate || '18'} onChange={(e) => setFormData({ ...formData, gst_rate: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="0">0%</option>
                      <option value="5">5%</option>
                      <option value="12">12%</option>
                      <option value="18">18%</option>
                      <option value="28">28%</option>
                    </select>
                  </div>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex justify-between items-center">
                  <span className="font-bold text-slate-600">Gross Total (incl. GST):</span>
                  <strong className="text-emerald-700">
                    {formatINR(Number(formData.taxable_value || 0) * (1 + Number(formData.gst_rate || 18) / 100))}
                  </strong>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Description / Notes</label>
                  <textarea rows={2} placeholder="Line item description..." value={formData.description || ''} onChange={(e) => setFormData({ ...formData, description: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </div>
            )}
            {modalType === 'ap_bills' && (
              <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Bill Number *</label>
                    <input required placeholder="e.g. BILL-2026-001" value={formData.bill_number || ''} onChange={(e) => setFormData({ ...formData, bill_number: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Payment Status</label>
                    <select value={formData.status || 'Pending'} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="Pending">Pending</option>
                      <option value="Approved">Approved</option>
                      <option value="Paid">Paid</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Vendor Name *</label>
                  <input required placeholder="e.g. AWS India Pvt Ltd" value={formData.vendor_name || ''} onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Bill Date *</label>
                    <input type="date" required value={formData.bill_date || ''} onChange={(e) => setFormData({ ...formData, bill_date: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Due Date *</label>
                    <input type="date" required value={formData.due_date || ''} onChange={(e) => setFormData({ ...formData, due_date: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Taxable (INR) *</label>
                    <input required type="number" min={0} step="0.01" value={formData.taxable_amount || ''} onChange={(e) => setFormData({ ...formData, taxable_amount: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">GST Amount (INR) *</label>
                    <input required type="number" min={0} step="0.01" value={formData.gst_amount || ''} onChange={(e) => setFormData({ ...formData, gst_amount: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">TDS Section</label>
                    <select value={formData.tds_section || '194J'} onChange={(e) => setFormData({ ...formData, tds_section: e.target.value })} className="w-full border rounded-lg px-2 py-2 bg-white">
                      <option value="194J">194J (10%)</option>
                      <option value="194C">194C (2%)</option>
                      <option value="194I">194I (10%)</option>
                      <option value="194H">194H (5%)</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">PO Reference</label>
                    <input placeholder="e.g. ADT/PO/2026/001" value={formData.po_reference || ''} onChange={(e) => setFormData({ ...formData, po_reference: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Expense Category</label>
                    <input placeholder="Cloud Hosting / SaaS" value={formData.expense_category || ''} onChange={(e) => setFormData({ ...formData, expense_category: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 flex justify-between items-center">
                  <span className="font-bold text-slate-600">Preview Net Payable (Taxable + GST - TDS):</span>
                  <strong className="text-rose-700">
                    {formatINR(
                      Number(formData.taxable_amount || 0) +
                        Number(formData.gst_amount || 0) -
                        Number(formData.taxable_amount || 0) * ((formData.tds_section === '194C' ? 2 : formData.tds_section === '194H' ? 5 : 10) / 100)
                    )}
                  </strong>
                </div>
              </div>
            )}
            {modalType === 'coa' && (
              <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Account Code *</label>
                    <input required placeholder="e.g. 1010" value={formData.account_code || ''} onChange={(e) => setFormData({ ...formData, account_code: e.target.value })} className="w-full border rounded-lg px-3 py-2 font-mono" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Normal Balance *</label>
                    <select value={formData.normal_balance || 'Debit'} onChange={(e) => setFormData({ ...formData, normal_balance: e.target.value })} className="w-full border rounded-lg px-3 py-2 bg-white">
                      <option value="Debit">Debit</option>
                      <option value="Credit">Credit</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Account Name *</label>
                  <input required placeholder="e.g. HDFC Current Account" value={formData.account_name || ''} onChange={(e) => setFormData({ ...formData, account_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Account Group *</label>
                    <select value={formData.account_group || 'Asset'} onChange={(e) => setFormData({ ...formData, account_group: e.target.value })} className="w-full border rounded-lg px-2 py-2 bg-white">
                      <option value="Asset">Asset</option>
                      <option value="Liability">Liability</option>
                      <option value="Equity">Equity</option>
                      <option value="Revenue">Revenue</option>
                      <option value="Expense">Expense</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Cost Center</label>
                    <input placeholder="Corporate" value={formData.cost_center || ''} onChange={(e) => setFormData({ ...formData, cost_center: e.target.value })} className="w-full border rounded-lg px-2 py-2" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Status</label>
                    <select value={formData.is_active || 'true'} onChange={(e) => setFormData({ ...formData, is_active: e.target.value })} className="w-full border rounded-lg px-2 py-2 bg-white">
                      <option value="true">Active</option>
                      <option value="false">Inactive</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Description / Notes</label>
                  <textarea rows={2} placeholder="Ledger account description..." value={formData.notes || ''} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalType(null)} className="px-3 py-1.5 border rounded-lg">Cancel</button>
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

export default FinanceView;
