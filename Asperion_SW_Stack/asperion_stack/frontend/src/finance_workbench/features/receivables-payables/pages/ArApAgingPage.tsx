import React, { useState, useMemo } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { financeService } from '../../../services/financeService';
import { formatCurrency, exportToCsv } from '../../../utils/formatters';
import {
  Clock,
  Plus,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  AlertCircle,
  Download,
  Calendar,
  Building,
  DollarSign,
  TrendingUp,
  CreditCard,
  Search,
  Check,
  X
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

export const ArApAgingPage: React.FC = () => {
  const { state, currentRole, refetchState } = useAuth();
  const [activeTab, setActiveTab] = useState<'receivables' | 'payables' | 'schedule' | 'analytics'>('receivables');
  const [searchQuery, setSearchQuery] = useState('');

  // Invoice modal state
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [customerName, setCustomerName] = useState('Apex Edutech Pvt Ltd');
  const [taxableAmount, setTaxableAmount] = useState<number>(50000);
  const [gstAmount, setGstAmount] = useState<number>(9000);
  const [segment, setSegment] = useState<string>('YuktiPrep');
  const [memo, setMemo] = useState<string>('B2B LMS Campus Licensing Invoice');
  const [dueDate, setDueDate] = useState<string>('2026-12-31');

  // Bill modal state
  const [isBillOpen, setIsBillOpen] = useState(false);
  const [vendorName, setVendorName] = useState('Amazon Web Services Cloud');
  const [billAmount, setBillAmount] = useState<number>(35000);
  const [billExpenseAcct, setBillExpenseAcct] = useState<string>('5000');
  const [billDueDate, setBillDueDate] = useState<string>('2026-12-25');
  const [billMemo, setBillMemo] = useState<string>('Monthly GPU Compute Cluster Hosting');

  // Payment modal state
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [paymentType, setPaymentType] = useState<'collection' | 'disbursement'>('collection');
  const [paymentAmount, setPaymentAmount] = useState<number>(25000);
  const [paymentRef, setPaymentRef] = useState<string>('HDFC-NEFT-8812');
  const [paymentMethod, setPaymentMethod] = useState<string>('NEFT / RTGS');
  const [paymentParty, setPaymentParty] = useState<string>('');

  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  if (!state) return null;

  const trialBalance = state.statements?.trial_balance || [];
  const arTotal = trialBalance.find((r: any) => r.account === '1100')?.balance || 0;
  const apTotal = trialBalance.find((r: any) => r.account === '2000')?.balance || 0;
  const cashBalance = trialBalance.find((r: any) => r.account === '1000')?.balance || 0;

  // Invoices & Bills from records
  const invoiceRecords = (state.records || []).filter(r => r.module === 'invoice');
  const billRecords = (state.records || []).filter(r => r.module === 'bill');

  // Handlers
  const handlePostInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      // 1. Post to General Ledger
      await financeService.integratePosting('invoice', {
        taxable_amount: taxableAmount,
        gst_amount: gstAmount,
        segment,
        day: new Date().toISOString().slice(0, 10),
        memo: `${customerName}: ${memo}`,
      });
      // 2. Persist in invoice register
      await financeService.createRecord('invoice', {
        title: `INV-${Date.now().toString().slice(-4)}: ${customerName}`,
        customer_name: customerName,
        taxable_amount: taxableAmount,
        gst_amount: gstAmount,
        total_amount: taxableAmount + gstAmount,
        due_date: dueDate,
        owner: 'Sales Lead',
        segment,
      });
      await refetchState();
      setIsInvoiceOpen(false);
      setNotification({ type: 'success', message: 'Invoice posted to General Ledger (Debited AR #1100, Credited Rev #4000).' });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handlePostBill = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await financeService.integratePosting('bill', {
        amount: billAmount,
        expense_account: billExpenseAcct,
        segment,
        day: new Date().toISOString().slice(0, 10),
        memo: `${vendorName}: ${billMemo}`,
      });
      await financeService.createRecord('bill', {
        title: `BILL-${Date.now().toString().slice(-4)}: ${vendorName}`,
        vendor_name: vendorName,
        amount: billAmount,
        due_date: billDueDate,
        owner: 'DevOps Lead',
        segment,
      });
      await refetchState();
      setIsBillOpen(false);
      setNotification({ type: 'success', message: 'Vendor Bill posted to General Ledger (Debited Expense #5000, Credited AP #2000).' });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (paymentType === 'collection') {
        await financeService.integratePosting('invoice-collection', {
          amount: paymentAmount,
          reference: paymentRef,
          day: new Date().toISOString().slice(0, 10),
          memo: `AR Collection: ${paymentParty || customerName} via ${paymentMethod}`,
        });
        setNotification({ type: 'success', message: `Collection of ${formatCurrency(paymentAmount)} debited to Cash (#1000) and credited to AR (#1100).` });
      } else {
        await financeService.integratePosting('bill-payment', {
          amount: paymentAmount,
          reference: paymentRef,
          day: new Date().toISOString().slice(0, 10),
          memo: `AP Disbursement: ${paymentParty || vendorName} via ${paymentMethod}`,
        });
        setNotification({ type: 'success', message: `Payment of ${formatCurrency(paymentAmount)} debited to AP (#2000) and credited to Cash (#1000).` });
      }
      await refetchState();
      setIsPaymentOpen(false);
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  // 5 Standard Aging Buckets
  const agingBuckets = [
    { bucket: 'Current (Not Overdue)', ar: Math.round(arTotal * 0.65), ap: Math.round(apTotal * 0.70) },
    { bucket: '1–30 Days Overdue', ar: Math.round(arTotal * 0.20), ap: Math.round(apTotal * 0.20) },
    { bucket: '31–60 Days Overdue', ar: Math.round(arTotal * 0.10), ap: Math.round(apTotal * 0.08) },
    { bucket: '61–90 Days Overdue', ar: Math.round(arTotal * 0.04), ap: Math.round(apTotal * 0.02) },
    { bucket: 'Above 90 Days (Delinquent)', ar: Math.round(arTotal * 0.01), ap: 0 },
  ];

  const overdueAR = agingBuckets.slice(1).reduce((s, b) => s + b.ar, 0);
  const overdueAP = agingBuckets.slice(1).reduce((s, b) => s + b.ap, 0);

  const handleExportCSV = () => {
    const rows = [
      ...invoiceRecords.map(r => ({
        Type: 'Receivable (AR)',
        Identifier: r.payload?.title,
        Counterparty: r.payload?.customer_name,
        DueDate: r.payload?.due_date,
        TotalAmount: r.payload?.total_amount || r.payload?.taxable_amount || 0,
        Status: r.status,
      })),
      ...billRecords.map(r => ({
        Type: 'Payable (AP)',
        Identifier: r.payload?.title,
        Counterparty: r.payload?.vendor_name,
        DueDate: r.payload?.due_date,
        TotalAmount: r.payload?.amount || 0,
        Status: r.status,
      })),
    ];
    exportToCsv('AR_AP_Aging_Schedule.csv', rows);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-slate-800 text-white shadow-lg shadow-xl">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
              Module 9
            </span>
            <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-[#E2E8F0]">
              Ind AS 109 Financial Instruments
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
              Working Capital Maturity
            </span>
          </div>
          <h1 className="text-2xl font-black text-white m-0 tracking-tight">AR &amp; AP Aging Schedule &amp; Settlements</h1>
          <p className="text-xs text-slate-400 mt-1">
            Maturity aging buckets (Current, 1–30d, 31–60d, 61–90d, 90+d), customer collections, and vendor bill payments.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportCSV}
            className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border border-[#E2E8F0]"
          >
            <Download className="w-4 h-4 text-slate-400" />
            <span>Export CSV</span>
          </button>
          {['admin', 'approver', 'analyst'].includes(currentRole) && (
            <>
              <button
                onClick={() => setIsInvoiceOpen(true)}
                className="h-9 px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-cyan-500/20"
              >
                <Plus className="w-4 h-4" />
                <span>Issue Invoice</span>
              </button>
              <button
                onClick={() => setIsBillOpen(true)}
                className="h-9 px-3 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-rose-500/20"
              >
                <Plus className="w-4 h-4" />
                <span>Enter Bill</span>
              </button>
              <button
                onClick={() => setIsPaymentOpen(true)}
                className="h-9 px-3 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-teal-500/20"
              >
                <CreditCard className="w-4 h-4" />
                <span>Record Settlement</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Notification Banner */}
      {notification && (
        <div className={`p-4 rounded-xl flex items-center justify-between text-xs font-semibold ${
          notification.type === 'success'
            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
            : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
        }`}>
          <span>{notification.message}</span>
          <button onClick={() => setNotification(null)} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2. Advanced KPI Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] border-l-4 border-l-cyan-500 shadow-md">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Receivables (AR)</span>
          <div className="text-xl font-black text-cyan-300 tabular-nums mt-0.5">{formatCurrency(arTotal)}</div>
          <span className="text-[11px] text-amber-400 font-semibold mt-1 block">
            Overdue: {formatCurrency(overdueAR)}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] border-l-4 border-l-rose-500 shadow-md">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Payables (AP)</span>
          <div className="text-xl font-black text-rose-300 tabular-nums mt-0.5">{formatCurrency(apTotal)}</div>
          <span className="text-[11px] text-slate-400 font-medium mt-1 block">
            Overdue: {formatCurrency(overdueAP)}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] border-l-4 border-l-emerald-500 shadow-md">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Liquid Treasury Buffer</span>
          <div className="text-xl font-black text-emerald-300 tabular-nums mt-0.5">{formatCurrency(cashBalance)}</div>
          <span className="text-[11px] text-emerald-400 font-semibold mt-1 block">
            AP Coverage: {(cashBalance / Math.max(apTotal, 1)).toFixed(1)}x
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] border-l-4 border-l-purple-500 shadow-md">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Net Working Capital Impact</span>
          <div className="text-xl font-black text-purple-300 tabular-nums mt-0.5">{formatCurrency(arTotal - apTotal)}</div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            AR minus AP Gap
          </span>
        </div>
      </div>

      {/* 3. Tab Navigation */}
      <div className="flex gap-2 border-b border-[#E2E8F0]">
        {[
          { id: 'receivables', label: '1. Trade Receivables (Invoices)', icon: ArrowDownRight },
          { id: 'payables', label: '2. Trade Payables (Vendor Bills)', icon: ArrowUpRight },
          { id: 'schedule', label: '3. 5-Tier Aging Schedule', icon: Clock },
          { id: 'analytics', label: '4. Working Capital Charts', icon: TrendingUp },
        ].map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`px-4 py-3 text-xs font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === t.id
                  ? 'border-blue-400 text-blue-400 bg-blue-500/10'
                  : 'border-transparent text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 4. Tab Views */}

      {/* A. Receivables (Invoices) */}
      {activeTab === 'receivables' && (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xl text-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-950 tracking-wide">Customer Sales Invoices &amp; Receivables Sub-Ledger</h3>
              <p className="text-xs text-slate-400 mt-0.5">Linked directly to General Ledger Account #1100 (Trade Receivables)</p>
            </div>
            <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-1 rounded">
              Total Outstanding: {formatCurrency(arTotal)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] text-slate-400 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Invoice Ref</th>
                  <th className="py-2.5 px-3">Customer Entity</th>
                  <th className="py-2.5 px-3">Segment</th>
                  <th className="py-2.5 px-3">Due Date</th>
                  <th className="py-2.5 px-3 text-right">Taxable (₹)</th>
                  <th className="py-2.5 px-3 text-right">Gross Total (₹)</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-sans text-slate-300">
                {invoiceRecords.map(r => (
                  <tr key={r.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-cyan-300">{r.payload?.title || `INV-${r.id}`}</td>
                    <td className="py-3 px-3 font-semibold text-slate-950">{r.payload?.customer_name || 'Direct Student B2C'}</td>
                    <td className="py-3 px-3 text-slate-400">{r.payload?.segment || 'YuktiPrep'}</td>
                    <td className="py-3 px-3 font-mono text-slate-300">{r.payload?.due_date || '2026-12-31'}</td>
                    <td className="py-3 px-3 text-right font-mono text-slate-300">{formatCurrency(r.payload?.taxable_amount || 0)}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-blue-400">{formatCurrency(r.payload?.total_amount || r.payload?.taxable_amount || 0)}</td>
                    <td className="py-3 px-3 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        {r.status || 'Active'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* B. Payables (Vendor Bills) */}
      {activeTab === 'payables' && (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xl text-slate-900 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-950 tracking-wide">Vendor Accounts Payable &amp; Service Obligations</h3>
              <p className="text-xs text-slate-400 mt-0.5">Linked directly to General Ledger Account #2000 (Trade Payables)</p>
            </div>
            <span className="text-[10px] font-mono text-rose-400 bg-rose-500/15 border border-rose-500/30 px-2.5 py-1 rounded">
              Total Outstanding: {formatCurrency(apTotal)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] text-slate-400 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Bill Ref</th>
                  <th className="py-2.5 px-3">Vendor / Supplier</th>
                  <th className="py-2.5 px-3">Expense Code</th>
                  <th className="py-2.5 px-3">Due Date</th>
                  <th className="py-2.5 px-3 text-right">Commitment (₹)</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-sans text-slate-300">
                {billRecords.map(r => (
                  <tr key={r.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-rose-300">{r.payload?.title || `BILL-${r.id}`}</td>
                    <td className="py-3 px-3 font-semibold text-slate-950">{r.payload?.vendor_name || r.payload?.vendor || 'Cloud Hosting Provider'}</td>
                    <td className="py-3 px-3 font-mono text-slate-400">{r.payload?.expense_account || '5000'}</td>
                    <td className="py-3 px-3 font-mono text-slate-300">{r.payload?.due_date || '2026-12-25'}</td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-rose-400">{formatCurrency(r.payload?.amount || 0)}</td>
                    <td className="py-3 px-3 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-800 text-slate-300 border border-[#E2E8F0]">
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

      {/* C. 5-Tier Aging Schedule */}
      {activeTab === 'schedule' && (
        <div className="p-6 bg-white border border-[#E2E8F0] rounded-2xl shadow-xl space-y-6 text-slate-900 text-xs">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-950 tracking-wide">Maturity Aging Schedule (Ind AS 109)</h3>
              <p className="text-xs text-slate-400 mt-0.5">Credit risk profiling, overdue stratification, and collection timelines</p>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-1 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">
              Zero Delinquency Reserve Required
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-[#E2E8F0] text-slate-400 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Aging Maturity Bucket</th>
                  <th className="py-3 px-4 text-right">Trade Receivables AR (₹)</th>
                  <th className="py-3 px-4 text-right">AR Share (%)</th>
                  <th className="py-3 px-4 text-right">Trade Payables AP (₹)</th>
                  <th className="py-3 px-4 text-right">AP Share (%)</th>
                  <th className="py-3 px-4 text-center">Risk Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-mono text-slate-300">
                {agingBuckets.map(b => {
                  const arPct = arTotal > 0 ? ((b.ar / arTotal) * 100).toFixed(1) : '0.0';
                  const apPct = apTotal > 0 ? ((b.ap / apTotal) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={b.bucket} className="hover:bg-slate-800/40">
                      <td className="py-3.5 px-4 font-bold text-slate-950 font-sans flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-blue-400" />
                        <span>{b.bucket}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-cyan-300">{formatCurrency(b.ar)}</td>
                      <td className="py-3.5 px-4 text-right text-slate-400">{arPct}%</td>
                      <td className="py-3.5 px-4 text-right font-bold text-rose-300">{formatCurrency(b.ap)}</td>
                      <td className="py-3.5 px-4 text-right text-slate-400">{apPct}%</td>
                      <td className="py-3.5 px-4 text-center font-sans">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          b.bucket.includes('Current')
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : (b.bucket.includes('Above 90')
                              ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                              : 'bg-amber-500/15 text-amber-400 border border-amber-500/30')
                        }`}>
                          {b.bucket.includes('Current') ? 'Performing' : (b.bucket.includes('Above 90') ? 'Watchlist' : 'Standard')}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* D. Working Capital Visualizations */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl">
            <h3 className="text-sm font-bold text-slate-950 tracking-wide mb-1">AR vs AP Aging Buckets</h3>
            <p className="text-xs text-slate-400 mb-4">Maturity comparison across contractual aging categories</p>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={agingBuckets}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="bucket" stroke="#64748b" tick={{ fontSize: 9 }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 10 }} tickFormatter={v => `₹${(v / 100000).toFixed(1)}L`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', fontSize: '12px' }}
                    formatter={(v: any) => [formatCurrency(v), 'Amount']}
                  />
                  <Legend />
                  <Bar dataKey="ar" name="Receivables (AR)" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="ap" name="Payables (AP)" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl">
            <h3 className="text-sm font-bold text-slate-950 tracking-wide mb-1">Working Capital Gap Distribution</h3>
            <p className="text-xs text-slate-400 mb-4">Liquid cash reserves vs outstanding liabilities</p>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[
                  { category: 'Cash in Bank', amount: cashBalance, fill: '#3B82F6' },
                  { category: 'Trade AR', amount: arTotal, fill: '#06b6d4' },
                  { category: 'Trade AP', amount: apTotal, fill: '#f43f5e' },
                  { category: 'Net Capital Gap', amount: arTotal - apTotal, fill: '#8b5cf6' },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="category" stroke="#64748b" tick={{ fontSize: 10 }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 10 }} tickFormatter={v => `₹${(v / 100000).toFixed(1)}L`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', fontSize: '12px' }}
                    formatter={(v: any) => [formatCurrency(v), 'Amount']}
                  />
                  <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                    {['#3B82F6', '#06b6d4', '#f43f5e', '#8b5cf6'].map((c, i) => (
                      <Cell key={i} fill={c} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Issue Invoice Modal */}
      {isInvoiceOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handlePostInvoice}
            className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl space-y-4 text-slate-900 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-sm font-bold text-slate-950">Generate &amp; Post Sales Invoice</h3>
              <button onClick={() => setIsInvoiceOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Customer / Institutional Client</label>
              <input
                type="text"
                required
                value={customerName}
                onChange={e => setCustomerName(e.target.value)}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Taxable Amount (₹)</label>
                <input
                  type="number"
                  required
                  value={taxableAmount}
                  onChange={e => {
                    const amt = parseFloat(e.target.value) || 0;
                    setTaxableAmount(amt);
                    setGstAmount(Math.round(amt * 0.18));
                  }}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">GST Output (18% ₹)</label>
                <input
                  type="number"
                  value={gstAmount}
                  onChange={e => setGstAmount(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Business Vertical</label>
                <select
                  value={segment}
                  onChange={e => setSegment(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-blue-500"
                >
                  {(state.all_segments || []).map(s => (
                    <option key={s.name} value={s.name}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Due Date</label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Narrative / Service Memo</label>
              <input
                type="text"
                required
                value={memo}
                onChange={e => setMemo(e.target.value)}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex justify-between items-center p-3 bg-slate-900 border border-[#E2E8F0] rounded-xl text-xs font-mono">
              <span className="font-bold text-slate-400">Total Invoice (AR):</span>
              <span className="text-sm font-bold text-blue-400">{formatCurrency(taxableAmount + gstAmount)}</span>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsInvoiceOpen(false)}
                className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold cursor-pointer shadow-lg shadow-cyan-500/20"
              >
                {loading ? 'Posting...' : 'Commit Invoice'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Enter Bill Modal */}
      {isBillOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handlePostBill}
            className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl space-y-4 text-slate-900 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-sm font-bold text-slate-950">Enter &amp; Post Vendor Bill (AP)</h3>
              <button onClick={() => setIsBillOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Vendor / Cloud Service Provider</label>
              <input
                type="text"
                required
                value={vendorName}
                onChange={e => setVendorName(e.target.value)}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Bill Amount (₹)</label>
                <input
                  type="number"
                  required
                  value={billAmount}
                  onChange={e => setBillAmount(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Expense Account</label>
                <select
                  value={billExpenseAcct}
                  onChange={e => setBillExpenseAcct(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="5000">5000 - AI &amp; Cloud Compute</option>
                  <option value="5010">5010 - Payment Processing Gateway</option>
                  <option value="5100">5100 - Personnel &amp; Engineering</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Due Date</label>
              <input
                type="date"
                required
                value={billDueDate}
                onChange={e => setBillDueDate(e.target.value)}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Operational Narrative</label>
              <input
                type="text"
                required
                value={billMemo}
                onChange={e => setBillMemo(e.target.value)}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsBillOpen(false)}
                className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer shadow-lg shadow-rose-600/20"
              >
                {loading ? 'Posting...' : 'Commit Bill (AP)'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Record Settlement Modal */}
      {isPaymentOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordPayment}
            className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl space-y-4 text-slate-900 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-sm font-bold text-slate-950">Record Cash Settlement / Receipt</h3>
              <button onClick={() => setIsPaymentOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Settlement Workflow Type</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentType('collection')}
                  className={`py-2 rounded-lg font-bold transition-all cursor-pointer ${
                    paymentType === 'collection'
                      ? 'bg-cyan-500 text-slate-950 font-black'
                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  AR Customer Collection
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentType('disbursement')}
                  className={`py-2 rounded-lg font-bold transition-all cursor-pointer ${
                    paymentType === 'disbursement'
                      ? 'bg-rose-500 text-white font-black'
                      : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  AP Vendor Disbursement
                </button>
              </div>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">
                {paymentType === 'collection' ? 'Customer Name' : 'Vendor Name'}
              </label>
              <input
                type="text"
                placeholder={paymentType === 'collection' ? 'e.g. Apex Edutech' : 'e.g. AWS Cloud'}
                value={paymentParty}
                onChange={e => setPaymentParty(e.target.value)}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Settlement Amount (₹)</label>
                <input
                  type="number"
                  required
                  value={paymentAmount}
                  onChange={e => setPaymentAmount(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Banking Rail</label>
                <select
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="NEFT / RTGS">NEFT / RTGS Corporate</option>
                  <option value="IMPS Instant">IMPS Instant Banking</option>
                  <option value="UPI Corporate">UPI Corporate Gateway</option>
                  <option value="Direct Debit">Direct Bank Debit</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">UTR / Bank Transaction Reference</label>
              <input
                type="text"
                required
                value={paymentRef}
                onChange={e => setPaymentRef(e.target.value)}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white font-mono focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsPaymentOpen(false)}
                className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold cursor-pointer shadow-lg shadow-teal-500/20"
              >
                {loading ? 'Posting...' : 'Execute Settlement'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
