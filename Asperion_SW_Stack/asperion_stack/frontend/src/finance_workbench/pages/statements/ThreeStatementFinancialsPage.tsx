import React, { useState, useMemo } from 'react';
import { useAuth } from '../../store/AuthContext';
import { DataTable } from '../../components/data-display/DataTable';
import { fmtCur, exportToCsv } from '../../utils/formatters';
import {
  FileText,
  TrendingUp,
  Download,
  Calendar,
  Layers,
  Scale,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle,
  HelpCircle,
  PieChart as PieIcon,
  Filter,
  BarChart2,
  Printer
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
  LineChart,
  Line,
  Cell
} from 'recharts';

export const ThreeStatementFinancialsPage: React.FC = () => {
  const { state, currentRole } = useAuth();
  const [activeTab, setActiveTab] = useState<'pnl' | 'bs' | 'cf' | 'tb' | 'analytics'>('pnl');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('all');
  const [selectedSegment, setSelectedSegment] = useState<string>('ALL');
  const [drilldownAccount, setDrilldownAccount] = useState<any | null>(null);

  // Active statements based on segment selection
  const st = useMemo(() => {
    if (!state) return null;
    if (selectedSegment !== 'ALL' && state.segments && state.segments[selectedSegment]) {
      return state.segments[selectedSegment];
    }
    return state.statements;
  }, [state, selectedSegment]);

  if (!state) return null;

  const trialBalance = st?.trial_balance || [];
  const pnl = st?.pnl || { revenue: 0, expenses: 0, profit: 0 };
  const bs = st?.balance_sheet || { assets: 0, liabilities: 0, equity: 0, current_profit: 0, difference: 0 };
  const cf = st?.cash_flow || { operating_cashflow: 0, investing_cashflow: 0, financing_cashflow: 0, net_cash: 0 };

  // Breakdown lines for P&L
  const revenueLines = trialBalance.filter((r: any) => ['revenue', 'income'].includes((r.kind || '').toLowerCase()));
  const cogsLines = trialBalance.filter((r: any) => (r.account || '').startsWith('50') && (r.kind || '').toLowerCase() === 'expense');
  const opexLines = trialBalance.filter((r: any) => (r.kind || '').toLowerCase() === 'expense' && !(r.account || '').startsWith('50') && !['5400', '5500'].includes(r.account));
  const deprLines = trialBalance.filter((r: any) => r.account === '5500');
  const interestLines = trialBalance.filter((r: any) => r.account === '5400');

  const totalRev = revenueLines.reduce((s: number, r: any) => s + r.balance, 0);
  const totalCogs = cogsLines.reduce((s: number, r: any) => s + r.balance, 0);
  const grossProfit = totalRev - totalCogs;
  const grossMargin = totalRev > 0 ? (grossProfit / totalRev) * 100 : 0;
  const totalOpex = opexLines.reduce((s: number, r: any) => s + r.balance, 0);
  const ebitda = grossProfit - totalOpex;
  const totalDepr = deprLines.reduce((s: number, r: any) => s + r.balance, 0);
  const ebit = ebitda - totalDepr;
  const totalInterest = interestLines.reduce((s: number, r: any) => s + r.balance, 0);
  const pbt = ebit - totalInterest;
  const taxExp = Math.max(0, pbt * 0.25);
  const netProfit = pbt - taxExp;

  // Breakdown lines for Balance Sheet
  const currentAssets = trialBalance.filter((r: any) => (r.kind || '').toLowerCase() === 'asset' && !(r.account || '').startsWith('15'));
  const fixedAssets = trialBalance.filter((r: any) => (r.account || '').startsWith('15') && r.account !== '1590');
  const contraAssets = trialBalance.filter((r: any) => r.account === '1590' || (r.kind || '').toLowerCase() === 'contra_asset');
  const currentLiabilities = trialBalance.filter((r: any) => (r.kind || '').toLowerCase() === 'liability' && !(r.account || '').startsWith('23') && !(r.account || '').startsWith('25'));
  const longTermLiabilities = trialBalance.filter((r: any) => (r.account || '').startsWith('23') || (r.account || '').startsWith('25'));
  const equityLines = trialBalance.filter((r: any) => (r.kind || '').toLowerCase() === 'equity');

  const sumCA = currentAssets.reduce((s: number, r: any) => s + r.balance, 0);
  const sumFA = fixedAssets.reduce((s: number, r: any) => s + r.balance, 0);
  const sumContra = contraAssets.reduce((s: number, r: any) => s + r.balance, 0);
  const netFA = sumFA - sumContra;
  const totalAssetsCalc = sumCA + netFA;

  const sumCL = currentLiabilities.reduce((s: number, r: any) => s + r.balance, 0);
  const sumLTL = longTermLiabilities.reduce((s: number, r: any) => s + r.balance, 0);
  const totalLiabCalc = sumCL + sumLTL;
  const sumEquity = equityLines.reduce((s: number, r: any) => s + r.balance, 0);
  const retainedEarnings = pnl.profit;
  const totalLiabAndEquity = totalLiabCalc + sumEquity + retainedEarnings;
  const bsDifference = Math.round((totalAssetsCalc - totalLiabAndEquity) * 100) / 100;

  // Cash flow components
  const opCash = cf.operating_cashflow || 0;
  const invCash = cf.investing_cashflow || 0;
  const finCash = cf.financing_cashflow || 0;
  const netCashFlow = opCash + invCash + finCash;
  const closingCash = cf.net_cash || sumCA;

  // Export handlers
  const handleExportCSV = () => {
    let rows: any[] = [];
    if (activeTab === 'pnl') {
      rows = [
        { Section: 'Revenue', Account: 'Total Revenue', Amount: totalRev },
        { Section: 'Cost of Goods Sold', Account: 'Direct Delivery & Cloud Compute', Amount: totalCogs },
        { Section: 'Gross Profit', Account: 'Gross Operating Surplus', Amount: grossProfit },
        { Section: 'Operating Expenses', Account: 'Personnel, Admin & Opex', Amount: totalOpex },
        { Section: 'EBITDA', Account: 'Operating Earnings Before D&A', Amount: ebitda },
        { Section: 'Depreciation', Account: 'Hardware & Rig Amortization', Amount: totalDepr },
        { Section: 'EBIT', Account: 'Operating Profit', Amount: ebit },
        { Section: 'Interest', Account: 'Debt Financing Cost', Amount: totalInterest },
        { Section: 'Profit Before Tax', Account: 'EBT', Amount: pbt },
        { Section: 'Tax Expense', Account: 'Ind AS Tax Provision (25%)', Amount: taxExp },
        { Section: 'Net Profit', Account: 'Net Period Surplus / Loss', Amount: netProfit },
      ];
    } else if (activeTab === 'bs') {
      rows = [
        { Section: 'Current Assets', Account: 'Total Current Assets', Amount: sumCA },
        { Section: 'Fixed Assets (Net)', Account: 'PP&E minus Depreciation', Amount: netFA },
        { Section: 'Total Assets', Account: 'Consolidated Assets', Amount: totalAssetsCalc },
        { Section: 'Current Liabilities', Account: 'Operating Obligations & Tax', Amount: sumCL },
        { Section: 'Long-term Liabilities', Account: 'Term Debt Obligations', Amount: sumLTL },
        { Section: 'Shareholder Equity', Account: 'Contributed Capital & Premium', Amount: sumEquity },
        { Section: 'Retained Earnings', Account: 'Current Period Surplus', Amount: retainedEarnings },
        { Section: 'Total Liabilities & Equity', Account: 'Balanced Capital Base', Amount: totalLiabAndEquity },
        { Section: 'Reconciliation', Account: 'Difference (Assets - L&E)', Amount: bsDifference },
      ];
    } else if (activeTab === 'cf') {
      rows = [
        { Activity: 'Operating Activities', Amount: opCash },
        { Activity: 'Investing Activities (CapEx)', Amount: invCash },
        { Activity: 'Financing Activities (Equity/Debt)', Amount: finCash },
        { Activity: 'Net Cash Movement', Amount: netCashFlow },
        { Activity: 'Closing Cash & Bank Balance', Amount: closingCash },
      ];
    } else {
      rows = trialBalance.map((r: any) => ({
        Account: r.account,
        Name: r.name,
        Kind: r.kind,
        Debit: r.debit,
        Credit: r.credit,
        Balance: r.balance,
      }));
    }
    exportToCsv(`Three_Statement_Financials_${activeTab.toUpperCase()}.csv`, rows);
  };

  const tbColumns = [
    { key: 'account', header: 'Account Code' },
    { key: 'name', header: 'Account Name' },
    { key: 'kind', header: 'Classification' },
    { key: 'debit', header: 'Debit (₹)', numeric: true, render: (r: any) => fmtCur(r.debit) },
    { key: 'credit', header: 'Credit (₹)', numeric: true, render: (r: any) => fmtCur(r.credit) },
    {
      key: 'balance',
      header: 'Net Ledger Balance (₹)',
      numeric: true,
      render: (r: any) => (
        <span className="font-bold text-blue-400 tabular-nums">
          {fmtCur(r.balance)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-slate-800 text-white shadow-lg shadow-xl">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
              Module 5
            </span>
            <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-[#E2E8F0]">
              Ind AS / IFRS Double-Entry Model
            </span>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
              Math.abs(bsDifference) < 0.01
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
            }`}>
              {Math.abs(bsDifference) < 0.01 ? 'Invariant Balanced (Assets = L+E)' : `Imbalance: ₹${bsDifference}`}
            </span>
          </div>
          <h1 className="text-2xl font-black text-white m-0 tracking-tight">3-Statement Financials &amp; General Ledger</h1>
          <p className="text-xs text-slate-400 mt-1">
            Linked Statement of Profit &amp; Loss, Balance Sheet, Cash Flows, and reconciliations directly from immutable journals.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => window.print()}
            className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border border-[#E2E8F0]"
          >
            <Printer className="w-4 h-4 text-slate-400" />
            <span>Print PDF</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="h-9 px-3 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-teal-500/20"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* 2. Global Period & Segment Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border border-[#E2E8F0] text-slate-900 shadow-md">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-blue-400" />
          <span className="text-xs font-bold text-slate-300">Reporting Scope:</span>
          <select
            value={selectedPeriod}
            onChange={e => setSelectedPeriod(e.target.value)}
            className="bg-slate-900 border border-[#E2E8F0] rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
          >
            <option value="all">FY 2026-27 (Cumulative YTD)</option>
            <option value="q3">Q3 FY 2026-27 (Oct–Dec)</option>
            <option value="dec">December 2026</option>
            <option value="nov">November 2026</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-400" />
          <span className="text-xs font-bold text-slate-300">Operating Segment:</span>
          <select
            value={selectedSegment}
            onChange={e => setSelectedSegment(e.target.value)}
            className="bg-slate-900 border border-[#E2E8F0] rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
          >
            <option value="ALL">Consolidated Enterprise (All Verticals)</option>
            {(state.all_segments || []).map(s => (
              <option key={s.name} value={s.name}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. Summary Financial KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] border-l-4 border-l-cyan-500 shadow-md">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Recognized Revenue</span>
          <div className="text-xl font-black text-cyan-300 tabular-nums mt-0.5">{fmtCur(totalRev)}</div>
          <span className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1 mt-1">
            <ArrowUpRight className="w-3.5 h-3.5" /> Gross Margin: {grossMargin.toFixed(1)}%
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] border-l-4 border-l-emerald-500 shadow-md">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Operating EBITDA</span>
          <div className="text-xl font-black text-emerald-300 tabular-nums mt-0.5">{fmtCur(ebitda)}</div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            EBIT: {fmtCur(ebit)}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] border-l-4 border-l-teal-500 shadow-md">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Enterprise Assets</span>
          <div className="text-xl font-black text-blue-300 tabular-nums mt-0.5">{fmtCur(totalAssetsCalc)}</div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Cash + AR: {fmtCur(sumCA)}
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] border-l-4 border-l-purple-500 shadow-md">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Closing Liquid Treasury</span>
          <div className="text-xl font-black text-purple-300 tabular-nums mt-0.5">{fmtCur(closingCash)}</div>
          <span className="text-[11px] text-emerald-400 font-semibold mt-1 block">
            Net Cash Flow: {fmtCur(netCashFlow)}
          </span>
        </div>
      </div>

      {/* 4. Tab Navigation */}
      <div className="flex gap-2 border-b border-[#E2E8F0]">
        {[
          { id: 'pnl', label: '1. Profit & Loss Statement (P&L)', icon: FileText },
          { id: 'bs', label: '2. Balance Sheet (Financial Position)', icon: Scale },
          { id: 'cf', label: '3. Statement of Cash Flows', icon: TrendingUp },
          { id: 'tb', label: '4. Complete Trial Balance Ledger', icon: Layers },
          { id: 'analytics', label: '5. Graphical Visualizations', icon: BarChart2 },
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

      {/* 5. Tab View Content */}

      {/* A. Profit & Loss Statement */}
      {activeTab === 'pnl' && (
        <div className="p-6 bg-white border border-[#E2E8F0] rounded-2xl shadow-xl space-y-6 max-w-4xl text-slate-900">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-950 tracking-wide">Statement of Profit &amp; Loss (Ind AS 1)</h3>
              <p className="text-xs text-slate-400 mt-0.5">Comprehensive income derived from ledger accounts Class 4000 &amp; Class 5000</p>
            </div>
            <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/15 border border-cyan-500/30 px-2.5 py-1 rounded">
              Audited Ledger Baseline
            </span>
          </div>

          <div className="space-y-3 text-xs">
            {/* Revenue */}
            <div className="space-y-1">
              <div className="flex justify-between py-1 font-bold text-sm text-cyan-400 border-b border-[#E2E8F0]">
                <span>I. Revenue from Operations (Turnover)</span>
                <span className="tabular-nums font-black">{fmtCur(totalRev)}</span>
              </div>
              {revenueLines.map((r: any) => (
                <div key={r.account} className="flex justify-between pl-4 py-1 text-slate-300 hover:bg-slate-800/40 rounded px-2">
                  <span>{r.account} - {r.name}</span>
                  <span className="tabular-nums font-medium">{fmtCur(r.balance)}</span>
                </div>
              ))}
            </div>

            {/* COGS */}
            <div className="space-y-1 pt-2">
              <div className="flex justify-between py-1 font-bold text-sm text-rose-400 border-b border-[#E2E8F0]">
                <span>II. Cost of Goods Sold (Direct Infrastructure &amp; APIs)</span>
                <span className="tabular-nums font-black">({fmtCur(totalCogs)})</span>
              </div>
              {cogsLines.map((r: any) => (
                <div key={r.account} className="flex justify-between pl-4 py-1 text-slate-300 hover:bg-slate-800/40 rounded px-2">
                  <span>{r.account} - {r.name}</span>
                  <span className="tabular-nums font-medium">({fmtCur(r.balance)})</span>
                </div>
              ))}
            </div>

            {/* Gross Profit */}
            <div className="flex justify-between py-2 text-sm font-black bg-slate-800/80 px-3 rounded-lg border border-[#E2E8F0]">
              <span className="text-emerald-400">III. Gross Profit (Operating Margin)</span>
              <span className="tabular-nums text-emerald-400 font-bold">{fmtCur(grossProfit)} ({grossMargin.toFixed(1)}%)</span>
            </div>

            {/* Operating Expenses */}
            <div className="space-y-1 pt-2">
              <div className="flex justify-between py-1 font-bold text-sm text-rose-400 border-b border-[#E2E8F0]">
                <span>IV. Operating Expenses (Personnel, Gateway, G&amp;A)</span>
                <span className="tabular-nums font-black">({fmtCur(totalOpex)})</span>
              </div>
              {opexLines.map((r: any) => (
                <div key={r.account} className="flex justify-between pl-4 py-1 text-slate-300 hover:bg-slate-800/40 rounded px-2">
                  <span>{r.account} - {r.name}</span>
                  <span className="tabular-nums font-medium">({fmtCur(r.balance)})</span>
                </div>
              ))}
            </div>

            {/* EBITDA */}
            <div className="flex justify-between py-2 text-sm font-black bg-slate-800/80 px-3 rounded-lg border border-[#E2E8F0]">
              <span className="text-blue-300">V. Operating EBITDA</span>
              <span className="tabular-nums text-blue-300">{fmtCur(ebitda)}</span>
            </div>

            {/* Depreciation */}
            <div className="flex justify-between py-1 pl-4 text-slate-300">
              <span>VI. Depreciation &amp; Amortization (Account 5500)</span>
              <span className="tabular-nums">({fmtCur(totalDepr)})</span>
            </div>

            {/* EBIT */}
            <div className="flex justify-between py-1.5 font-bold pl-2 text-slate-200 border-t border-[#E2E8F0]">
              <span>VII. Operating Profit (EBIT)</span>
              <span className="tabular-nums">{fmtCur(ebit)}</span>
            </div>

            {/* Interest */}
            <div className="flex justify-between py-1 pl-4 text-slate-300">
              <span>VIII. Finance &amp; Interest Costs (Account 5400)</span>
              <span className="tabular-nums">({fmtCur(totalInterest)})</span>
            </div>

            {/* PBT */}
            <div className="flex justify-between py-1.5 font-bold pl-2 text-slate-200 border-t border-[#E2E8F0]">
              <span>IX. Profit Before Tax (PBT / EBT)</span>
              <span className="tabular-nums">{fmtCur(pbt)}</span>
            </div>

            {/* Tax */}
            <div className="flex justify-between py-1 pl-4 text-slate-300">
              <span>X. Corporate Tax Expense Provision (25%)</span>
              <span className="tabular-nums">({fmtCur(taxExp)})</span>
            </div>

            {/* Net Profit */}
            <div className="flex justify-between py-3 text-base font-black bg-blue-500/15 border border-blue-500/30 px-4 rounded-xl mt-4">
              <span className="text-blue-300">XI. Net Profit / (Loss) for the Period</span>
              <span className={`tabular-nums font-black ${netProfit >= 0 ? 'text-blue-300' : 'text-rose-400'}`}>
                {fmtCur(netProfit)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* B. Balance Sheet */}
      {activeTab === 'bs' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-slate-950">
          {/* Assets Side */}
          <div className="p-6 bg-white border border-[#E2E8F0] rounded-2xl shadow-xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
              <h3 className="text-sm font-bold text-blue-400 uppercase tracking-wider">I. Assets</h3>
              <span className="font-mono text-xs text-blue-300 font-bold">{fmtCur(totalAssetsCalc)}</span>
            </div>

            <div className="space-y-2">
              <span className="font-bold text-slate-300 block uppercase text-[10px]">A. Current Assets</span>
              {currentAssets.map((r: any) => (
                <div key={r.account} className="flex justify-between pl-3 py-1 text-slate-300 hover:bg-slate-800/40 rounded px-2">
                  <span>{r.account} - {r.name}</span>
                  <span className="tabular-nums font-mono">{fmtCur(r.balance)}</span>
                </div>
              ))}
              <div className="flex justify-between py-1 font-semibold border-t border-[#E2E8F0] pl-3 text-cyan-400">
                <span>Subtotal Current Assets</span>
                <span className="tabular-nums">{fmtCur(sumCA)}</span>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-[#E2E8F0]">
              <span className="font-bold text-slate-300 block uppercase text-[10px]">B. Non-Current &amp; Fixed Assets</span>
              {fixedAssets.map((r: any) => (
                <div key={r.account} className="flex justify-between pl-3 py-1 text-slate-300 hover:bg-slate-800/40 rounded px-2">
                  <span>{r.account} - {r.name}</span>
                  <span className="tabular-nums font-mono">{fmtCur(r.balance)}</span>
                </div>
              ))}
              {contraAssets.map((r: any) => (
                <div key={r.account} className="flex justify-between pl-3 py-1 text-rose-400 hover:bg-slate-800/40 rounded px-2">
                  <span>Less: {r.account} - {r.name}</span>
                  <span className="tabular-nums font-mono">({fmtCur(r.balance)})</span>
                </div>
              ))}
              <div className="flex justify-between py-1 font-semibold border-t border-[#E2E8F0] pl-3 text-cyan-400">
                <span>Net Fixed Assets (PP&amp;E)</span>
                <span className="tabular-nums">{fmtCur(netFA)}</span>
              </div>
            </div>

            <div className="flex justify-between py-2 text-sm font-black bg-blue-500/15 border border-blue-500/30 px-3 rounded-lg mt-4">
              <span className="text-blue-300">Total Assets</span>
              <span className="tabular-nums text-blue-300">{fmtCur(totalAssetsCalc)}</span>
            </div>
          </div>

          {/* Liabilities & Equity Side */}
          <div className="p-6 bg-white border border-[#E2E8F0] rounded-2xl shadow-xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-2">
              <h3 className="text-sm font-bold text-blue-400 uppercase tracking-wider">II. Liabilities &amp; Shareholder Equity</h3>
              <span className="font-mono text-xs text-blue-300 font-bold">{fmtCur(totalLiabAndEquity)}</span>
            </div>

            <div className="space-y-2">
              <span className="font-bold text-slate-300 block uppercase text-[10px]">A. Current Liabilities</span>
              {currentLiabilities.map((r: any) => (
                <div key={r.account} className="flex justify-between pl-3 py-1 text-slate-300 hover:bg-slate-800/40 rounded px-2">
                  <span>{r.account} - {r.name}</span>
                  <span className="tabular-nums font-mono">{fmtCur(r.balance)}</span>
                </div>
              ))}
              <div className="flex justify-between py-1 font-semibold border-t border-[#E2E8F0] pl-3 text-blue-400">
                <span>Subtotal Current Liabilities</span>
                <span className="tabular-nums">{fmtCur(sumCL)}</span>
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-[#E2E8F0]">
              <span className="font-bold text-slate-300 block uppercase text-[10px]">B. Long-Term Debt &amp; Borrowings</span>
              {longTermLiabilities.length > 0 ? (
                longTermLiabilities.map((r: any) => (
                  <div key={r.account} className="flex justify-between pl-3 py-1 text-slate-300 hover:bg-slate-800/40 rounded px-2">
                    <span>{r.account} - {r.name}</span>
                    <span className="tabular-nums font-mono">{fmtCur(r.balance)}</span>
                  </div>
                ))
              ) : (
                <div className="text-slate-500 italic pl-3">Zero long-term debt contractual obligations</div>
              )}
            </div>

            <div className="space-y-2 pt-3 border-t border-[#E2E8F0]">
              <span className="font-bold text-slate-300 block uppercase text-[10px]">C. Shareholder Equity &amp; Reserves</span>
              {equityLines.map((r: any) => (
                <div key={r.account} className="flex justify-between pl-3 py-1 text-slate-300 hover:bg-slate-800/40 rounded px-2">
                  <span>{r.account} - {r.name}</span>
                  <span className="tabular-nums font-mono">{fmtCur(r.balance)}</span>
                </div>
              ))}
              <div className="flex justify-between pl-3 py-1 text-emerald-400 hover:bg-slate-800/40 rounded px-2 font-semibold">
                <span>Retained Earnings / Current Period Net Profit</span>
                <span className="tabular-nums font-mono">{fmtCur(retainedEarnings)}</span>
              </div>
              <div className="flex justify-between py-1 font-semibold border-t border-[#E2E8F0] pl-3 text-purple-400">
                <span>Total Shareholder Equity &amp; Surplus</span>
                <span className="tabular-nums">{fmtCur(sumEquity + retainedEarnings)}</span>
              </div>
            </div>

            <div className="flex justify-between py-2 text-sm font-black bg-blue-500/15 border border-blue-500/30 px-3 rounded-lg mt-4">
              <span className="text-blue-300">Total Liabilities &amp; Equity</span>
              <span className="tabular-nums text-blue-300">{fmtCur(totalLiabAndEquity)}</span>
            </div>
          </div>
        </div>
      )}

      {/* C. Cash Flow Statement */}
      {activeTab === 'cf' && (
        <div className="p-6 bg-white border border-[#E2E8F0] rounded-2xl shadow-xl space-y-5 max-w-3xl text-slate-900 text-xs">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-950 tracking-wide">Statement of Cash Flows (Ind AS 7)</h3>
              <p className="text-xs text-slate-400 mt-0.5">Operating, Investing, and Financing flows derived from actual ledger settlements</p>
            </div>
            <span className="text-[10px] font-mono text-purple-400 bg-purple-500/15 border border-purple-500/30 px-2.5 py-1 rounded">
              Direct/Indirect Method
            </span>
          </div>

          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-slate-800/50 border border-[#E2E8F0]/60 space-y-2">
              <div className="flex justify-between text-sm font-bold text-cyan-300">
                <span>1. Cash Flows from Operating Activities</span>
                <span className="tabular-nums">{fmtCur(opCash)}</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Cash collections from student subscriptions and B2B invoices minus vendor disbursements, gateway fees, and operating opex.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-800/50 border border-[#E2E8F0]/60 space-y-2">
              <div className="flex justify-between text-sm font-bold text-rose-300">
                <span>2. Cash Flows from Investing Activities</span>
                <span className="tabular-nums">{fmtCur(invCash)}</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Capital expenditures in AI training workstations, computer hardware rig setup, and server infrastructure.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-800/50 border border-[#E2E8F0]/60 space-y-2">
              <div className="flex justify-between text-sm font-bold text-emerald-300">
                <span>3. Cash Flows from Financing Activities</span>
                <span className="tabular-nums">{fmtCur(finCash)}</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Proceeds from equity share issuance, share premium capital subscriptions, and partner capital injections.
              </p>
            </div>

            <div className="flex justify-between py-3 text-base font-black bg-slate-800 px-4 rounded-xl border border-[#E2E8F0]">
              <span>Net Increase / (Decrease) in Cash Position</span>
              <span className={`tabular-nums ${netCashFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {fmtCur(netCashFlow)}
              </span>
            </div>

            <div className="flex justify-between py-3 text-base font-black bg-purple-500/15 border border-purple-500/30 px-4 rounded-xl">
              <span className="text-purple-300">Closing Cash &amp; Cash Equivalents</span>
              <span className="tabular-nums text-purple-300">{fmtCur(closingCash)}</span>
            </div>
          </div>
        </div>
      )}

      {/* D. Complete Trial Balance Ledger */}
      {activeTab === 'tb' && (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-xl">
          <DataTable
            data={trialBalance}
            columns={tbColumns}
            searchPlaceholder="Search trial balance accounts by code, name, or kind..."
            exportFileName="complete_trial_balance"
          />
        </div>
      )}

      {/* E. Financial Visualizations */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl">
            <h3 className="text-sm font-bold text-slate-950 tracking-wide mb-1">Statement Composition</h3>
            <p className="text-xs text-slate-400 mb-4">Revenue, COGS, EBITDA, and Operating Profit Bridge</p>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[
                  { name: 'Revenue', value: totalRev, fill: '#06b6d4' },
                  { name: 'COGS', value: totalCogs, fill: '#f43f5e' },
                  { name: 'Gross Profit', value: grossProfit, fill: '#10b981' },
                  { name: 'Opex', value: totalOpex, fill: '#fb923c' },
                  { name: 'EBITDA', value: ebitda, fill: '#3B82F6' },
                  { name: 'Net Profit', value: netProfit, fill: '#8b5cf6' },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v / 100000).toFixed(1)}L`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', fontSize: '12px' }}
                    formatter={(v: any) => [fmtCur(v), 'Amount']}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {[
                      '#06b6d4', '#f43f5e', '#10b981', '#fb923c', '#3B82F6', '#8b5cf6'
                    ].map((c, i) => (
                      <Cell key={i} fill={c} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl">
            <h3 className="text-sm font-bold text-slate-950 tracking-wide mb-1">Asset &amp; Capital Structure</h3>
            <p className="text-xs text-slate-400 mb-4">Current Assets, Fixed Assets vs Liabilities &amp; Contributed Equity</p>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[
                  { category: 'Current Assets', amount: sumCA, fill: '#3B82F6' },
                  { category: 'Net Fixed Assets', amount: netFA, fill: '#06b6d4' },
                  { category: 'Current Liabilities', amount: sumCL, fill: '#f59e0b' },
                  { category: 'Shareholder Equity', amount: sumEquity + retainedEarnings, fill: '#6366f1' },
                ]}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="category" stroke="#64748b" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v / 100000).toFixed(1)}L`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', fontSize: '12px' }}
                    formatter={(v: any) => [fmtCur(v), 'Amount']}
                  />
                  <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                    {['#3B82F6', '#06b6d4', '#f59e0b', '#6366f1'].map((c, i) => (
                      <Cell key={i} fill={c} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
