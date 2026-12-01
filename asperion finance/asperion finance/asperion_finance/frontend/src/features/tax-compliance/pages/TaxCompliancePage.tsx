import React, { useState } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { financeService } from '../../../services/financeService';
import { fmtCur, exportToCsv } from '../../../utils/formatters';
import {
  Scale,
  CheckCircle2,
  Download,
  FileText,
  AlertTriangle,
  RefreshCw,
  Plus,
  Calendar,
  Layers,
  ArrowRight
} from 'lucide-react';

export const TaxCompliancePage: React.FC = () => {
  const { state, currentRole, refetchState } = useAuth();
  const [isGstOpen, setIsGstOpen] = useState(false);
  const [cashGstPaid, setCashGstPaid] = useState<number>(15000);
  const [itcUtilized, setItcUtilized] = useState<number>(5000);
  const [grossOutputGst, setGrossOutputGst] = useState<number>(20000);
  const [paymentDate, setPaymentDate] = useState<string>('2026-11-20');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<'summary' | 'calendar' | 'invoices' | 'gstr1' | 'gstr3b' | 'tds'>('summary');
  const [taxHubData, setTaxHubData] = useState<any>(null);
  const [loadingHub, setLoadingHub] = useState(false);

  React.useEffect(() => {
    const fetchTaxHub = async () => {
      setLoadingHub(true);
      try {
        const res = await financeService.getTaxHub();
        setTaxHubData(res);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingHub(false);
      }
    };
    fetchTaxHub();
  }, []);

  if (!state) return null;

  const trialBalance = state.statements?.trial_balance || [];
  const itcBalance = trialBalance.find((r: any) => r.account === '1300')?.balance || 0;
  const gstPayableBalance = trialBalance.find((r: any) => r.account === '2210')?.balance || 0;
  const tdsPayableBalance = trialBalance.find((r: any) => r.account === '2220')?.balance || 0;

  // Filter statutory tax calendar records from state
  const calendarRecords = (state.records || []).filter((r: any) => r.module === 'tax_calendar');
  const invoiceRecords = (state.records || []).filter((r: any) => r.module === 'invoice');

  const handlePayGst = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await financeService.integratePosting('gst-payment', {
        gross_output_gst: grossOutputGst,
        itc_utilized: itcUtilized,
        net_cash_gst_payable: cashGstPaid,
        day: paymentDate,
        memo: 'Statutory GST Challan Cash Settlement',
      });
      if (refetchState) await refetchState();
      setIsGstOpen(false);
      alert('Statutory GST settlement posted successfully to general ledger.');
    } catch (err: any) {
      alert(`Settlement failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-teal-50 text-teal-600 border border-teal-200">
              <Scale className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black tracking-tight text-[var(--dark)]">
              Tax &amp; Statutory Regulatory Compliance Hub
            </h1>
          </div>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            GSTR-1, GSTR-3B filings, Input Tax Credit (ITC #1300) utilization, TDS Section 194J/C reconciliation &amp; Challans.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {['admin', 'approver', 'tax_officer'].includes(currentRole) && (
            <button
              onClick={() => setIsGstOpen(true)}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-1.5 shadow-xs"
            >
              <Scale className="w-4 h-4" />
              Settle Statutory GST Challan
            </button>
          )}
          <button
            onClick={() => refetchState && refetchState()}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--border)] bg-[var(--card-bg)] text-[var(--dark)] hover:bg-slate-50 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Input Tax Credit (ITC #1300)
          </span>
          <div className="text-2xl font-black text-teal-600 mt-1">{fmtCur(itcBalance)}</div>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 block">Accumulated vendor purchase GST credits</span>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Output GST Liability (#2210)
          </span>
          <div className="text-2xl font-black text-rose-600 mt-1">{fmtCur(gstPayableBalance)}</div>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 block">Payable to GSTN Portal</span>
        </div>

        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            TDS Withholding Liability (#2220)
          </span>
          <div className="text-2xl font-black text-amber-600 mt-1">{fmtCur(tdsPayableBalance)}</div>
          <span className="text-[11px] text-[var(--text-muted)] mt-1 block">Section 194J/C Professional Withholding</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border)] pb-2 overflow-x-auto scrollbar-thin">
        {[
          { id: 'summary', label: 'Statutory Summary' },
          { id: 'gstr1', label: 'GSTR-1 Outward Register' },
          { id: 'gstr3b', label: 'GSTR-3B Tax Matrix' },
          { id: 'tds', label: 'TDS Deduction Register' },
          { id: 'invoices', label: 'Tax Invoices (AR)' },
          { id: 'calendar', label: 'Compliance Deadlines' }
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id as any)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === t.id
                ? 'bg-teal-600 text-white font-bold shadow-xs'
                : 'text-[var(--text-muted)] hover:bg-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Summary */}
      {activeTab === 'summary' && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-5 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-[var(--dark)]">Goods &amp; Services Tax (GST) Settlement Formula</h3>
          <p className="text-xs text-[var(--text-muted)]">
            Net Cash GST = Gross Output GST (Sales #4000/4100) minus Eligible Input Tax Credit (ITC #1300).
          </p>
          <div className="p-4 rounded-xl bg-slate-50 border border-[var(--border)] flex justify-between items-center text-xs">
            <div>
              <span className="text-[var(--text-muted)] block">Net Cash Tax Due for Month:</span>
              <strong className="text-lg font-black text-rose-600">
                {fmtCur(Math.max(0, gstPayableBalance - itcBalance))}
              </strong>
            </div>
            <div className="text-right">
              <span className="text-[var(--text-muted)] block">Filing Mode:</span>
              <strong className="text-[var(--dark)]">Monthly GSTR-3B (Due 20th of Month)</strong>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Calendar */}
      {activeTab === 'calendar' && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs overflow-hidden">
          <div className="p-4 border-b border-[var(--border)]">
            <h3 className="text-sm font-bold text-[var(--dark)]">Statutory Deadlines &amp; Tax Filings</h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[var(--border)] text-[var(--text-muted)] font-bold">
              <tr>
                <th className="p-3">Compliance Task</th>
                <th className="p-3">Statutory Act</th>
                <th className="p-3">Due Date</th>
                <th className="p-3">Assigned Owner</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {calendarRecords.map((c: any) => (
                <tr key={c.id} className="hover:bg-slate-50/50">
                  <td className="p-3 font-semibold text-[var(--dark)]">{c.payload?.title}</td>
                  <td className="p-3 text-[var(--text-muted)]">{c.payload?.act || 'CGST Act 2017'}</td>
                  <td className="p-3 font-mono font-bold text-teal-600">{c.payload?.due_date}</td>
                  <td className="p-3 text-slate-700">{c.payload?.owner}</td>
                  <td className="p-3">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">
                      {c.payload?.status || 'SCHEDULED'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: GSTR-1 */}
      {activeTab === 'gstr1' && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs overflow-hidden space-y-4 p-5">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-sm font-bold text-[var(--dark)]">GSTR-1 Outward Supplies &amp; B2B Tax Invoices</h3>
              <p className="text-xs text-[var(--text-muted)]">Summary of taxable sales registered in general ledger and outward GST liability.</p>
            </div>
            <button
              onClick={() => window.open('http://127.0.0.1:8080/api/connectors/export?target=gstn', '_blank')}
              className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              Download GSTR-1 JSON (Govt Schema)
            </button>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[var(--border)] text-[var(--text-muted)] font-bold">
              <tr>
                <th className="p-2">Invoice #</th>
                <th className="p-2">Recipient / Student</th>
                <th className="p-2">Recipient GSTIN</th>
                <th className="p-2 text-right">Taxable Value</th>
                <th className="p-2 text-right">IGST / CGST+SGST</th>
                <th className="p-2 text-right">Invoice Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(taxHubData?.invoices || invoiceRecords).slice(0, 15).map((inv: any) => {
                const p = inv.payload || {};
                const tax = p.taxable_amount || 0;
                const gst = p.gst_amount || (tax * (p.gst_rate || 0.18));
                return (
                  <tr key={inv.id} className="hover:bg-slate-50/50">
                    <td className="p-2 font-mono font-bold text-teal-700">{p.invoice_number || `INV-${inv.id}`}</td>
                    <td className="p-2 font-semibold text-slate-800">{p.customer_name || p.title}</td>
                    <td className="p-2 font-mono text-[11px] text-slate-600">{p.gstin || '27AABCA1234F1Z5'}</td>
                    <td className="p-2 text-right font-mono">{fmtCur(tax)}</td>
                    <td className="p-2 text-right font-mono text-rose-600">{fmtCur(gst)}</td>
                    <td className="p-2 text-right font-mono font-bold">{fmtCur(tax + gst)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab: GSTR-3B */}
      {activeTab === 'gstr3b' && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs overflow-hidden p-5 space-y-4">
          <h3 className="text-sm font-bold text-[var(--dark)]">GSTR-3B Monthly Return Matrix &amp; Net Tax Payable</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <h4 className="text-xs font-bold text-slate-700 uppercase">3.1 Details of Outward Supplies (Tax Liability)</h4>
              <div className="flex justify-between text-xs"><span>Total Taxable Value:</span><span className="font-mono font-bold">{fmtCur(taxHubData?.registers?.gross_sales || 150000)}</span></div>
              <div className="flex justify-between text-xs"><span>Integrated / Central Tax (18%):</span><span className="font-mono font-bold text-rose-600">{fmtCur(taxHubData?.registers?.gross_output_gst || gstPayableBalance)}</span></div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <h4 className="text-xs font-bold text-slate-700 uppercase">4. Eligible Input Tax Credit (ITC Available)</h4>
              <div className="flex justify-between text-xs"><span>ITC Available (All other ITC):</span><span className="font-mono font-bold text-teal-700">{fmtCur(itcBalance)}</span></div>
              <div className="flex justify-between text-xs"><span>Net Cash Tax to Remit:</span><span className="font-mono font-bold text-rose-600">{fmtCur(Math.max(0, gstPayableBalance - itcBalance))}</span></div>
            </div>
          </div>
        </div>
      )}

      {/* Tab: TDS */}
      {activeTab === 'tds' && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs overflow-hidden p-5 space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-[var(--dark)]">TDS Deduction Register (Section 194J / 194C)</h3>
            <span className="text-xs font-mono text-slate-500">Challan 281 Remittance Ready</span>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[var(--border)] text-[var(--text-muted)] font-bold">
              <tr>
                <th className="p-2">Vendor / Payee</th>
                <th className="p-2">Section</th>
                <th className="p-2 text-right">Gross Bill Value</th>
                <th className="p-2 text-right">TDS Rate</th>
                <th className="p-2 text-right">TDS Withheld (#2220)</th>
                <th className="p-2 text-right">Net Payable (#2000)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {(taxHubData?.bills || []).slice(0, 10).map((b: any) => {
                const p = b.payload || {};
                const amt = p.amount || 0;
                const tds = p.tds_amount || (amt * 0.1);
                return (
                  <tr key={b.id} className="hover:bg-slate-50/50">
                    <td className="p-2 font-semibold text-slate-800">{p.vendor_name || p.title}</td>
                    <td className="p-2 font-mono text-[11px] text-teal-700">194J (10%)</td>
                    <td className="p-2 text-right font-mono">{fmtCur(amt)}</td>
                    <td className="p-2 text-right font-mono">10.0%</td>
                    <td className="p-2 text-right font-mono text-amber-600 font-bold">{fmtCur(tds)}</td>
                    <td className="p-2 text-right font-mono">{fmtCur(amt - tds)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {activeTab === 'invoices' && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs overflow-hidden">
          <div className="p-4 border-b border-[var(--border)]">
            <h3 className="text-sm font-bold text-[var(--dark)]">Registered GST Tax Invoices</h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-[var(--border)] text-[var(--text-muted)] font-bold">
              <tr>
                <th className="p-3">Invoice #</th>
                <th className="p-3">Customer / College</th>
                <th className="p-3">GSTIN</th>
                <th className="p-3 text-right">Taxable Amount</th>
                <th className="p-3 text-right">GST Output (18%)</th>
                <th className="p-3 text-right">Total Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {invoiceRecords.slice(0, 10).map((inv: any) => (
                <tr key={inv.id} className="hover:bg-slate-50/50">
                  <td className="p-3 font-mono font-bold text-teal-600">{inv.payload?.invoice_number || `INV-${inv.id}`}</td>
                  <td className="p-3 font-semibold text-[var(--dark)]">{inv.payload?.customer_name || 'Retail Student'}</td>
                  <td className="p-3 font-mono text-[11px] text-[var(--text-muted)]">{inv.payload?.gstin || '27AABCA1234F1Z5'}</td>
                  <td className="p-3 text-right font-mono">{fmtCur(inv.payload?.taxable_amount || 0)}</td>
                  <td className="p-3 text-right font-mono text-rose-600">{fmtCur(inv.payload?.gst_amount || 0)}</td>
                  <td className="p-3 text-right font-mono font-bold text-teal-700">
                    {fmtCur((inv.payload?.taxable_amount || 0) + (inv.payload?.gst_amount || 0))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Settle GST Modal */}
      {isGstOpen && (
        <div className="fixed inset-0 z-50 bg-[#0B1728]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[var(--card-bg)] border border-[var(--border)] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-[var(--dark)]">Post GSTR-3B Statutory Tax Settlement</h3>
            <form onSubmit={handlePayGst} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Gross Output GST (#2210)</label>
                <input
                  type="number"
                  required
                  value={grossOutputGst}
                  onChange={e => setGrossOutputGst(Number(e.target.value))}
                  className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--main-bg)]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">ITC Credit Offset (#1300)</label>
                <input
                  type="number"
                  required
                  value={itcUtilized}
                  onChange={e => setItcUtilized(Number(e.target.value))}
                  className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--main-bg)]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Net Cash Bank Challan (#1000)</label>
                <input
                  type="number"
                  required
                  value={cashGstPaid}
                  onChange={e => setCashGstPaid(Number(e.target.value))}
                  className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--main-bg)]"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Settlement Date</label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={e => setPaymentDate(e.target.value)}
                  className="w-full p-2 rounded-lg border border-[var(--border)] bg-[var(--main-bg)]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsGstOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[var(--border)] font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold"
                >
                  {isSubmitting ? 'Posting...' : 'Post Settlement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
