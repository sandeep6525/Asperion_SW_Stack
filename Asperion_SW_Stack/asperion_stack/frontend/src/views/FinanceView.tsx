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
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <i className="fa-solid fa-receipt text-emerald-600" /> Invoices Register (Accounts Receivable - AR)
            </h3>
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
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <i className="fa-solid fa-file-invoice text-rose-600" /> Vendor Bills &amp; TDS Control (Accounts Payable - AP)
            </h3>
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
            <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
              <i className="fa-solid fa-list-ol text-blue-600" /> Chart of Accounts (COA)
            </h3>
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
              try {
                if (modalType === 'cashflow') {
                  await axios.post('/api/v1/finance/cashflow-forecast', {
                    period_label: formData.period_label || 'Wk 1',
                    opening_balance: Number(formData.opening_balance || 0),
                    inflows: Number(formData.inflows || 0),
                    outflows: Number(formData.outflows || 0),
                    closing_balance: Number(formData.opening_balance || 0) + Number(formData.inflows || 0) - Number(formData.outflows || 0),
                  });
                } else if (modalType === 'ar_invoices') {
                  const taxable = Number(formData.taxable_value || 0);
                  const gst = Math.round(taxable * 0.18);
                  await axios.post('/api/v1/finance/invoices', {
                    customer_name: formData.customer_name || 'Client',
                    taxable_value: taxable,
                    cgst_amount: gst / 2,
                    sgst_amount: gst / 2,
                    total_invoice_value: taxable + gst,
                  });
                } else if (modalType === 'ap_bills') {
                  const taxable = Number(formData.taxable_amount || 0);
                  const tds = Math.round(taxable * 0.1);
                  await axios.post('/api/v1/finance/ap-bills', {
                    vendor_name: formData.vendor_name || 'Vendor',
                    taxable_amount: taxable,
                    tds_section: formData.tds_section || '194J',
                    tds_amount: tds,
                    net_payable: taxable - tds,
                  });
                } else if (modalType === 'coa') {
                  await axios.post('/api/v1/finance/chart-of-accounts', {
                    account_code: formData.account_code || '1001',
                    account_name: formData.account_name || 'New Account',
                    account_type: formData.account_type || 'Asset',
                    normal_balance: formData.normal_balance || 'Debit',
                  });
                }
                setModalType(null);
                setFormData({});
                loadData();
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
            {modalType === 'cashflow' && (
              <>
                <input required placeholder="Period Label (e.g. Wk 1)" value={formData.period_label || ''} onChange={(e) => setFormData({ ...formData, period_label: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                <input required type="number" placeholder="Opening Cash (INR)" value={formData.opening_balance || ''} onChange={(e) => setFormData({ ...formData, opening_balance: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                <input required type="number" placeholder="Inflows (INR)" value={formData.inflows || ''} onChange={(e) => setFormData({ ...formData, inflows: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                <input required type="number" placeholder="Outflows (INR)" value={formData.outflows || ''} onChange={(e) => setFormData({ ...formData, outflows: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </>
            )}
            {modalType === 'ar_invoices' && (
              <>
                <input required placeholder="Customer Name" value={formData.customer_name || ''} onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                <input required type="number" placeholder="Taxable Value (INR)" value={formData.taxable_value || ''} onChange={(e) => setFormData({ ...formData, taxable_value: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </>
            )}
            {modalType === 'ap_bills' && (
              <>
                <input required placeholder="Vendor Name" value={formData.vendor_name || ''} onChange={(e) => setFormData({ ...formData, vendor_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                <input required type="number" placeholder="Taxable Amount (INR)" value={formData.taxable_amount || ''} onChange={(e) => setFormData({ ...formData, taxable_amount: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                <input placeholder="TDS Section (e.g. 194J)" value={formData.tds_section || '194J'} onChange={(e) => setFormData({ ...formData, tds_section: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
              </>
            )}
            {modalType === 'coa' && (
              <>
                <input required placeholder="Account Code (e.g. 1010)" value={formData.account_code || ''} onChange={(e) => setFormData({ ...formData, account_code: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                <input required placeholder="Account Name" value={formData.account_name || ''} onChange={(e) => setFormData({ ...formData, account_name: e.target.value })} className="w-full border rounded-lg px-3 py-2" />
                <select value={formData.account_type || 'Asset'} onChange={(e) => setFormData({ ...formData, account_type: e.target.value })} className="w-full border rounded-lg px-3 py-2">
                  <option value="Asset">Asset</option>
                  <option value="Liability">Liability</option>
                  <option value="Equity">Equity</option>
                  <option value="Revenue">Revenue</option>
                  <option value="Expense">Expense</option>
                </select>
              </>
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
