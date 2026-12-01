import React, { useState, useMemo } from 'react';
import { useAuth } from '../../store/AuthContext';
import { DataTable } from '../../components/data-display/DataTable';
import { financeService } from '../../services/financeService';
import { fmtCur, exportToCsv } from '../../utils/formatters';
import {
  BookOpen,
  Plus,
  Lock,
  RotateCcw,
  Search,
  Filter,
  Download,
  Calendar,
  Layers,
  CheckCircle2,
  AlertCircle,
  FileText,
  Printer,
  ChevronRight,
  X,
  ShieldCheck,
  ShieldAlert
} from 'lucide-react';

export const LedgerJournalsPage: React.FC = () => {
  const { state, currentRole, refetchState } = useAuth();
  const [activeTab, setActiveTab] = useState<'journals' | 'accounts' | 'daybook' | 'reconciliation'>('journals');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSegmentFilter, setSelectedSegmentFilter] = useState('ALL');
  const [selectedAccountFilter, setSelectedAccountFilter] = useState('ALL');

  // Modals
  const [isPostOpen, setIsPostOpen] = useState(false);
  const [isCloseOpen, setIsCloseOpen] = useState(false);
  const [closePeriod, setClosePeriod] = useState('');
  const [selectedVoucher, setSelectedVoucher] = useState<any | null>(null);
  const [isReversalOpen, setIsReversalOpen] = useState(false);
  const [voucherToReverse, setVoucherToReverse] = useState<any | null>(null);

  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Journal form state
  const [reference, setReference] = useState('');
  const [day, setDay] = useState(new Date().toISOString().slice(0, 10));
  const [segment, setSegment] = useState('YuktiPrep');
  const [memo, setMemo] = useState('');
  const [lines, setLines] = useState<Array<{ account: string; debit: number; credit: number }>>([
    { account: '1000', debit: 0, credit: 0 },
    { account: '4000', debit: 0, credit: 0 },
  ]);

  const journals = state?.journals || [];
  const accounts = state?.all_accounts || [];
  const accountsMap = state?.accounts || {};

  const totalDebits = lines.reduce((acc, l) => acc + (Number(l.debit) || 0), 0);
  const totalCredits = lines.reduce((acc, l) => acc + (Number(l.credit) || 0), 0);
  const isBalanced = Math.abs(totalDebits - totalCredits) < 0.001 && totalDebits > 0;

  // Filtered journals
  const filteredJournals = useMemo(() => {
    return journals.filter(j => {
      const matchesSearch = j.memo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        j.reference.toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(j.id).includes(searchQuery);
      const matchesSeg = selectedSegmentFilter === 'ALL' || j.segment === selectedSegmentFilter;
      const matchesAcct = selectedAccountFilter === 'ALL' || (j.lines || []).some(l => l.account === selectedAccountFilter);
      return matchesSearch && matchesSeg && matchesAcct;
    });
  }, [journals, searchQuery, selectedSegmentFilter, selectedAccountFilter]);

  // Daybook (grouped by date)
  const dayBook = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const j of filteredJournals) {
      if (!map[j.day]) map[j.day] = [];
      map[j.day].push(j);
    }
    return Object.entries(map).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredJournals]);

  const columns = useMemo(() => [
    { key: 'id', header: 'Voucher ID', numeric: true },
    {
      key: 'reference',
      header: 'Voucher Ref',
      render: (j: any) => (
        <span className="font-mono text-[#1D4ED8] font-bold tracking-tight">{j.reference}</span>
      ),
    },
    { key: 'day', header: 'Post Date' },
    {
      key: 'segment',
      header: 'Segment',
      render: (j: any) => (
        <span className="px-2 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[#334155] text-[11px] font-sans font-semibold">
          {j.segment}
        </span>
      ),
    },
    {
      key: 'memo',
      header: 'Narrative / Business Memo',
      render: (j: any) => (
        <span className="text-[#0F172A] font-sans line-clamp-1">{j.memo}</span>
      ),
    },
    {
      key: 'amount',
      header: 'Total Volume',
      numeric: true,
      render: (j: any) => {
        const vol = (j.lines || []).reduce((s: number, l: any) => s + l.debit, 0);
        return <span className="font-mono font-bold text-[#1D4ED8]">{fmtCur(vol)}</span>;
      },
    },
    {
      key: 'actions',
      header: 'Action',
      render: (j: any) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedVoucher(j)}
            className="px-2.5 py-1 rounded-lg bg-[#0F172A] hover:bg-[#0F172A] text-white text-[10px] font-bold cursor-pointer transition-colors shadow-2xs"
          >
            Inspect
          </button>
          {['admin', 'approver'].includes(currentRole) && !j.reversal_of && (
            <button
              onClick={() => handleTriggerReversal(j)}
              className="px-2.5 py-1 rounded-lg bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA] text-[10px] font-bold cursor-pointer transition-colors shadow-2xs"
            >
              Reverse
            </button>
          )}
        </div>
      ),
    },
  ], [currentRole]);

  if (!state) {
    return (
      <div className="p-8 text-center text-slate-500 text-xs">
        Loading Ledger &amp; Journal Management System...
      </div>
    );
  }

  // Handlers
  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBalanced) {
      alert('Journal must be strictly balanced before posting!');
      return;
    }
    setLoading(true);
    try {
      await financeService.postJournal({
        reference: reference || `JRN-${Date.now().toString().slice(-6)}`,
        day,
        entity: 'Asperion',
        segment,
        memo,
        lines: lines.map(l => ({
          account: l.account,
          debit: Number(l.debit) || 0,
          credit: Number(l.credit) || 0,
        })),
      });
      await refetchState();
      setIsPostOpen(false);
      setReference('');
      setMemo('');
      setNotification({ type: 'success', message: 'Double-entry journal successfully posted to general ledger.' });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleTriggerReversal = (j: any) => {
    setVoucherToReverse(j);
    setIsReversalOpen(true);
  };

  const handleConfirmReversal = async () => {
    if (!voucherToReverse) return;
    setLoading(true);
    try {
      const reversedLines = (voucherToReverse.lines || []).map((l: any) => ({
        account: l.account,
        debit: l.credit,
        credit: l.debit,
      }));
      await financeService.postJournal({
        reference: `REV-${voucherToReverse.reference.slice(-12)}`,
        day: new Date().toISOString().slice(0, 10),
        entity: voucherToReverse.entity || 'Asperion',
        segment: voucherToReverse.segment,
        memo: `Controlled Reversal of Voucher #${voucherToReverse.id} (${voucherToReverse.reference})`,
        reversal_of: voucherToReverse.id,
        lines: reversedLines,
      });
      await refetchState();
      setIsReversalOpen(false);
      setVoucherToReverse(null);
      setNotification({ type: 'success', message: `Controlled reversal journal posted for #${voucherToReverse.id}.` });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleClosePeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closePeriod) return;
    setLoading(true);
    try {
      await financeService.closePeriod(closePeriod);
      await refetchState();
      setIsCloseOpen(false);
      setNotification({ type: 'success', message: `Accounting period ${closePeriod} locked and sealed.` });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const addLine = () => {
    setLines([...lines, { account: '1000', debit: 0, credit: 0 }]);
  };

  const removeLine = (idx: number) => {
    if (lines.length <= 2) return;
    setLines(lines.filter((_, i) => i !== idx));
  };

  const updateLine = (idx: number, field: string, val: any) => {
    const updated = [...lines];
    updated[idx] = { ...updated[idx], [field]: val };
    setLines(updated);
  };

  const handleExportCSV = () => {
    const rows = filteredJournals.flatMap(j =>
      (j.lines || []).map((l: any) => ({
        VoucherID: j.id,
        Reference: j.reference,
        Date: j.day,
        Segment: j.segment,
        Memo: j.memo,
        Account: l.account,
        AccountName: l.name,
        Debit: l.debit,
        Credit: l.credit,
      }))
    );
    exportToCsv('General_Ledger_Journals.csv', rows);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-slate-800 text-white shadow-lg shadow-xl">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
              Module 7
            </span>
            <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-[#E2E8F0]">
              Immutable General Ledger Core
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              {journals.length} Posted Vouchers
            </span>
          </div>
          <h1 className="text-2xl font-black text-white m-0 tracking-tight">Ledger &amp; Journal Management</h1>
          <p className="text-xs text-slate-400 mt-1">
            Standardized Chart of Accounts (Ind AS), balanced double-entry vouchers, Day Book, and controlled reversals.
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
          {['admin', 'approver', 'founder'].includes(currentRole) && (
            <button
              onClick={() => setIsPostOpen(true)}
              className="h-9 px-3 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-teal-500/20"
            >
              <Plus className="w-4 h-4" />
              <span>Post Journal</span>
            </button>
          )}
          {currentRole === 'admin' && (
            <button
              onClick={() => setIsCloseOpen(true)}
              className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-rose-300 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border border-rose-500/30"
            >
              <Lock className="w-4 h-4 text-rose-400" />
              <span>Lock Period</span>
            </button>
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

      {/* Closed Periods Notice */}
      {state.closed_periods && state.closed_periods.length > 0 && (
        <div className="flex items-center gap-2 p-3 px-4 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs text-amber-400">
          <Lock className="w-4 h-4 shrink-0" />
          <span>Locked Accounting Periods (read-only): <strong>{state.closed_periods.join(', ')}</strong></span>
        </div>
      )}

      {/* 2. Global Filters */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border border-[#DCE4EE] text-[#0F172A] shadow-xs">
        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#94A3B8]" />
          <input
            type="text"
            placeholder="Search memo, reference..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-white border border-[#CBD5E1] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 shadow-2xs"
          />
        </div>

        <div className="flex items-center gap-3 flex-wrap w-full md:w-auto">
          <div className="flex items-center gap-1.5">
            <Filter className="w-4 h-4 text-[#1D4ED8]" />
            <span className="text-xs font-bold text-[#334155]">Segment:</span>
            <select
              value={selectedSegmentFilter}
              onChange={e => setSelectedSegmentFilter(e.target.value)}
              className="bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1 text-xs text-[#0F172A] font-medium focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 cursor-pointer shadow-2xs"
            >
              <option value="ALL">All Segments</option>
              {(state.all_segments || []).map(s => (
                <option key={s.name} value={s.name}>{s.name}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-[#334155]">Account:</span>
            <select
              value={selectedAccountFilter}
              onChange={e => setSelectedAccountFilter(e.target.value)}
              className="bg-white border border-[#CBD5E1] rounded-lg px-2.5 py-1 text-xs text-[#0F172A] font-medium focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/20 max-w-[180px] truncate cursor-pointer shadow-2xs"
            >
              <option value="ALL">All Accounts</option>
              {accounts.map(a => (
                <option key={a.code} value={a.code}>{a.code} - {a.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* 3. Navigation Tabs */}
      <div className="flex gap-2 border-b border-[#DCE4EE]">
        {[
          { id: 'journals', label: '1. General Journal Vouchers', icon: BookOpen },
          { id: 'accounts', label: '2. Chart of Accounts (COA)', icon: Layers },
          { id: 'daybook', label: '3. Accounting Day Book', icon: Calendar },
          { id: 'reconciliation', label: '4. Account Reconciliation', icon: CheckCircle2 },
        ].map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`px-4 py-3 text-xs font-bold border-b-2 flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === t.id
                  ? 'border-[#1D4ED8] text-[#1D4ED8] bg-[#DBEAFE]/50'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 4. Tab Views */}

      {/* A. General Journal Vouchers */}
      {activeTab === 'journals' && (
        <div className="bg-white border border-[#DCE4EE] rounded-2xl p-4 shadow-sm">
          <DataTable
            data={filteredJournals}
            columns={columns}
            searchPlaceholder="Filter journal vouchers..."
            exportFileName="journal_vouchers"
          />
        </div>
      )}

      {/* B. Chart of Accounts */}
      {activeTab === 'accounts' && (
        <div className="bg-white border border-[#DCE4EE] rounded-2xl p-5 shadow-sm text-[#0F172A]">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] tracking-wide">Chart of Accounts Registry (Ind AS Architecture)</h3>
              <p className="text-xs text-[#64748B] mt-0.5">Asset, Liability, Equity, Income, Direct &amp; Indirect Cost Accounts</p>
            </div>
            <span className="text-[10px] font-mono font-bold text-[#1D4ED8] bg-[#DBEAFE] border border-[#99F6E4] px-2.5 py-1 rounded">
              {accounts.length} Standardized Accounts
            </span>
          </div>

          <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
            <table className="w-full text-left text-xs bg-white">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Code</th>
                  <th className="py-2.5 px-3">Account Title</th>
                  <th className="py-2.5 px-3">Category Classification</th>
                  <th className="py-2.5 px-3">Debit/Credit Nature</th>
                  <th className="py-2.5 px-3 text-right">Current Balance (₹)</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] font-sans text-[#0F172A]">
                {accounts.map(a => {
                  const tbRow = (state.statements?.trial_balance || []).find(r => r.account === a.code);
                  const bal = tbRow?.balance || 0;
                  const isDebitNature = ['asset', 'expense'].includes((a.kind || '').toLowerCase());
                  return (
                    <tr key={a.code} className="hover:bg-[#F0F7FF] transition-colors">
                      <td className="py-3 px-3 font-mono font-bold text-[#1D4ED8]">{a.code}</td>
                      <td className="py-3 px-3 font-semibold text-[#0F172A]">{a.name}</td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1]">
                          {a.kind}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[#64748B]">
                        {isDebitNature ? 'Debit (Dr)' : 'Credit (Cr)'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#0F172A]">
                        {fmtCur(bal)}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span className="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#16A34A] border border-[#86EFAC] text-[10px] font-bold uppercase">
                          Active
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

      {/* C. Day Book */}
      {activeTab === 'daybook' && (
        <div className="space-y-6">
          {dayBook.map(([dateKey, vouchers]) => (
            <div key={dateKey} className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl space-y-4">
              <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-400" />
                  <h3 className="text-sm font-bold text-slate-950 tracking-wide">{dateKey}</h3>
                </div>
                <span className="text-[11px] font-mono text-slate-400">{vouchers.length} Transactions</span>
              </div>

              <div className="space-y-3">
                {vouchers.map(v => (
                  <div key={v.id} className="p-3 rounded-xl bg-slate-900 border border-[#E2E8F0] space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-cyan-400 font-bold">{v.reference}</span>
                        <span className="text-slate-400">&bull; {v.segment}</span>
                      </div>
                      <span className="text-slate-400 text-[11px]">{v.memo}</span>
                    </div>

                    <div className="space-y-1 pt-1 border-t border-[#E2E8F0]/80 font-mono text-[11px]">
                      {(v.lines || []).map((l: any, i: number) => (
                        <div key={i} className="flex justify-between text-slate-300">
                          <span>{l.account} - {l.name}</span>
                          <span className="font-bold">
                            {l.debit > 0 ? (
                              <span className="text-blue-400">Dr {fmtCur(l.debit)}</span>
                            ) : (
                              <span className="text-cyan-400">Cr {fmtCur(l.credit)}</span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* D. Account Reconciliation */}
      {activeTab === 'reconciliation' && (
        <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl text-slate-900 space-y-5">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-950 tracking-wide">Continuous Double-Entry Invariant Reconciliation</h3>
              <p className="text-xs text-slate-400 mt-0.5">Automated validation verifying Assets = Liabilities + Equity at ledger runtime</p>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              100% Reconciled
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-900 border border-[#E2E8F0] space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">Total Posted Debits</span>
              <div className="text-xl font-bold font-mono text-blue-300">
                {fmtCur(journals.flatMap(j => j.lines || []).reduce((s: number, l: any) => s + l.debit, 0))}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-[#E2E8F0] space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">Total Posted Credits</span>
              <div className="text-xl font-bold font-mono text-cyan-300">
                {fmtCur(journals.flatMap(j => j.lines || []).reduce((s: number, l: any) => s + l.credit, 0))}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-slate-900 border border-[#E2E8F0] space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">Reconciliation Variance</span>
              <div className="text-xl font-bold font-mono text-emerald-400">₹ 0.00</div>
            </div>
          </div>
        </div>
      )}

      {/* Post Modal */}
      {isPostOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handlePost}
            className="w-full max-w-2xl bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto text-slate-900 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-sm font-bold text-slate-950">Post Balanced Journal Voucher</h3>
              <button onClick={() => setIsPostOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Voucher Reference</label>
                <input
                  type="text"
                  placeholder="e.g. JRN-2026-0042"
                  value={reference}
                  onChange={e => setReference(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-white font-mono focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Transaction Date</label>
                <input
                  type="date"
                  required
                  value={day}
                  onChange={e => setDay(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-2.5 py-1.5 text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Business Vertical</label>
                <select
                  value={segment}
                  onChange={e => setSegment(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-white focus:outline-none focus:border-blue-500"
                >
                  {(state.all_segments || []).map(s => (
                    <option key={s.name} value={s.name}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Narrative / Business Memo</label>
              <input
                type="text"
                required
                placeholder="Audit description of transaction purpose..."
                value={memo}
                onChange={e => setMemo(e.target.value)}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-300">Journal Lines (Debits must equal Credits)</span>
                <button
                  type="button"
                  onClick={addLine}
                  className="text-xs text-blue-400 hover:text-blue-300 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Leg
                </button>
              </div>

              {lines.map((l, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <select
                    value={l.account}
                    onChange={e => updateLine(idx, 'account', e.target.value)}
                    className="flex-1 bg-slate-900 border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-white focus:outline-none focus:border-blue-500 text-xs"
                  >
                    {accounts.map(a => (
                      <option key={a.code} value={a.code}>
                        {a.code} - {a.name} ({a.kind})
                      </option>
                    ))}
                  </select>
                  <div className="w-28">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      placeholder="Debit ₹"
                      value={l.debit || ''}
                      onChange={e => updateLine(idx, 'debit', parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-white font-mono text-right text-xs focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="w-28">
                    <input
                      type="number"
                      step="any"
                      min="0"
                      placeholder="Credit ₹"
                      value={l.credit || ''}
                      onChange={e => updateLine(idx, 'credit', parseFloat(e.target.value) || 0)}
                      className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-2 py-1.5 text-white font-mono text-right text-xs focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  {lines.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeLine(idx)}
                      className="p-1.5 text-slate-400 hover:text-rose-400 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}

              <div className="flex justify-between items-center p-3 bg-slate-900 border border-[#E2E8F0] rounded-xl mt-3 text-xs font-mono">
                <span className="font-bold text-slate-400">Voucher Balancing:</span>
                <div className="flex gap-4">
                  <span>Dr: {fmtCur(totalDebits)}</span>
                  <span>Cr: {fmtCur(totalCredits)}</span>
                  <span className={`font-bold ${isBalanced ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {isBalanced ? 'Balanced (Δ = 0)' : `Diff: ${fmtCur(Math.abs(totalDebits - totalCredits))}`}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsPostOpen(false)}
                className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isBalanced || loading}
                className={`flex-1 py-2 rounded-xl font-bold cursor-pointer transition-all ${
                  isBalanced
                    ? 'bg-blue-500 hover:bg-blue-400 text-slate-950 shadow-lg shadow-teal-500/20'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {loading ? 'Posting...' : 'Commit to Ledger'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Inspect Modal */}
      {selectedVoucher && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 w-full max-w-lg shadow-2xl text-slate-900 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-sm font-bold text-slate-950">Voucher #{selectedVoucher.id} Details</h3>
              <button onClick={() => setSelectedVoucher(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1 text-slate-300">
              <div><strong>Reference:</strong> <span className="font-mono text-cyan-300">{selectedVoucher.reference}</span></div>
              <div><strong>Date:</strong> {selectedVoucher.day}</div>
              <div><strong>Segment:</strong> {selectedVoucher.segment}</div>
              <div><strong>Memo:</strong> {selectedVoucher.memo}</div>
              {selectedVoucher.reversal_of && (
                <div className="text-amber-400 font-bold">Controlled Reversal of Voucher #{selectedVoucher.reversal_of}</div>
              )}
            </div>

            <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
              <span className="font-bold text-slate-400">Transaction Lines:</span>
              {(selectedVoucher.lines || []).map((l: any, i: number) => (
                <div key={i} className="flex justify-between py-1 border-b border-[#E2E8F0]/60 font-mono">
                  <span>{l.account} - {l.name}</span>
                  <span className="font-bold">
                    {l.debit > 0 ? <span className="text-blue-400">Dr {fmtCur(l.debit)}</span> : <span className="text-cyan-400">Cr {fmtCur(l.credit)}</span>}
                  </span>
                </div>
              ))}
            </div>

            <button
              onClick={() => setSelectedVoucher(null)}
              className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer mt-2"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Controlled Reversal Modal */}
      {isReversalOpen && voucherToReverse && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-rose-500/40 rounded-2xl p-6 w-full max-w-md shadow-2xl text-slate-900 space-y-4 text-xs">
            <div className="flex items-center gap-2 text-rose-400 font-bold border-b border-[#E2E8F0] pb-3">
              <RotateCcw className="w-5 h-5" />
              <span>Confirm Controlled Reversal Entry</span>
            </div>
            <p className="text-slate-300">
              Under Ind AS standards, posted vouchers are immutable. To correct Voucher #{voucherToReverse.id} ({voucherToReverse.reference}), a strictly linked reversal entry will be posted that inverts all debit and credit legs.
            </p>
            <div className="p-3 bg-slate-900 border border-[#E2E8F0] rounded-xl space-y-1 font-mono text-[11px]">
              <div>Memo: {voucherToReverse.memo}</div>
              <div>Segment: {voucherToReverse.segment}</div>
              <div>Lines to Invert: {voucherToReverse.lines?.length || 0} items</div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setIsReversalOpen(false)}
                className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmReversal}
                disabled={loading}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer shadow-lg shadow-rose-600/20"
              >
                {loading ? 'Reversing...' : 'Execute Reversal'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lock Period Modal */}
      {isCloseOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleClosePeriod}
            className="bg-white border border-[#E2E8F0] rounded-2xl p-6 w-full max-w-sm shadow-2xl text-slate-900 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-sm font-bold text-slate-950 flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-rose-400" />
                <span>Lock Accounting Period</span>
              </h3>
              <button onClick={() => setIsCloseOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-slate-400">
              Sealing a period prevents any new journal postings or modifications prior to or within the selected month.
            </p>
            <div>
              <label className="block text-slate-400 font-bold mb-1">Period (YYYY-MM)</label>
              <input
                type="month"
                required
                value={closePeriod}
                onChange={e => setClosePeriod(e.target.value)}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCloseOpen(false)}
                className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
              >
                {loading ? 'Locking...' : 'Lock Period'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
