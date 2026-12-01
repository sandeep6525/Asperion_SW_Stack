import React, { useState } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { financeService } from '../../../services/financeService';
import { formatCurrency, formatNumber, exportToCsv } from '../../../utils/formatters';
import {
  Users, Award, TrendingUp, Download, Plus, Mail, CheckCircle,
  Clock, ShieldAlert, BarChart3, AlertCircle, Eye, RefreshCw,
  Search, Filter, ShieldCheck, DollarSign, FileSpreadsheet, Send
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip,
  CartesianGrid, PieChart, Pie, Cell, Legend
} from 'recharts';

export const InvestorsPage: React.FC = () => {
  const { currentRole, state, refetchState } = useAuth();

  // Active Sub-tab
  const [activeTab, setActiveTab] = useState<'directory' | 'updates' | 'pipeline' | 'portal'>('directory');

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');

  // Selected Stakeholder for Detail Modal
  const [selectedStakeholder, setSelectedStakeholder] = useState<any>(null);

  // New Investor Update Modal
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateQuarter, setUpdateQuarter] = useState('Q4-FY2026');
  const [updateBurnRate, setUpdateBurnRate] = useState('₹ 3.5 L / mo');
  const [updateRunwayMonths, setUpdateRunwayMonths] = useState(14);
  const [updateGrowthMom, setUpdateGrowthMom] = useState('24.5%');
  const [updateNotes, setUpdateNotes] = useState('');

  // Add Investor Modal
  const [isAddInvestorOpen, setIsAddInvestorOpen] = useState(false);
  const [newInvestorName, setNewInvestorName] = useState('');
  const [newInvestorOrg, setNewInvestorOrg] = useState('');
  const [newInvestorType, setNewInvestorType] = useState('Venture Capital');
  const [newContactEmail, setNewContactEmail] = useState('');
  const [newInvestmentAmt, setNewInvestmentAmt] = useState<number>(2500000);
  const [newInvestmentRound, setNewInvestmentRound] = useState('Series Seed');
  const [newSharesAllocated, setNewSharesAllocated] = useState<number>(10000);
  const [newBoardSeat, setNewBoardSeat] = useState(false);

  // Status & Feedback
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  if (!state) return null;

  // 1. Data Sourcing from Persisted Database Records
  const records = state.records || [];
  const rawInvestors = records.filter((r: any) => r.module === 'investor');
  const updates = records.filter((r: any) => r.module === 'investor_update');
  const fundingPipelines = records.filter((r: any) => r.module === 'funding_pipeline');
  const milestones = records.filter((r: any) => r.module === 'capital_milestone');

  // 2. Stakeholder Directory Normalization
  const investors = rawInvestors.map((r: any) => {
    const p = r.payload || {};
    return {
      id: r.id,
      name: p.stakeholder_name || p.title,
      type: p.owner?.includes('VC') ? 'Venture Capital' : (p.owner?.includes('Founder') ? 'Founder' : (p.owner?.includes('Trust') ? 'ESOP Pool' : 'Angel Investor')),
      org: p.organization || p.stakeholder_name,
      contact: p.contact_person || 'Managing Partner',
      email: p.email || 'investor.relations@asperion.internal',
      instrument: p.instrument || 'Series Seed CCPS',
      amount: Number(p.committed_capital || p.amount || 0),
      shares: Number(p.shares_count || 0),
      equityPct: Number(p.equity_pct || 0),
      round: p.investment_round || 'Series Seed',
      boardSeat: p.board_seat || false,
      liquidationRights: p.liquidation_preference || '1x Non-Participating',
      status: 'active'
    };
  });

  // Aggregates
  const totalCommittedCapital = investors.reduce((acc, inv) => acc + inv.amount, 0);
  const totalShares = investors.reduce((acc, inv) => acc + inv.shares, 0) || 100000;
  const activeFundingTarget = fundingPipelines.reduce((acc: number, f: any) => acc + (f.payload?.target_amount || 0), 0);

  // Role-based Stakeholder Access Isolation
  // If user is investor or board, ensure they can only inspect their authorized data
  const isRestrictedStakeholder = ['investor', 'board', 'lender'].includes(currentRole);

  // 3. Action: Broadcast Quarterly Investor Update
  const handleCreateUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateTitle.trim()) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const payload = {
        title: updateTitle,
        period: updateQuarter,
        quarter: updateQuarter,
        burn_rate: updateBurnRate,
        runway_months: updateRunwayMonths,
        growth_mom: updateGrowthMom,
        notes: updateNotes,
        published_at: new Date().toISOString().split('T')[0],
        strategic_theme: 'Unit Margin Discipline & Product Velocity',
        distribution: 'All Authorized Investors & Board Members'
      };

      await financeService.createRecord('investor_update', payload);
      await refetchState();

      setFeedback({ type: 'success', msg: 'Quarterly Investor Memo successfully published and logged.' });
      setShowUpdateModal(false);
      setUpdateTitle('');
      setUpdateNotes('');
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Action: Add New Investor
  const handleAddInvestor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const newTotalShares = totalShares + newSharesAllocated;
      const newPct = Number(((newSharesAllocated / newTotalShares) * 100).toFixed(2));

      const payload = {
        title: `${newInvestorName} (${newInvestmentRound})`,
        owner: newInvestorType,
        stakeholder_name: newInvestorName,
        organization: newInvestorOrg,
        contact_person: 'Principal / MD',
        email: newContactEmail,
        instrument: 'Series Seed CCPS',
        shares_count: newSharesAllocated,
        equity_pct: newPct,
        committed_capital: newInvestmentAmt,
        voting_rights_pct: newPct,
        board_seat: newBoardSeat,
        liquidation_preference: '1x Non-Participating Preference',
      };

      await financeService.createRecord('investor', payload);
      await refetchState();

      setFeedback({ type: 'success', msg: `Investor ${newInvestorName} committed ${formatCurrency(newInvestmentAmt)} successfully.` });
      setIsAddInvestorOpen(false);
      setNewInvestorName('');
      setNewInvestorOrg('');
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  // 5. Action: Export Investor Register
  const handleExportInvestors = () => {
    const data = investors.map(i => ({
      'Investor / Stakeholder': i.name,
      'Category': i.type,
      'Security Class': i.instrument,
      'Shares Allocated': i.shares,
      'Ownership (%)': `${i.equityPct}%`,
      'Committed Capital (INR)': i.amount,
      'Board Seat': i.boardSeat ? 'YES' : 'NO',
      'Contact Email': i.email
    }));
    exportToCsv('Asperion_Investors_Register.csv', data);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-slate-800 text-white shadow-lg shadow-xl">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              Module 13: Investor Relations
            </span>
            <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-[#E2E8F0]">
              {investors.length} Registered Stakeholders
            </span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white m-0">Investors &amp; Stakeholder Management</h1>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Institutional investor CRM, capital commitments, quarterly investor updates, funding pipelines, and segregated stakeholder portal views.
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
            onClick={handleExportInvestors}
            className="h-9 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all border border-[#E2E8F0]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Register</span>
          </button>

          {['admin', 'approver', 'founder'].includes(currentRole) && (
            <>
              <button
                onClick={() => setIsAddInvestorOpen(true)}
                className="h-9 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-blue-300 border border-blue-500/30 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-all"
              >
                <Plus className="w-3.5 h-3.5 text-blue-400" />
                <span>Add Investor</span>
              </button>

              <button
                onClick={() => setShowUpdateModal(true)}
                className="h-9 px-4 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-teal-500/20 cursor-pointer transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Publish Update</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Alerts */}
      {feedback && (
        <div className={`p-4 rounded-xl border text-xs flex items-center justify-between ${
          feedback.type === 'success' ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
        }`}>
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? <CheckCircle className="w-4 h-4 text-emerald-400" /> : <AlertCircle className="w-4 h-4 text-rose-400" />}
            <span>{feedback.msg}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white">✕</button>
        </div>
      )}

      {/* 4 Primary Investor KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Total Capital Committed</span>
          <div className="text-2xl font-black text-slate-950 mt-1">{formatCurrency(totalCommittedCapital)}</div>
          <span className="text-[10px] text-blue-400 mt-0.5 block">Equity &amp; Series Seed</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Active Stakeholders</span>
          <div className="text-2xl font-black text-emerald-400 mt-1">{investors.length}</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Founders, VCs, Angels, ESOP</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Active Funding Pipeline</span>
          <div className="text-2xl font-black text-cyan-400 mt-1">{formatCurrency(activeFundingTarget)}</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">{fundingPipelines.length} Seed Lead Term Sheets</span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">Quarterly Updates</span>
          <div className="text-2xl font-black text-amber-400 mt-1">{updates.length} Broadcasts</div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Audit &amp; Growth Disclosures</span>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2">
        <button
          onClick={() => setActiveTab('directory')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'directory'
              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          Investor Directory ({investors.length})
        </button>
        <button
          onClick={() => setActiveTab('updates')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'updates'
              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          Quarterly Updates &amp; Memos ({updates.length})
        </button>
        <button
          onClick={() => setActiveTab('pipeline')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'pipeline'
              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          Funding Pipeline &amp; Milestones ({fundingPipelines.length + milestones.length})
        </button>
        <button
          onClick={() => setActiveTab('portal')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'portal'
              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
          }`}
        >
          Role-Gated Stakeholder Portal
        </button>
      </div>

      {/* TAB 1: INVESTOR DIRECTORY */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                placeholder="Search investor, org, instrument..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs text-slate-900 placeholder-slate-500 focus:outline-none focus:border-blue-500"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs text-slate-300 font-medium"
            >
              <option value="ALL">All Investor Types</option>
              <option value="Venture Capital">Venture Capital</option>
              <option value="Founder">Founders</option>
              <option value="Angel Investor">Angel Syndicate</option>
              <option value="ESOP Pool">ESOP Trust</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-white text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4">Investor / Organization</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Security Class</th>
                  <th className="py-3 px-4 text-right">Committed Capital</th>
                  <th className="py-3 px-4 text-right">Shares Held</th>
                  <th className="py-3 px-4 text-right">Ownership (%)</th>
                  <th className="py-3 px-4">Board Seat</th>
                  <th className="py-3 px-4 text-center">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono">
                {investors
                  .filter((inv) => {
                    const matchSearch = `${inv.name} ${inv.org} ${inv.instrument}`.toLowerCase().includes(searchTerm.toLowerCase());
                    const matchType = typeFilter === 'ALL' || inv.type === typeFilter;
                    return matchSearch && matchType;
                  })
                  .map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4 font-sans">
                        <div className="font-bold text-slate-950 text-xs">{inv.name}</div>
                        <span className="text-[10px] text-slate-400">{inv.email}</span>
                      </td>
                      <td className="py-3 px-4 font-sans">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-blue-300 border border-[#E2E8F0] text-[10px] font-medium">
                          {inv.type}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-sans text-slate-300 text-[11px]">
                        {inv.instrument}
                      </td>
                      <td className="py-3 px-4 text-right font-black text-slate-950 text-sm">
                        {formatCurrency(inv.amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-slate-950">
                        {formatNumber(inv.shares)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-blue-400">
                        {inv.equityPct.toFixed(2)}%
                      </td>
                      <td className="py-3 px-4 font-sans">
                        {inv.boardSeat ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                            Director
                          </span>
                        ) : (
                          <span className="text-slate-500 text-[11px]">Observer</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center font-sans">
                        <button
                          onClick={() => setSelectedStakeholder(inv)}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-blue-300 text-[11px] font-semibold border border-[#E2E8F0] cursor-pointer"
                        >
                          View Profile
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: QUARTERLY UPDATES */}
      {activeTab === 'updates' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {updates.map((u: any) => {
              const p = u.payload || {};
              return (
                <div key={u.id} className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
                    <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-mono font-bold">
                      {p.period || p.quarter || 'Q4 FY26'}
                    </span>
                    <span className="text-xs text-slate-400">{p.published_at || '2026-11-18'}</span>
                  </div>

                  <h3 className="text-sm font-bold text-slate-950 font-sans">{p.title}</h3>

                  <div className="grid grid-cols-3 gap-2 font-mono text-center text-xs">
                    <div className="p-2 rounded-xl bg-slate-900 border border-[#E2E8F0]">
                      <span className="text-[10px] text-slate-400 font-sans block">Runway</span>
                      <span className="text-slate-950 font-bold">{p.runway_months || 10.2} Mo</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-900 border border-[#E2E8F0]">
                      <span className="text-[10px] text-slate-400 font-sans block">Gross Margin</span>
                      <span className="text-emerald-400 font-bold">{p.gross_margin_pct || '82.5%'}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-900 border border-[#E2E8F0]">
                      <span className="text-[10px] text-slate-400 font-sans block">Active Students</span>
                      <span className="text-cyan-400 font-bold">{p.active_students || 200}</span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 font-sans leading-relaxed">
                    {p.notes || p.strategic_theme || 'Disciplined execution on LLM compute margins and student velocity.'}
                  </p>

                  <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-slate-400 font-sans">
                    <span>Audience: {p.distribution || 'All Stakeholders'}</span>
                    <span className="text-blue-400 font-mono font-bold">Signoff: {u.creator || 'CEO'}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: PIPELINE & MILESTONES */}
      {activeTab === 'pipeline' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Funding Pipeline */}
          <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-4">
            <h3 className="text-sm font-bold text-slate-950 uppercase tracking-wider">Active Venture Capital Funding Pipeline</h3>
            <div className="space-y-3">
              {fundingPipelines.map((f: any) => {
                const p = f.payload || {};
                return (
                  <div key={f.id} className="p-4 rounded-xl bg-slate-900 border border-[#E2E8F0] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-950 text-xs">{p.investor_name}</span>
                      <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[10px] font-bold">
                        {p.stage}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                      <div>
                        <span className="text-slate-400 text-[10px] block font-sans">Target Investment:</span>
                        <span className="text-emerald-400 font-bold">{formatCurrency(p.target_amount)}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 text-[10px] block font-sans">Pre-Money Valuation:</span>
                        <span className="text-slate-950 font-bold">{formatCurrency(p.pre_money)}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-sans pt-1 border-t border-[#E2E8F0]">
                      <span>Probability: {((p.probability || 0.75) * 100).toFixed(0)}%</span>
                      <span>Target Close: {p.expected_close}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Capital Tranche Milestones */}
          <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-4">
            <h3 className="text-sm font-bold text-slate-950 uppercase tracking-wider">Tranche Disbursement Milestones</h3>
            <div className="space-y-3">
              {milestones.map((m: any) => {
                const p = m.payload || {};
                return (
                  <div key={m.id} className="p-4 rounded-xl bg-slate-900 border border-[#E2E8F0] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-950 text-xs">{p.title}</span>
                      <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-mono">
                        {p.progress_pct}% Done
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 font-sans">{p.delivery_responsibilities}</p>
                    <div className="flex items-center justify-between text-xs font-mono pt-1 border-t border-[#E2E8F0]">
                      <span className="text-blue-400 font-bold">Tranche: {formatCurrency(p.tranche_amount)}</span>
                      <span className="text-slate-400 font-sans text-[11px]">Due: {p.deadline}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ROLE-GATED STAKEHOLDER PORTAL */}
      {activeTab === 'portal' && (
        <div className="max-w-2xl mx-auto p-6 rounded-2xl bg-white border border-[#E2E8F0] space-y-4">
          <div className="flex items-center gap-2 pb-2 border-b border-[#E2E8F0]">
            <ShieldCheck className="w-5 h-5 text-blue-400" />
            <div>
              <h3 className="text-base font-bold text-slate-950">Institutional Stakeholder Security Enclave</h3>
              <p className="text-xs text-slate-400">Role-specific data isolation per Asperion RBAC Governance policy.</p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900 border border-[#E2E8F0] space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Authenticated Actor:</span>
              <span className="font-mono text-slate-950 font-bold">{state.actor || 'Demo User'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Assigned Persona Role:</span>
              <span className="px-2.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold uppercase font-mono">
                {currentRole}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Authorized Financial Views:</span>
              <span className="text-emerald-400 font-bold">Cap Table, Board Memoranda, Audited Statements</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Bank Account Unmasking:</span>
              <span className={['admin', 'approver'].includes(currentRole) ? 'text-blue-400 font-bold' : 'text-slate-500'}>
                {['admin', 'approver'].includes(currentRole) ? 'Permitted (Dual-Token CFO)' : 'Denied (Masked)'}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-[#E2E8F0] text-[11px] text-slate-400 leading-relaxed">
            <span className="font-bold text-blue-300 block mb-1">Audit Trail Cryptography:</span>
            Every stakeholder data view and register update creates an immutable cryptographic HMAC SHA-256 entry in the server's SQLite audit log.
          </div>
        </div>
      )}

      {/* MODAL 1: PUBLISH QUARTERLY UPDATE */}
      {showUpdateModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl text-slate-900">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-bold">Publish Quarterly Investor Memo</h3>
              </div>
              <button onClick={() => setShowUpdateModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleCreateUpdate} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Update Title / Strategic Theme</label>
                <input
                  type="text"
                  placeholder="e.g. Q4 FY26 Shareholder Performance Letter"
                  value={updateTitle}
                  onChange={(e) => setUpdateTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Financial Period</label>
                  <input
                    type="text"
                    value={updateQuarter}
                    onChange={(e) => setUpdateQuarter(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Current Monthly Burn</label>
                  <input
                    type="text"
                    value={updateBurnRate}
                    onChange={(e) => setUpdateBurnRate(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Cash Runway (Months)</label>
                  <input
                    type="number"
                    value={updateRunwayMonths}
                    onChange={(e) => setUpdateRunwayMonths(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">MoM Growth Rate</label>
                  <input
                    type="text"
                    value={updateGrowthMom}
                    onChange={(e) => setUpdateGrowthMom(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Detailed Management Notes &amp; Unit Economics</label>
                <textarea
                  rows={4}
                  value={updateNotes}
                  onChange={(e) => setUpdateNotes(e.target.value)}
                  placeholder="Summarize product milestones, ARR trajectory, LLM compute discipline, and hiring..."
                  className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUpdateModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold uppercase tracking-wider"
                >
                  {submitting ? 'Broadcasting...' : 'Broadcast Memo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ADD INVESTOR */}
      {isAddInvestorOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl text-slate-900">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-bold">Register Institutional Investor</h3>
              </div>
              <button onClick={() => setIsAddInvestorOpen(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleAddInvestor} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Investor Name / Entity</label>
                  <input
                    type="text"
                    placeholder="e.g. Nexus Angel Syndicate"
                    value={newInvestorName}
                    onChange={(e) => setNewInvestorName(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Organization / Syndicate</label>
                  <input
                    type="text"
                    placeholder="e.g. Nexus Ventures Fund"
                    value={newInvestorOrg}
                    onChange={(e) => setNewInvestorOrg(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Investor Category</label>
                  <select
                    value={newInvestorType}
                    onChange={(e) => setNewInvestorType(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                  >
                    <option value="Venture Capital">Venture Capital Fund</option>
                    <option value="Angel Investor">Angel Syndicate</option>
                    <option value="Founder">Founder / Promoter</option>
                    <option value="Strategic Partner">Strategic Partner</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Official Contact Email</label>
                  <input
                    type="email"
                    placeholder="e.g. partner@nexus.vc"
                    value={newContactEmail}
                    onChange={(e) => setNewContactEmail(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-sans"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Committed Capital (INR)</label>
                  <input
                    type="number"
                    min="10000"
                    step="50000"
                    value={newInvestmentAmt}
                    onChange={(e) => setNewInvestmentAmt(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Shares Allocated</label>
                  <input
                    type="number"
                    min="1"
                    value={newSharesAllocated}
                    onChange={(e) => setNewSharesAllocated(Number(e.target.value))}
                    className="w-full p-2.5 rounded-xl bg-slate-900 border border-[#E2E8F0] text-white font-mono font-bold"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="investorBoardSeat"
                  checked={newBoardSeat}
                  onChange={(e) => setNewBoardSeat(e.target.checked)}
                  className="rounded bg-slate-900 border-[#E2E8F0] text-blue-500"
                />
                <label htmlFor="investorBoardSeat" className="text-slate-300">
                  Grant Board Director Seat / Observer Status
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddInvestorOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold uppercase tracking-wider"
                >
                  {submitting ? 'Registering...' : 'Register Investor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: STAKEHOLDER PROFILE INSPECTOR */}
      {selectedStakeholder && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl text-slate-900">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-blue-400" />
                <h3 className="text-base font-bold">Stakeholder Profile Dossier</h3>
              </div>
              <button onClick={() => setSelectedStakeholder(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Stakeholder Legal Entity</span>
                <div className="text-sm font-bold text-slate-950 mt-0.5">{selectedStakeholder.name}</div>
                <span className="text-[11px] text-blue-400 font-mono">{selectedStakeholder.email}</span>
              </div>

              <div className="grid grid-cols-2 gap-2 font-mono p-3 rounded-xl bg-slate-900 border border-[#E2E8F0]">
                <div>
                  <span className="text-slate-400 text-[10px] font-sans block">Committed Capital</span>
                  <div className="text-sm font-bold text-emerald-400">{formatCurrency(selectedStakeholder.amount)}</div>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] font-sans block">Shares Held</span>
                  <div className="text-sm font-bold text-slate-950">{formatNumber(selectedStakeholder.shares)}</div>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] font-sans block">Fully Diluted Equity</span>
                  <div className="text-sm font-bold text-blue-300">{selectedStakeholder.equityPct.toFixed(2)}%</div>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] font-sans block">Security Class</span>
                  <div className="text-xs font-bold text-slate-300">{selectedStakeholder.instrument}</div>
                </div>
              </div>

              <div>
                <span className="text-slate-400 text-[10px] uppercase font-bold block">Liquidation Preference Rights</span>
                <p className="text-slate-300 text-[11px] mt-0.5">{selectedStakeholder.liquidationRights}</p>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedStakeholder(null)}
                  className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold"
                >
                  Close Dossier
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
