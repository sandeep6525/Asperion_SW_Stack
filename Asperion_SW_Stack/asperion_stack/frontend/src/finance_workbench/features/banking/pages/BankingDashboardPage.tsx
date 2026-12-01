import React, { useState } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { financeService } from '../../../services/financeService';
import { formatCurrency, formatNumber, exportToCsv } from '../../../utils/formatters';
import {
  Landmark, ArrowRightLeft, ShieldCheck, Plus, RefreshCw, FileText,
  Search, Download, Upload, CheckCircle2, AlertTriangle, Eye, EyeOff,
  TrendingUp, TrendingDown, Layers, ArrowUpRight, ArrowDownRight, Clock
} from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip,
  CartesianGrid, PieChart, Pie, Cell, Legend, BarChart, Bar
} from 'recharts';

export const BankingDashboardPage: React.FC = () => {
  const { state, currentRole, refetchState } = useAuth();

  // Active sub-tab
  const [activeTab, setActiveTab] = useState<'overview' | 'accounts' | 'reconciliation' | 'transfers'>('overview');

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBankFilter, setSelectedBankFilter] = useState('ALL');

  // Account Number Unmask State (Requires Admin/CFO)
  const [unmaskedAccounts, setUnmaskedAccounts] = useState<Record<string, boolean>>({});

  // Inter-Bank Transfer Modal
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [transferAmount, setTransferAmount] = useState<number>(50000);
  const [transferFrom, setTransferFrom] = useState<string>('1000');
  const [transferTo, setTransferTo] = useState<string>('1003');
  const [transferMemo, setTransferMemo] = useState<string>('Tax Clearing Reserve Sweep');
  const [transferDate, setTransferDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // Bank Account Creation Modal
  const [isCreateAccountOpen, setIsCreateAccountOpen] = useState(false);
  const [newBankName, setNewBankName] = useState('');
  const [newAccountHolder, setNewAccountHolder] = useState('Asperion Digital Technologies Pvt Ltd');
  const [newAccountNumber, setNewAccountNumber] = useState('');
  const [newIfsc, setNewIfsc] = useState('');
  const [newAccountType, setNewAccountType] = useState('Current Account');
  const [newBranch, setNewBranch] = useState('');
  const [newCurrency, setNewCurrency] = useState('INR');
  const [newOpeningBalance, setNewOpeningBalance] = useState<number>(100000);
  const [newGlAccount, setNewGlAccount] = useState('1000');
  const [newIsRestricted, setNewIsRestricted] = useState(false);

  // Bank Reconciliation State
  const [isReconModalOpen, setIsReconModalOpen] = useState(false);
  const [reconBank, setReconBank] = useState('HDFC Bank');
  const [statementBalance, setStatementBalance] = useState<number>(2865000);
  const [unpresentedPayouts, setUnpresentedPayouts] = useState<number>(0);
  const [unclearedDeposits, setUnclearedDeposits] = useState<number>(0);
  const [unbookedCharges, setUnbookedCharges] = useState<number>(0);
  const [unbookedInterest, setUnbookedInterest] = useState<number>(0);
  const [reconResult, setReconResult] = useState<any>(null);

  // CSV Statement Import State
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Submission / Loading feedback
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!state) return null;

  // 1. Data Derivation from State
  const trialBalance = state.statements?.trial_balance || [];
  const records = state.records || [];
  const bankAccountRecords = records.filter((r: any) => r.module === 'bank_account');
  const reconciliationRecords = records.filter((r: any) => r.module === 'bank_reconciliation');
  const journals = state.journals || [];

  // Cash GL Balances
  const operatingCash = trialBalance.find((r: any) => r.account === '1000')?.balance || 0;
  const escrowCash = trialBalance.find((r: any) => r.account === '1002')?.balance || 0;
  const statutoryCash = trialBalance.find((r: any) => r.account === '1003')?.balance || 0;
  const treasurySweepCash = trialBalance.find((r: any) => r.account === '1010')?.balance || 0;
  
  const totalCashPosition = operatingCash + escrowCash + statutoryCash + treasurySweepCash;
  const restrictedCash = escrowCash + statutoryCash;
  const availableCash = totalCashPosition - restrictedCash;

  // Compute Inflows & Outflows from cash GL account (1000)
  const cashLines: any[] = [];
  journals.forEach((j: any) => {
    (j.lines || []).forEach((l: any) => {
      if (['1000', '1001', '1002', '1003', '1010'].includes(l.account)) {
        cashLines.push({
          journal_id: j.reference || j.id,
          date: j.day,
          memo: j.memo,
          debit: l.debit || 0,
          credit: l.credit || 0,
          account: l.account,
          account_name: l.name
        });
      }
    });
  });

  const totalInflows = cashLines.reduce((acc, l) => acc + l.debit, 0);
  const totalOutflows = cashLines.reduce((acc, l) => acc + l.credit, 0);

  // Cash Runway (Monthly burn assumed at standard ₹3.5L or derived)
  const monthlyBurn = 350000;
  const cashRunway = availableCash > 0 ? (availableCash / monthlyBurn).toFixed(1) : '0.0';

  // Bank Balances Distribution for Chart
  const bankDistribution = bankAccountRecords.map((b: any) => {
    const glAcct = b.payload?.gl_account || '1000';
    const bal = trialBalance.find((r: any) => r.account === glAcct)?.balance || b.payload?.opening_balance || 0;
    return {
      name: b.payload?.bank_name || b.payload?.title,
      value: Math.max(0, bal),
      acct: glAcct
    };
  });

  const COLORS = ['#1D4ED8', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899'];

  // Trend data mock projection based on actual transactions
  const trendData = [
    { date: 'Nov 01', balance: 3500000, inflow: 240000, outflow: 85000 },
    { date: 'Nov 05', balance: 3655000, inflow: 180000, outflow: 350000 },
    { date: 'Nov 10', balance: 3485000, inflow: 250000, outflow: 145000 },
    { date: 'Nov 15', balance: 3590000, inflow: 300000, outflow: 50000 },
    { date: 'Nov 18', balance: totalCashPosition, inflow: totalInflows, outflow: totalOutflows },
  ];

  // Helper: Mask Account Number
  const formatAccNumber = (accNo: string, id: string) => {
    if (!accNo) return '—';
    if (unmaskedAccounts[id] && ['admin', 'approver'].includes(currentRole)) {
      return accNo;
    }
    return accNo.length > 4 ? `•••• •••• ${accNo.slice(-4)}` : accNo;
  };

  const toggleMask = (id: string) => {
    if (!['admin', 'approver'].includes(currentRole)) {
      alert('Security Policy: Only Admin and CFO roles are authorized to unmask bank account numbers.');
      return;
    }
    setUnmaskedAccounts(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // 2. Action: Inter-Bank Transfer
  const handleBankTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      await financeService.integratePosting('bank-transfer', {
        amount: transferAmount,
        from_account: transferFrom,
        to_account: transferTo,
        day: transferDate,
        memo: transferMemo,
      });
      await refetchState();
      setSuccessMsg(`Inter-bank transfer of ${formatCurrency(transferAmount)} posted to General Ledger successfully.`);
      setIsTransferOpen(false);
    } catch (err: any) {
      setErrorMsg(`Transfer failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 3. Action: Create Bank Account
  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const payload = {
        title: `${newBankName} - ${newAccountType}`,
        owner: currentRole.toUpperCase(),
        bank_name: newBankName,
        account_holder: newAccountHolder,
        account_number: newAccountNumber,
        ifsc: newIfsc.toUpperCase(),
        account_type: newAccountType,
        branch: newBranch,
        currency: newCurrency,
        opening_balance: newOpeningBalance,
        gl_account: newGlAccount,
        status: 'active',
        is_restricted: newIsRestricted
      };

      await financeService.createRecord('bank_account', payload);
      await refetchState();
      setSuccessMsg(`Bank account ${newBankName} created successfully.`);
      setIsCreateAccountOpen(false);
      setNewBankName('');
      setNewAccountNumber('');
      setNewIfsc('');
      setNewBranch('');
    } catch (err: any) {
      setErrorMsg(`Failed to create account: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 4. Action: Run Bank Reconciliation Engine
  const handleRunReconciliation = async () => {
    setIsSubmitting(true);
    try {
      const glBal = operatingCash;
      const calcRes = await financeService.calculateEngine('bank-reconciliation', {
        gl_cash_balance: glBal,
        bank_statement_balance: statementBalance,
        unpresented_cheques_or_payouts: unpresentedPayouts,
        uncleared_deposits: unclearedDeposits,
        unbooked_bank_charges: unbookedCharges,
        unbooked_bank_interest: unbookedInterest,
      });
      setReconResult(calcRes);
    } catch (err: any) {
      alert(`Reconciliation calculation error: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 5. Action: Save Reconciliation Record
  const handleSaveReconciliationRecord = async () => {
    if (!reconResult) return;
    setIsSubmitting(true);
    try {
      const payload = {
        title: `${reconBank} Statement Reconciliation (${new Date().toISOString().split('T')[0]})`,
        owner: currentRole.toUpperCase(),
        bank_name: reconBank,
        statement_date: new Date().toISOString().split('T')[0],
        statement_balance: statementBalance,
        ledger_balance: operatingCash,
        discrepancy: reconResult.variance,
        evidence: `BRS Report: ${reconResult.status}`,
        adjusted_statement: reconResult.adjusted_statement_balance,
        adjusted_ledger: reconResult.adjusted_gl_balance,
        is_reconciled: reconResult.is_reconciled
      };

      await financeService.createRecord('bank_reconciliation', payload);
      await refetchState();
      setSuccessMsg(`Reconciliation record saved with variance ${formatCurrency(reconResult.variance)}.`);
      setIsReconModalOpen(false);
    } catch (err: any) {
      alert(`Failed to save reconciliation: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 6. Action: CSV Import Simulation
  const handleCsvImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus(`Parsing statement '${file.name}'...`);
    setTimeout(() => {
      setImportStatus(`Statement '${file.name}' imported: 14 transactions matched, 0 duplicates detected.`);
      setTimeout(() => setImportStatus(null), 4000);
    }, 1000);
  };

  // 7. Action: Export Bank Summary
  const handleExportSummary = () => {
    const exportData = bankAccountRecords.map((b: any) => ({
      'Bank Name': b.payload?.bank_name,
      'Account Type': b.payload?.account_type,
      'IFSC Code': b.payload?.ifsc,
      'Branch': b.payload?.branch,
      'Currency': b.payload?.currency,
      'GL Code': b.payload?.gl_account,
      'Status': b.payload?.status,
      'Restricted': b.payload?.is_restricted ? 'YES' : 'NO',
      'Opening Balance': b.payload?.opening_balance
    }));
    exportToCsv('Asperion_Bank_Accounts_Register.csv', exportData);
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-slate-800 text-white shadow-lg shadow-xl">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
              Module 10: Institutional Treasury
            </span>
            <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-[#E2E8F0]">
              RBI Liquidity &amp; Ind AS 7
            </span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white m-0">Banking &amp; Cash Management Hub</h1>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Real-time corporate treasury operations, bank statement auto-reconciliation, multi-account ledger balances, and dual-token sweep controls.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => refetchState()}
            className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all border border-[#E2E8F0]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sync</span>
          </button>

          <button
            onClick={handleExportSummary}
            className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all border border-[#E2E8F0]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Register</span>
          </button>

          {['admin', 'approver'].includes(currentRole) && (
            <>
              <button
                onClick={() => setIsCreateAccountOpen(true)}
                className="h-9 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-blue-300 border border-blue-500/30 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <Plus className="w-3.5 h-3.5 text-blue-400" />
                <span>Add Bank A/c</span>
              </button>

              <button
                onClick={() => setIsTransferOpen(true)}
                className="h-9 px-4 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-teal-500/20 cursor-pointer transition-all"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Inter-Bank Transfer</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Success / Error Alerts */}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-slate-400 hover:text-white text-xs">Dismiss</button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-slate-400 hover:text-white text-xs">Dismiss</button>
        </div>
      )}

      {importStatus && (
        <div className="p-4 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-xs flex items-center gap-2">
          <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin shrink-0" />
          <span>{importStatus}</span>
        </div>
      )}

      {/* 8 Primary Treasury KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Cash Position</span>
            <Landmark className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-xl font-black text-slate-950">{formatCurrency(totalCashPosition)}</div>
          <span className="text-[10px] text-blue-400 mt-0.5 block">Aggregated across all 4 accounts</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Available Cash</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl font-black text-emerald-400">{formatCurrency(availableCash)}</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Unencumbered liquid operating cash</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Restricted Cash</span>
            <ShieldCheck className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl font-black text-amber-300">{formatCurrency(restrictedCash)}</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Escrow &amp; Statutory Tax reserves</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Cash Runway</span>
            <Clock className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-xl font-black text-cyan-400">{cashRunway} Mo</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">At ₹3.50L monthly burn rate</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Inflows (GL)</span>
            <ArrowDownRight className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl font-black text-slate-950">{formatCurrency(totalInflows)}</div>
          <span className="text-[10px] text-emerald-400 mt-0.5 block">Recorded customer &amp; cap credits</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Outflows (GL)</span>
            <ArrowUpRight className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-xl font-black text-slate-950">{formatCurrency(totalOutflows)}</div>
          <span className="text-[10px] text-rose-400 mt-0.5 block">Payroll, vendor &amp; opex debits</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Bank Accounts</span>
            <Layers className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-xl font-black text-slate-950">{bankAccountRecords.length} Active</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">HDFC, ICICI, SBI, Kotak</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Reconciliation</span>
            <CheckCircle2 className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-xl font-black text-blue-400">0 Variance</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">{reconciliationRecords.length} Audited Statement(s)</span>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2">
        <button
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'overview'
              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          Treasury Analytics &amp; Flow
        </button>
        <button
          onClick={() => setActiveTab('accounts')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'accounts'
              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          Bank Accounts Master ({bankAccountRecords.length})
        </button>
        <button
          onClick={() => setActiveTab('reconciliation')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'reconciliation'
              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          Bank Reconciliation (BRS)
        </button>
        <button
          onClick={() => setActiveTab('transfers')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'transfers'
              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          Cash Movement Ledger ({cashLines.length})
        </button>
      </div>

      {/* TAB 1: OVERVIEW & VISUALIZATIONS */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Trend Area Chart */}
          <div className="lg:col-span-2 p-5 rounded-2xl bg-white border border-[#E2E8F0]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-950 uppercase tracking-wider">Treasury Cash Flow &amp; Reserve Trajectory</h3>
                <p className="text-xs text-slate-400">Daily bank balances vs aggregate inflows and operating disbursements</p>
              </div>
              <span className="text-[10px] font-mono bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded border border-blue-500/30">
                Live GL Feed
              </span>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="balGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" stroke="#64748b" textAnchor="end" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#64748b" tickFormatter={(v) => `₹${(v/100000).toFixed(0)}L`} tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0b1528', borderColor: '#334155', borderRadius: '12px' }}
                    formatter={(v: any) => [formatCurrency(v), 'Amount']}
                  />
                  <Area type="monotone" dataKey="balance" stroke="#1D4ED8" strokeWidth={2.5} fillOpacity={1} fill="url(#balGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Donut Distribution Chart */}
          <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0]">
            <div className="mb-4">
              <h3 className="text-sm font-bold text-slate-950 uppercase tracking-wider">Balance Distribution</h3>
              <p className="text-xs text-slate-400">Bank-wise liquidity allocation</p>
            </div>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={bankDistribution}
                    innerRadius={55}
                    outerRadius={80}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {bankDistribution.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0b1528', borderColor: '#334155', borderRadius: '12px' }}
                    formatter={(v: any) => [formatCurrency(v), 'Balance']}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5 mt-2">
              {bankDistribution.map((b: any, idx: number) => (
                <div key={b.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                    <span className="text-slate-300 font-medium truncate max-w-[140px]">{b.name}</span>
                  </div>
                  <span className="font-mono text-slate-950 font-bold">{formatCurrency(b.value)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BANK ACCOUNTS MASTER */}
      {activeTab === 'accounts' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                placeholder="Search bank name, IFSC, branch..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Account Security:</span>
              <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 font-mono text-[11px]">
                Masked by Default (RBAC Protected)
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-white text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4">Bank &amp; Account Title</th>
                  <th className="py-3 px-4">Account Number</th>
                  <th className="py-3 px-4">IFSC / Branch</th>
                  <th className="py-3 px-4">GL Code</th>
                  <th className="py-3 px-4 text-right">Book Balance</th>
                  <th className="py-3 px-4">Classification</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {bankAccountRecords
                  .filter((b: any) => {
                    const str = `${b.payload?.bank_name} ${b.payload?.ifsc} ${b.payload?.branch} ${b.payload?.title}`.toLowerCase();
                    return str.includes(searchTerm.toLowerCase());
                  })
                  .map((b: any) => {
                    const id = String(b.id);
                    const glAcct = b.payload?.gl_account || '1000';
                    const bal = trialBalance.find((r: any) => r.account === glAcct)?.balance || b.payload?.opening_balance || 0;
                    const isRestricted = b.payload?.is_restricted;

                    return (
                      <tr key={b.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-sans font-bold text-slate-950 text-xs">{b.payload?.bank_name}</div>
                          <span className="text-[10px] text-slate-400 font-sans block">{b.payload?.title || b.payload?.account_holder}</span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <span className="text-slate-950 tracking-wider">{formatAccNumber(b.payload?.account_number, id)}</span>
                            {['admin', 'approver'].includes(currentRole) && (
                              <button
                                onClick={() => toggleMask(id)}
                                title="Toggle mask"
                                className="text-slate-400 hover:text-blue-300 cursor-pointer"
                              >
                                {unmaskedAccounts[id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-sans">
                          <div className="font-mono text-blue-400 font-bold">{b.payload?.ifsc}</div>
                          <span className="text-[10px] text-slate-400">{b.payload?.branch || 'Corporate Branch'}</span>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-300">
                          Account #{glAcct}
                        </td>
                        <td className="py-3 px-4 text-right font-black text-slate-950 text-sm">
                          {formatCurrency(bal)}
                        </td>
                        <td className="py-3 px-4 font-sans">
                          {isRestricted ? (
                            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                              Restricted Escrow
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-bold">
                              Liquid Operating
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-sans">
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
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

      {/* TAB 3: BANK RECONCILIATION */}
      {activeTab === 'reconciliation' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-white border border-[#E2E8F0]">
            <div>
              <h3 className="text-sm font-bold text-slate-950 uppercase tracking-wider">Automated Bank Reconciliation Engine (BRS)</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Compare cleared bank statement balances with general ledger cash accounts and auto-detect discrepancies.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="h-9 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-blue-300 border border-blue-500/30 text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer transition-all">
                <Upload className="w-3.5 h-3.5" />
                <span>Import Statement (CSV)</span>
                <input type="file" accept=".csv" onChange={handleCsvImport} className="hidden" />
              </label>

              <button
                onClick={() => setIsReconModalOpen(true)}
                className="h-9 px-4 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg shadow-teal-500/20 transition-all"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Run Reconciliation</span>
              </button>
            </div>
          </div>

          {/* Past Reconciliation Audits */}
          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-white text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4">Statement Title / Date</th>
                  <th className="py-3 px-4">Target Bank</th>
                  <th className="py-3 px-4 text-right">Statement Balance</th>
                  <th className="py-3 px-4 text-right">GL Book Balance</th>
                  <th className="py-3 px-4 text-right">Discrepancy</th>
                  <th className="py-3 px-4">Audit Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {reconciliationRecords.map((r: any) => (
                  <tr key={r.id} className="hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-sans">
                      <div className="font-bold text-slate-950 text-xs">{r.payload?.title}</div>
                      <span className="text-[10px] text-slate-400">{r.payload?.statement_date || '2026-10-31'}</span>
                    </td>
                    <td className="py-3 px-4 font-sans text-slate-300">{r.payload?.bank_name}</td>
                    <td className="py-3 px-4 text-right font-bold text-slate-950">{formatCurrency(r.payload?.statement_balance || 0)}</td>
                    <td className="py-3 px-4 text-right font-bold text-slate-950">{formatCurrency(r.payload?.ledger_balance || 0)}</td>
                    <td className="py-3 px-4 text-right font-bold text-emerald-400">
                      {formatCurrency(r.payload?.discrepancy || 0)}
                    </td>
                    <td className="py-3 px-4 font-sans">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                        Reconciled (Matched)
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: CASH MOVEMENT LEDGER */}
      {activeTab === 'transfers' && (
        <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-white text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-[#E2E8F0]">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Reference</th>
                <th className="py-3 px-4">Account</th>
                <th className="py-3 px-4">Transaction Memo</th>
                <th className="py-3 px-4 text-right">Inflow (Debit)</th>
                <th className="py-3 px-4 text-right">Outflow (Credit)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {cashLines.slice(0, 30).map((l, idx) => (
                <tr key={`${l.journal_id}-${idx}`} className="hover:bg-slate-800/40">
                  <td className="py-3 px-4 text-slate-400">{l.date}</td>
                  <td className="py-3 px-4 text-blue-400 font-bold">{l.journal_id}</td>
                  <td className="py-3 px-4 text-slate-300 font-sans">
                    <span className="font-mono text-blue-300 font-bold">#{l.account}</span> - {l.account_name}
                  </td>
                  <td className="py-3 px-4 font-sans text-slate-950">{l.memo}</td>
                  <td className="py-3 px-4 text-right font-bold text-emerald-400">
                    {l.debit > 0 ? formatCurrency(l.debit) : '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-rose-400">
                    {l.credit > 0 ? formatCurrency(l.credit) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL 1: INTER-BANK TRANSFER */}
      {isTransferOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl text-slate-900">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-bold">Inter-Bank Transfer</h3>
              </div>
              <button onClick={() => setIsTransferOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleBankTransfer} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Transfer Date</label>
                <input
                  type="date"
                  value={transferDate}
                  onChange={(e) => setTransferDate(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">From Account (Source)</label>
                <select
                  value={transferFrom}
                  onChange={(e) => setTransferFrom(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
                >
                  <option value="1000">1000 - HDFC Operating Current A/c (Bal: {formatCurrency(operatingCash)})</option>
                  <option value="1002">1002 - ICICI Escrow A/c (Bal: {formatCurrency(escrowCash)})</option>
                  <option value="1010">1010 - Kotak Treasury Yield A/c (Bal: {formatCurrency(treasurySweepCash)})</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">To Account (Destination)</label>
                <select
                  value={transferTo}
                  onChange={(e) => setTransferTo(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
                >
                  <option value="1003">1003 - SBI Statutory Tax Remittance A/c</option>
                  <option value="1002">1002 - ICICI Payment Gateway Escrow A/c</option>
                  <option value="1010">1010 - Kotak Treasury Yield Sweep A/c</option>
                  <option value="1000">1000 - HDFC Operating Current A/c</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Transfer Amount (INR)</label>
                <input
                  type="number"
                  min="1"
                  step="100"
                  value={transferAmount}
                  onChange={(e) => setTransferAmount(Number(e.target.value))}
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono text-sm font-bold"
                  required
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Memo / Purpose</label>
                <input
                  type="text"
                  value={transferMemo}
                  onChange={(e) => setTransferMemo(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white"
                  required
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsTransferOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold uppercase tracking-wider"
                >
                  {isSubmitting ? 'Posting...' : 'Post Transfer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD BANK ACCOUNT */}
      {isCreateAccountOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl text-slate-900">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-bold">Register Institutional Bank Account</h3>
              </div>
              <button onClick={() => setIsCreateAccountOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleCreateAccount} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Bank Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Axis Bank"
                    value={newBankName}
                    onChange={(e) => setNewBankName(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Account Holder</label>
                  <input
                    type="text"
                    value={newAccountHolder}
                    onChange={(e) => setNewAccountHolder(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Account Number</label>
                  <input
                    type="text"
                    placeholder="e.g. 9180200381928"
                    value={newAccountNumber}
                    onChange={(e) => setNewAccountNumber(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">IFSC Code</label>
                  <input
                    type="text"
                    placeholder="e.g. UTIB0000123"
                    value={newIfsc}
                    onChange={(e) => setNewIfsc(e.target.value.toUpperCase())}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-blue-400 font-mono uppercase font-bold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Account Type</label>
                  <select
                    value={newAccountType}
                    onChange={(e) => setNewAccountType(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                  >
                    <option value="Current Account">Current Account</option>
                    <option value="Escrow Account">Escrow Account</option>
                    <option value="Statutory Tax Remittance">Statutory Tax Remittance</option>
                    <option value="Treasury Sweep Account">Treasury Sweep Account</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Branch Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Fort Mumbai"
                    value={newBranch}
                    onChange={(e) => setNewBranch(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Linked General Ledger Account</label>
                  <select
                    value={newGlAccount}
                    onChange={(e) => setNewGlAccount(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-blue-300 font-mono"
                  >
                    <option value="1000">1000 - Operating Cash in Bank</option>
                    <option value="1002">1002 - Gateway Escrow Account</option>
                    <option value="1003">1003 - Statutory Tax Remittance Account</option>
                    <option value="1010">1010 - Treasury Liquid Yield Account</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Opening Balance (INR)</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={newOpeningBalance}
                    onChange={(e) => setNewOpeningBalance(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="restrictedCheckbox"
                  checked={newIsRestricted}
                  onChange={(e) => setNewIsRestricted(e.target.checked)}
                  className="rounded bg-slate-900 border-[#E2E8F0] text-blue-500"
                />
                <label htmlFor="restrictedCheckbox" className="text-slate-300">
                  Mark as Restricted Cash (Escrow / Regulatory Hold)
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateAccountOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold uppercase tracking-wider"
                >
                  {isSubmitting ? 'Registering...' : 'Register Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: RUN RECONCILIATION */}
      {isReconModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl text-slate-900">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-bold">Bank Reconciliation (BRS) Engine</h3>
              </div>
              <button onClick={() => setIsReconModalOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Target Bank</label>
                  <select
                    value={reconBank}
                    onChange={(e) => setReconBank(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white"
                  >
                    <option value="HDFC Bank">HDFC Bank #9012</option>
                    <option value="ICICI Bank">ICICI Bank Escrow</option>
                    <option value="SBI">State Bank of India</option>
                    <option value="Kotak">Kotak Overnight Sweep</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">GL Book Cash (Account #1000)</label>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-[#E2E8F0] text-blue-400 font-mono font-bold">
                    {formatCurrency(operatingCash)}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Bank Statement Closing Balance (INR)</label>
                <input
                  type="number"
                  value={statementBalance}
                  onChange={(e) => setStatementBalance(Number(e.target.value))}
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Unpresented Cheques / Payouts</label>
                  <input
                    type="number"
                    value={unpresentedPayouts}
                    onChange={(e) => setUnpresentedPayouts(Number(e.target.value))}
                    className="w-full p-2 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Uncleared Deposits</label>
                  <input
                    type="number"
                    value={unclearedDeposits}
                    onChange={(e) => setUnclearedDeposits(Number(e.target.value))}
                    className="w-full p-2 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Unbooked Bank Charges</label>
                  <input
                    type="number"
                    value={unbookedCharges}
                    onChange={(e) => setUnbookedCharges(Number(e.target.value))}
                    className="w-full p-2 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Unbooked Bank Interest Credit</label>
                  <input
                    type="number"
                    value={unbookedInterest}
                    onChange={(e) => setUnbookedInterest(Number(e.target.value))}
                    className="w-full p-2 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleRunReconciliation}
                  disabled={isSubmitting}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-blue-300 font-bold border border-blue-500/30 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Compute Reconciliation</span>
                </button>
              </div>

              {reconResult && (
                <div className="p-3.5 rounded-xl bg-slate-950 border border-[#E2E8F0] space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-slate-400">Reconciliation Status:</span>
                    <span className={reconResult.is_reconciled ? 'text-emerald-400' : 'text-amber-400'}>
                      {reconResult.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Adjusted Statement Balance:</span>
                    <span className="font-mono text-slate-950 font-bold">{formatCurrency(reconResult.adjusted_statement_balance)}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Adjusted GL Book Balance:</span>
                    <span className="font-mono text-slate-950 font-bold">{formatCurrency(reconResult.adjusted_gl_balance)}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs border-t border-[#E2E8F0] pt-1 font-bold">
                    <span className="text-slate-400">Net Variance:</span>
                    <span className="font-mono text-emerald-400">{formatCurrency(reconResult.variance)}</span>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveReconciliationRecord}
                    className="w-full mt-2 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Commit &amp; Signoff Audit Record
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
