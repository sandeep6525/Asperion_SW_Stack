import React, { useState } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { financeService } from '../../../services/financeService';
import { formatCurrency, formatNumber, exportToCsv } from '../../../utils/formatters';
import {
  PieChart as PieChartIcon, Users, Award, Shield, FileText, ArrowRight,
  TrendingUp, Download, Plus, Search, Filter, ShieldCheck, DollarSign,
  Calculator, CheckCircle2, AlertTriangle, Layers, Percent, Sparkles, RefreshCw
} from 'lucide-react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Legend
} from 'recharts';

export const CapTablePage: React.FC = () => {
  const { state, currentRole, refetchState } = useAuth();

  // Active sub-tab
  const [activeTab, setActiveTab] = useState<'captable' | 'waterfall' | 'dilution'>('captable');

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('ALL');

  // Shareholder Modal (Issue / Add Shareholder)
  const [isAddShareholderOpen, setIsAddShareholderOpen] = useState(false);
  const [shName, setShName] = useState('');
  const [shCategory, setShCategory] = useState('Investor');
  const [shClass, setShClass] = useState('Series Seed CCPS');
  const [shShares, setShShares] = useState<number>(5000);
  const [shPrice, setShPrice] = useState<number>(250);
  const [shCommittedCapital, setShCommittedCapital] = useState<number>(1250000);
  const [shRights, setShRights] = useState('1x Non-Participating Preference');
  const [shBoardSeat, setShBoardSeat] = useState(false);

  // Dilution Simulator State
  const [dilutionPreMoney, setDilutionPreMoney] = useState<number>(50000000); // 5.0 Cr
  const [dilutionInvestment, setDilutionInvestment] = useState<number>(10000000); // 1.0 Cr
  const [dilutionEsopExpansion, setDilutionEsopExpansion] = useState<number>(2.0); // +2%
  const [dilutionResult, setDilutionResult] = useState<any>(null);

  // Waterfall Simulator State
  const [waterfallExitVal, setWaterfallExitVal] = useState<number>(100000000); // 10 Cr
  const [waterfallPrefMultiple, setWaterfallPrefMultiple] = useState<number>(1.0); // 1x
  const [waterfallResult, setWaterfallResult] = useState<any>(null);

  // Loading & Alerts
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!state) return null;

  // 1. Persisted Cap Table from State
  const records = state.records || [];
  const investorRecords = records.filter((r: any) => r.module === 'investor');

  // Shareholders data mapped from persisted database records
  const shareholders = investorRecords.map((r: any) => {
    const p = r.payload || {};
    return {
      id: r.id,
      name: p.stakeholder_name || p.title,
      owner: p.owner,
      category: p.owner?.includes('Founder') ? 'Founder' : (p.owner?.includes('Trust') ? 'ESOP Pool' : 'Investor'),
      class: p.instrument || 'Equity Shares',
      shares: Number(p.shares_count || 0),
      pct: Number(p.equity_pct || 0),
      invested: Number(p.committed_capital || 0),
      rights: p.liquidation_preference || 'Common Pari Passu',
      boardSeat: p.board_seat || false,
      votingPct: Number(p.voting_rights_pct || p.equity_pct || 0),
    };
  });

  // Totals & Diluted Calculations
  const totalShares = shareholders.reduce((acc, s) => acc + s.shares, 0) || 100000;
  const totalCapitalCommitted = shareholders.reduce((acc, s) => acc + s.invested, 0);

  const founderShares = shareholders.filter(s => s.category === 'Founder').reduce((acc, s) => acc + s.shares, 0);
  const investorShares = shareholders.filter(s => s.category === 'Investor').reduce((acc, s) => acc + s.shares, 0);
  const esopShares = shareholders.filter(s => s.category === 'ESOP Pool').reduce((acc, s) => acc + s.shares, 0);

  const founderPct = totalShares > 0 ? ((founderShares / totalShares) * 100).toFixed(1) : '80.0';
  const investorPct = totalShares > 0 ? ((investorShares / totalShares) * 100).toFixed(1) : '12.0';
  const esopPct = totalShares > 0 ? ((esopShares / totalShares) * 100).toFixed(1) : '8.0';

  // Capital Structure Cards
  const authorizedCapital = 10000000; // ₹1.0 Cr authorized
  const issuedCapital = totalShares * 10; // ₹10 par value
  const paidUpCapital = totalCapitalCommitted;

  // Chart Data: Ownership Donut
  const ownershipData = [
    { name: 'Founders / Promoters', value: founderShares, fill: '#1D4ED8' },
    { name: 'Seed Institutional VC', value: investorShares, fill: '#3b82f6' },
    { name: 'ESOP Pool Reserve', value: esopShares, fill: '#f59e0b' },
  ];

  // 2. Action: Run Dilution Engine
  const handleRunDilution = async () => {
    try {
      const res = await financeService.calculateEngine('dilution-simulator', {
        pre_money_valuation: dilutionPreMoney,
        investment_amount: dilutionInvestment,
        existing_shares: totalShares,
        founder_shares: founderShares,
        existing_investor_shares: investorShares,
        esop_shares: esopShares,
        new_esop_expansion_pct: dilutionEsopExpansion,
      });
      setDilutionResult(res);
    } catch (err: any) {
      alert(`Dilution calculation error: ${err.message}`);
    }
  };

  // 3. Action: Run Waterfall Engine
  const handleRunWaterfall = async () => {
    try {
      const investorInv = shareholders.filter(s => s.category === 'Investor').reduce((acc, s) => acc + s.invested, 0);
      const res = await financeService.calculateEngine('cap-table-waterfall', {
        exit_valuation: waterfallExitVal,
        investor_preferred_investment: investorInv,
        liquidation_preference_multiplier: waterfallPrefMultiple,
        founder_shares: founderShares,
        investor_shares: investorShares,
        esop_shares: esopShares,
      });
      setWaterfallResult(res);
    } catch (err: any) {
      alert(`Waterfall calculation error: ${err.message}`);
    }
  };

  // 4. Action: Issue / Add Shareholder
  const handleAddShareholder = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const newTotalShares = totalShares + shShares;
      const newPct = Number(((shShares / newTotalShares) * 100).toFixed(2));

      const payload = {
        title: `${shName} (${shClass})`,
        owner: shCategory,
        stakeholder_name: shName,
        instrument: shClass,
        shares_count: shShares,
        equity_pct: newPct,
        committed_capital: shCommittedCapital,
        voting_rights_pct: newPct,
        board_seat: shBoardSeat,
        liquidation_preference: shRights,
      };

      await financeService.createRecord('investor', payload);
      await refetchState();

      setSuccessMsg(`Shareholder ${shName} issued ${formatNumber(shShares)} shares of ${shClass} successfully.`);
      setIsAddShareholderOpen(false);
      setShName('');
    } catch (err: any) {
      setErrorMsg(`Failed to add shareholder: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 5. Action: Export Cap Table
  const handleExportCapTable = () => {
    const data = shareholders.map(s => ({
      'Shareholder Name': s.name,
      'Category': s.category,
      'Share Class': s.class,
      'Shares Held': s.shares,
      'Ownership Percentage': `${s.pct}%`,
      'Committed Capital (INR)': s.invested,
      'Liquidation Preference': s.rights,
      'Board Seat': s.boardSeat ? 'YES' : 'NO'
    }));
    exportToCsv('Asperion_Cap_Table_Master.csv', data);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-slate-800 text-white shadow-lg shadow-xl">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
              Module 12: Equity Capitalization
            </span>
            <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-[#E2E8F0]">
              Total Diluted: {formatNumber(totalShares)} Shares
            </span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white m-0">Cap Table &amp; Liquidation Waterfall</h1>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Equity capitalization table, Series Seed CCPS conversion terms, ESOP pool reserves, dilution modeling, and institutional liquidation waterfalls.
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
            onClick={handleExportCapTable}
            className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all border border-[#E2E8F0]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Register</span>
          </button>

          {['admin', 'approver'].includes(currentRole) && (
            <button
              onClick={() => setIsAddShareholderOpen(true)}
              className="h-9 px-4 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-teal-500/20 cursor-pointer transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Issue Shares</span>
            </button>
          )}
        </div>
      </div>

      {/* Alerts */}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-slate-400 hover:text-white text-xs">✕</button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-slate-400 hover:text-white text-xs">✕</button>
        </div>
      )}

      {/* 4 Primary Equity Capital Structure KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Total Fully Diluted Shares</span>
          <div className="text-2xl font-black text-slate-950 mt-1">{formatNumber(totalShares)}</div>
          <span className="text-[10px] text-blue-400 mt-0.5 block">₹10 Par Value</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Promoter / Founder Holding</span>
          <div className="text-2xl font-black text-emerald-400 mt-1">{founderPct}%</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">{formatNumber(founderShares)} Common Shares</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Seed VC &amp; Angel Syndicate</span>
          <div className="text-2xl font-black text-cyan-400 mt-1">{investorPct}%</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">{formatNumber(investorShares)} CCPS (1x Pref)</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">ESOP Option Pool Reserve</span>
          <div className="text-2xl font-black text-amber-400 mt-1">{esopPct}%</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">{formatNumber(esopShares)} Reserved Options</span>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2">
        <button
          onClick={() => setActiveTab('captable')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'captable'
              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          Institutional Cap Table ({shareholders.length})
        </button>
        <button
          onClick={() => setActiveTab('dilution')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'dilution'
              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          Funding Round Dilution Simulator
        </button>
        <button
          onClick={() => setActiveTab('waterfall')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'waterfall'
              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          Exit Liquidation Waterfall Engine
        </button>
      </div>

      {/* TAB 1: CAP TABLE MASTER & DONUT */}
      {activeTab === 'captable' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Donut Chart */}
            <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-950 uppercase tracking-wider mb-1">Fully Diluted Equity Distribution</h3>
                <p className="text-xs text-slate-400 mb-2">Category-wise shareholding</p>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={ownershipData}
                        innerRadius={50}
                        outerRadius={75}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {ownershipData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0b1528', borderColor: '#334155', borderRadius: '12px' }}
                        formatter={(v: any) => [formatNumber(v) + ' shares', 'Holding']}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="space-y-2 mt-2">
                {ownershipData.map((o) => (
                  <div key={o.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: o.fill }} />
                      <span className="text-slate-300">{o.name}</span>
                    </div>
                    <span className="font-mono text-slate-950 font-bold">{formatNumber(o.value)} shares</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Statutory Capital Breakdown */}
            <div className="lg:col-span-2 p-5 rounded-2xl bg-white border border-[#E2E8F0]">
              <h3 className="text-sm font-bold text-slate-950 uppercase tracking-wider mb-1">Statutory Capital Summary (MCA / Ind AS 32)</h3>
              <p className="text-xs text-slate-400 mb-4">Capital structure per Articles of Association (AoA)</p>

              <div className="grid grid-cols-3 gap-4 mb-4 text-xs font-mono">
                <div className="p-3 rounded-xl bg-slate-900 border border-[#E2E8F0]">
                  <span className="text-slate-400 text-[10px] uppercase block">Authorized Capital</span>
                  <div className="text-base font-bold text-slate-950 mt-1">{formatCurrency(authorizedCapital)}</div>
                  <span className="text-[10px] text-slate-500 font-sans">10,00,000 Equity Shares @ ₹10</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-[#E2E8F0]">
                  <span className="text-slate-400 text-[10px] uppercase block">Issued &amp; Subscribed</span>
                  <div className="text-base font-bold text-blue-400 mt-1">{formatCurrency(issuedCapital)}</div>
                  <span className="text-[10px] text-slate-500 font-sans">{formatNumber(totalShares)} Total Shares</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-[#E2E8F0]">
                  <span className="text-slate-400 text-[10px] uppercase block">Paid-Up Capital &amp; Premium</span>
                  <div className="text-base font-bold text-emerald-400 mt-1">{formatCurrency(paidUpCapital)}</div>
                  <span className="text-[10px] text-slate-500 font-sans">Equity + Series Seed Cash</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-[#E2E8F0] text-xs text-slate-300 space-y-1">
                <div className="flex items-center gap-2 text-blue-400 font-bold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Series Seed CCPS Terms:</span>
                </div>
                <p className="text-slate-400 text-[11px] pl-6 leading-relaxed">
                  0.01% Compulsorily Convertible Preference Shares issued at ₹250.00 share price. Carries 1x non-participating liquidation preference, 1:1 common conversion right, affirmative voting rights, and anti-dilution protections.
                </p>
              </div>
            </div>
          </div>

          {/* Shareholder Table */}
          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-white text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4">Shareholder / Entity</th>
                  <th className="py-3 px-4">Security Class</th>
                  <th className="py-3 px-4 text-right">Shares Held</th>
                  <th className="py-3 px-4 text-right">Ownership (%)</th>
                  <th className="py-3 px-4 text-right">Committed Capital</th>
                  <th className="py-3 px-4">Liquidation Preference &amp; Governance</th>
                  <th className="py-3 px-4">Board Seat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {shareholders.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 font-sans">
                      <div className="font-bold text-slate-950 text-xs">{s.name}</div>
                      <span className="text-[10px] text-slate-400">{s.category}</span>
                    </td>
                    <td className="py-3 px-4 font-sans">
                      <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30 text-[10px] font-medium">
                        {s.class}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-950">
                      {formatNumber(s.shares)}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-blue-400">
                      {s.pct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-950">
                      {formatCurrency(s.invested)}
                    </td>
                    <td className="py-3 px-4 font-sans text-slate-400 text-[11px] max-w-xs">
                      {s.rights}
                    </td>
                    <td className="py-3 px-4 font-sans">
                      {s.boardSeat ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                          Director
                        </span>
                      ) : (
                        <span className="text-slate-500 text-[11px]">Observer / Pro-Rata</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: DILUTION SIMULATOR */}
      {activeTab === 'dilution' && (
        <div className="max-w-3xl mx-auto p-6 rounded-2xl bg-white border border-[#E2E8F0] space-y-5">
          <div className="flex items-center gap-2 pb-2 border-b border-[#E2E8F0]">
            <Calculator className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="text-base font-bold text-slate-950">Institutional Dilution &amp; Cap Table Simulator</h3>
              <p className="text-xs text-slate-400">Model post-money valuation, new shares issued, and founder dilution before signing term sheets.</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Pre-Money Valuation (INR)</label>
              <input
                type="number"
                step="1000000"
                value={dilutionPreMoney}
                onChange={(e) => setDilutionPreMoney(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Proposed Investment Amount (INR)</label>
              <input
                type="number"
                step="1000000"
                value={dilutionInvestment}
                onChange={(e) => setDilutionInvestment(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-blue-400 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">ESOP Pool Expansion (%)</label>
              <input
                type="number"
                step="0.5"
                value={dilutionEsopExpansion}
                onChange={(e) => setDilutionEsopExpansion(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
              />
            </div>
          </div>

          <button
            onClick={handleRunDilution}
            className="w-full py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold uppercase tracking-wider cursor-pointer"
          >
            Compute Post-Money Dilution Model
          </button>

          {dilutionResult && (
            <div className="p-4 rounded-xl bg-slate-950 border border-[#E2E8F0] space-y-3 font-mono text-xs">
              <div className="text-[11px] text-blue-300 font-sans font-bold bg-blue-500/10 p-2.5 rounded-lg border border-blue-500/20">
                {dilutionResult.summary}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="flex justify-between border-b border-[#E2E8F0] pb-1">
                  <span className="text-slate-400 font-sans">Post-Money Valuation:</span>
                  <span className="text-slate-950 font-bold">{formatCurrency(dilutionResult.post_money_valuation)}</span>
                </div>
                <div className="flex justify-between border-b border-[#E2E8F0] pb-1">
                  <span className="text-slate-400 font-sans">Effective Share Price:</span>
                  <span className="text-slate-950 font-bold">{formatCurrency(dilutionResult.effective_share_price)}</span>
                </div>
                <div className="flex justify-between border-b border-[#E2E8F0] pb-1">
                  <span className="text-slate-400 font-sans">New Shares Issued:</span>
                  <span className="text-cyan-400 font-bold">{formatNumber(dilutionResult.new_shares_issued)}</span>
                </div>
                <div className="flex justify-between border-b border-[#E2E8F0] pb-1">
                  <span className="text-slate-400 font-sans">Total Post-Closing Shares:</span>
                  <span className="text-slate-950 font-bold">{formatNumber(dilutionResult.total_post_shares)}</span>
                </div>
              </div>

              <div className="pt-2">
                <span className="text-[11px] font-bold uppercase font-sans text-slate-400 block mb-2">Pro-Forma Ownership Breakdown</span>
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-slate-900 border border-[#E2E8F0]">
                    <span className="text-[10px] font-sans text-slate-400 block">Founders</span>
                    <span className="text-sm font-bold text-emerald-400">{dilutionResult.founder_post_ownership_pct}%</span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-900 border border-[#E2E8F0]">
                    <span className="text-[10px] font-sans text-slate-400 block">New Investors</span>
                    <span className="text-sm font-bold text-blue-400">{dilutionResult.new_investor_ownership_pct}%</span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-900 border border-[#E2E8F0]">
                    <span className="text-[10px] font-sans text-slate-400 block">Existing Seed VCs</span>
                    <span className="text-sm font-bold text-cyan-400">{dilutionResult.existing_investor_post_pct}%</span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-900 border border-[#E2E8F0]">
                    <span className="text-[10px] font-sans text-slate-400 block">Total ESOP</span>
                    <span className="text-sm font-bold text-amber-400">{dilutionResult.total_esop_post_pct}%</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: WATERFALL ANALYSIS */}
      {activeTab === 'waterfall' && (
        <div className="max-w-3xl mx-auto p-6 rounded-2xl bg-white border border-[#E2E8F0] space-y-5">
          <div className="flex items-center gap-2 pb-2 border-b border-[#E2E8F0]">
            <DollarSign className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="text-base font-bold text-slate-950">Exit Liquidation Waterfall Engine</h3>
              <p className="text-xs text-slate-400">Simulate M&amp;A or IPO liquidation payouts across 1x preference hurdles vs full common conversion.</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Exit Enterprise / Equity Valuation (INR)</label>
              <input
                type="number"
                step="10000000"
                value={waterfallExitVal}
                onChange={(e) => setWaterfallExitVal(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Liquidation Preference Multiple</label>
              <select
                value={waterfallPrefMultiple}
                onChange={(e) => setWaterfallPrefMultiple(Number(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
              >
                <option value={1.0}>1.0x Non-Participating (Standard)</option>
                <option value={1.5}>1.5x Non-Participating</option>
                <option value={2.0}>2.0x Non-Participating</option>
              </select>
            </div>
          </div>

          <button
            onClick={handleRunWaterfall}
            className="w-full py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold uppercase tracking-wider cursor-pointer"
          >
            Execute Liquidation Waterfall Model
          </button>

          {waterfallResult && (
            <div className="p-4 rounded-xl bg-slate-950 border border-[#E2E8F0] space-y-3 font-mono text-xs">
              <div className="p-2.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 font-sans text-xs">
                <span className="font-bold">Scenario Triggered: </span>{waterfallResult.distribution_scenario}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-slate-900 border border-[#E2E8F0]">
                  <span className="text-[10px] text-slate-400 font-sans block">Founder Proceeds</span>
                  <div className="text-base font-bold text-emerald-400 mt-1">{formatCurrency(waterfallResult.founder_proceeds)}</div>
                  <span className="text-[10px] text-slate-400 font-sans">{waterfallResult.founder_proceeds_pct}% of Exit</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-[#E2E8F0]">
                  <span className="text-[10px] text-slate-400 font-sans block">Investor Payout</span>
                  <div className="text-base font-bold text-blue-400 mt-1">{formatCurrency(waterfallResult.investor_proceeds)}</div>
                  <span className="text-[10px] text-blue-300 font-sans">{waterfallResult.investor_moic}x MOIC Return</span>
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-[#E2E8F0]">
                  <span className="text-[10px] text-slate-400 font-sans block">ESOP Pool Payout</span>
                  <div className="text-base font-bold text-amber-400 mt-1">{formatCurrency(waterfallResult.esop_proceeds)}</div>
                  <span className="text-[10px] text-slate-400 font-sans">{waterfallResult.esop_proceeds_pct}% of Exit</span>
                </div>
              </div>

              <div className="text-[11px] text-slate-400 font-sans pt-1">
                Effective Share Price at Exit: <span className="font-bold text-slate-950 font-mono">{formatCurrency(waterfallResult.effective_share_price)}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL: ISSUE / ADD SHAREHOLDER */}
      {isAddShareholderOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl text-slate-900">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-bold">Issue Shares / Add Shareholder</h3>
              </div>
              <button onClick={() => setIsAddShareholderOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleAddShareholder} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Shareholder Name / Entity</label>
                  <input
                    type="text"
                    placeholder="e.g. Nexus Angel Syndicate"
                    value={shName}
                    onChange={(e) => setShName(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Category</label>
                  <select
                    value={shCategory}
                    onChange={(e) => setShCategory(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                  >
                    <option value="Investor">Institutional VC / Angel</option>
                    <option value="Founder">Founder / Key Promoter</option>
                    <option value="ESOP Pool">ESOP Trust Beneficiary</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Security Class</label>
                  <select
                    value={shClass}
                    onChange={(e) => setShClass(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                  >
                    <option value="Series Seed CCPS">Series Seed CCPS</option>
                    <option value="Equity Shares (Common)">Equity Shares (Common)</option>
                    <option value="Option Pool Reserve">Option Pool Reserve</option>
                    <option value="i-SAFE Convertible Note">i-SAFE Convertible Note</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Number of Shares</label>
                  <input
                    type="number"
                    min="1"
                    value={shShares}
                    onChange={(e) => setShShares(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono font-bold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Committed Capital (INR)</label>
                  <input
                    type="number"
                    min="0"
                    step="10000"
                    value={shCommittedCapital}
                    onChange={(e) => setShCommittedCapital(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Liquidation Preference Rights</label>
                  <input
                    type="text"
                    value={shRights}
                    onChange={(e) => setShRights(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="boardSeatCheckbox"
                  checked={shBoardSeat}
                  onChange={(e) => setShBoardSeat(e.target.checked)}
                  className="rounded bg-slate-900 border-[#E2E8F0] text-blue-500"
                />
                <label htmlFor="boardSeatCheckbox" className="text-slate-300">
                  Grant Board Director Seat / Affirmative Voting Rights
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddShareholderOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold uppercase tracking-wider"
                >
                  {isSubmitting ? 'Issuing...' : 'Issue Shares'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
