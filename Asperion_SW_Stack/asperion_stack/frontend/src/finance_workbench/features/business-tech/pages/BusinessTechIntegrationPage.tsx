import React, { useState, useMemo } from 'react';
import { useAuth } from '../../auth/context/AuthContext';
import { financeService } from '../../../services/financeService';
import { formatCurrency, exportToCsv } from '../../../utils/formatters';
import {
  Layers,
  Cpu,
  Plus,
  Edit2,
  Archive,
  DollarSign,
  TrendingUp,
  Server,
  Cloud,
  CheckCircle,
  AlertTriangle,
  RotateCw,
  Search,
  Filter,
  Download,
  Calendar,
  Building,
  Layers2,
  Trash2,
  Check,
  X,
  PieChart as PieChartIcon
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
  Cell,
  LineChart,
  Line,
} from 'recharts';

const COLORS = ['#1D4ED8', '#0284c7', '#6366f1', '#8b5cf6', '#f59e0b', '#ec4899', '#10b981'];

export const BusinessTechIntegrationPage: React.FC = () => {
  const { state, refetchState, currentRole } = useAuth();

  const [activeTab, setActiveTab] = useState<'segments' | 'tech_infra' | 'budgets' | 'matrix'>('segments');
  const [selectedSegmentFilter, setSelectedSegmentFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Modals state
  const [showSegmentModal, setShowSegmentModal] = useState<boolean>(false);
  const [editingSegment, setEditingSegment] = useState<any | null>(null);
  const [segmentName, setSegmentName] = useState<string>('');
  const [segmentDesc, setSegmentDesc] = useState<string>('');

  const [showTechModal, setShowTechModal] = useState<boolean>(false);
  const [techTitle, setTechTitle] = useState<string>('');
  const [techProvider, setTechProvider] = useState<string>('CoreWeave / RunPod Cluster');
  const [techMonthlyCost, setTechMonthlyCost] = useState<number>(50000);
  const [techQueries, setTechQueries] = useState<number>(500000);
  const [techSla, setTechSla] = useState<number>(99.95);
  const [techCategory, setTechCategory] = useState<string>('Dedicated GPU Compute');

  const [showBudgetModal, setShowBudgetModal] = useState<boolean>(false);
  const [budgetTitle, setBudgetTitle] = useState<string>('');
  const [budgetSegment, setBudgetSegment] = useState<string>('YuktiPrep');
  const [budgetAmount, setBudgetAmount] = useState<number>(200000);
  const [budgetCategory, setBudgetCategory] = useState<string>('AI and cloud costs');
  const [budgetPeriod, setBudgetPeriod] = useState<string>('2026-Q4');

  const canManage = ['admin', 'approver', 'cfo', 'founder'].includes(currentRole || '');

  const showToast = (type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetchState();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  // Derive Segments
  const segments = useMemo(() => {
    return state?.all_segments || [
      { name: 'Corporate', description: 'Headquarters, treasury, general administration, executive & statutory operations' },
      { name: 'YuktiPrep', description: 'Retail B2C EdTech platform, student test-prep subscriptions & LMS' },
      { name: 'Services', description: 'B2B enterprise consulting, bespoke AI model deployment & implementation' },
      { name: 'Asperion AI Studio', description: 'Self-serve developer API platform, generative inference tokens & fine-tuning' },
      { name: 'YuktiEnterprise', description: 'Higher-ed institutional university licenses, campus ERP integration & LMS contracts' },
    ];
  }, [state]);

  // Derive Budgets & Tech Expenses from Records
  const allRecords = useMemo(() => state?.records || [], [state]);

  const budgetRecords = useMemo(() => {
    return allRecords.filter((r: any) => r.module === 'budget');
  }, [allRecords]);

  const computeRecords = useMemo(() => {
    return allRecords.filter((r: any) => r.module === 'compute_delivery');
  }, [allRecords]);

  // Financial Segment Aggregations from Real State
  const segmentPerformanceData = useMemo(() => {
    return segments.map(seg => {
      const segStmt = state?.segments?.[seg.name];
      const tb = segStmt?.trial_balance || [];
      const revenue = tb.filter((r: any) => ['revenue', 'income'].includes((r.kind || '').toLowerCase())).reduce((s: number, r: any) => s + r.balance, 0);
      const expenses = tb.filter((r: any) => (r.kind || '').toLowerCase() === 'expense').reduce((s: number, r: any) => s + r.balance, 0);
      const assets = tb.filter((r: any) => (r.kind || '').toLowerCase() === 'asset').reduce((s: number, r: any) => s + r.balance, 0);
      const profit = revenue - expenses;
      const margin = revenue > 0 ? (profit / revenue) * 100 : 0;

      // Budget for this segment
      const budgeted = budgetRecords
        .filter((b: any) => b.payload?.segment?.toLowerCase() === seg.name.toLowerCase())
        .reduce((s: number, b: any) => s + Number(b.payload?.budgeted_amount || 0), 0);

      return {
        name: seg.name,
        description: seg.description || '',
        revenue,
        expenses,
        profit,
        assets,
        margin: Math.round(margin * 10) / 10,
        budgeted,
        growth: '+18.4%',
        cac: seg.name === 'YuktiPrep' ? '₹ 1,450' : '₹ 8,200',
        archived: (seg as any).archived || false,
      };
    });
  }, [segments, state, budgetRecords]);

  // Filtered performance
  const filteredSegments = useMemo(() => {
    return segmentPerformanceData.filter(s => {
      const matchesSearch = s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesSeg = selectedSegmentFilter === 'ALL' || s.name === selectedSegmentFilter;
      return matchesSearch && matchesSeg;
    });
  }, [segmentPerformanceData, searchQuery, selectedSegmentFilter]);

  // Total Revenue, Expense, Budget
  const totalRevenue = useMemo(() => segmentPerformanceData.reduce((s, itm) => s + itm.revenue, 0), [segmentPerformanceData]);
  const totalExpenses = useMemo(() => segmentPerformanceData.reduce((s, itm) => s + itm.expenses, 0), [segmentPerformanceData]);
  const totalBudgeted = useMemo(() => segmentPerformanceData.reduce((s, itm) => s + itm.budgeted, 0), [segmentPerformanceData]);
  const totalTechMonthly = useMemo(() => {
    return computeRecords.reduce((s: number, r: any) => s + Number(r.payload?.monthly_cost || 0), 0);
  }, [computeRecords]);

  // Actions: Add/Edit Segment
  const handleSaveSegment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!segmentName.trim()) return;

    try {
      if (editingSegment) {
        await financeService.updateSegment({
          name: editingSegment.name,
          new_name: segmentName.trim(),
          description: segmentDesc.trim(),
        });
        showToast('success', `Segment '${segmentName}' updated successfully`);
      } else {
        await financeService.createSegment({
          name: segmentName.trim(),
          description: segmentDesc.trim(),
        });
        showToast('success', `Segment '${segmentName}' created successfully`);
      }
      setShowSegmentModal(false);
      setEditingSegment(null);
      setSegmentName('');
      setSegmentDesc('');
      await refetchState();
    } catch (err: any) {
      showToast('error', err.response?.data?.error || err.message || 'Operation failed');
    }
  };

  const handleArchiveSegment = async (name: string, currentlyArchived: boolean) => {
    try {
      await financeService.archiveSegment({ name, archived: !currentlyArchived });
      showToast('success', `Segment '${name}' ${currentlyArchived ? 'restored' : 'archived'}`);
      await refetchState();
    } catch (err: any) {
      showToast('error', err.response?.data?.error || err.message || 'Operation failed');
    }
  };

  // Action: Add Tech Expense
  const handleSaveTechExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!techTitle.trim()) return;

    try {
      const unitCost = techQueries > 0 ? Math.round((techMonthlyCost / techQueries) * 1000) / 1000 : 0.05;
      await financeService.createRecord('compute_delivery', {
        title: techTitle.trim(),
        owner: 'Infrastructure Engineering Lead',
        service_type: techCategory,
        monthly_cost: Number(techMonthlyCost),
        monthly_queries: Number(techQueries),
        unit_cost_per_query: unitCost,
        uptime_sla_pct: Number(techSla),
        infrastructure_provider: techProvider.trim(),
      });
      showToast('success', 'Technology infrastructure expense recorded');
      setShowTechModal(false);
      setTechTitle('');
      await refetchState();
    } catch (err: any) {
      showToast('error', err.response?.data?.error || err.message || 'Operation failed');
    }
  };

  // Action: Add Budget
  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!budgetTitle.trim()) return;

    try {
      await financeService.createRecord('budget', {
        title: budgetTitle.trim(),
        owner: 'Division General Manager',
        segment: budgetSegment,
        category: budgetCategory,
        budgeted_amount: Number(budgetAmount),
        period: budgetPeriod,
        notes: 'Enterprise authorized operational allocation',
      });
      showToast('success', `Budget assigned to ${budgetSegment}`);
      setShowBudgetModal(false);
      setBudgetTitle('');
      await refetchState();
    } catch (err: any) {
      showToast('error', err.response?.data?.error || err.message || 'Operation failed');
    }
  };

  // Export CSV
  const handleExportCsv = () => {
    const rows = segmentPerformanceData.map(s => ({
      Segment: s.name,
      Description: s.description,
      Revenue_INR: s.revenue,
      Expenses_INR: s.expenses,
      NetProfit_INR: s.profit,
      Assets_INR: s.assets,
      Margin_Pct: `${s.margin}%`,
      Budgeted_INR: s.budgeted,
      Status: s.archived ? 'Archived' : 'Active',
    }));
    exportToCsv('Business_and_Tech_Segments_Report.csv', rows);
  };

  return (
    <div className="w-full space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs font-bold border transition-all ${
            notification.type === 'success'
              ? 'bg-emerald-950/90 text-emerald-200 border-emerald-500/50'
              : 'bg-rose-950/90 text-rose-200 border-rose-500/50'
          }`}
        >
          {notification.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-400" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-400" />
          )}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#0b1c36] to-[#0c2445] border border-[#E2E8F0] shadow-2xl text-white">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-blue-400" />
              <span>Module 2 • Enterprise Matrix</span>
            </span>
            <span className="text-[10px] font-mono text-slate-300 bg-slate-900/80 px-2 py-0.5 rounded border border-[#E2E8F0]">
              5 Operating Divisions
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-black tracking-tight text-white m-0">
            Business &amp; Technology Integration Hub
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Segment profitability, cloud compute economics, technology infrastructure tracking &amp; budgetary governance.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="h-10 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-[#E2E8F0] text-white text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-400' : 'text-slate-300'}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={handleExportCsv}
            className="h-10 px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-[#E2E8F0] text-slate-200 text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-blue-400" />
            <span>Export CSV</span>
          </button>

          {canManage && (
            <>
              <button
                onClick={() => {
                  setEditingSegment(null);
                  setSegmentName('');
                  setSegmentDesc('');
                  setShowSegmentModal(true);
                }}
                className="h-10 px-4 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-400 hover:to-cyan-400 text-slate-950 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-lg shadow-teal-500/20 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Segment</span>
              </button>

              <button
                onClick={() => setShowTechModal(true)}
                className="h-10 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-blue-500/30 text-blue-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
              >
                <Cpu className="w-4 h-4 text-blue-400" />
                <span>Add Tech Expense</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* High-Level Financial KPI Ribbon */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Segment Revenue</span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-950">{formatCurrency(totalRevenue)}</div>
          <span className="text-[11px] text-blue-400 font-semibold mt-1 block">Live Consolidated Inflow</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Operating Expenses</span>
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-950">{formatCurrency(totalExpenses)}</div>
          <span className="text-[11px] text-slate-400 mt-1 block">Assigned Across 5 Segments</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Tech &amp; AI Infra</span>
            <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
              <Cpu className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-cyan-300">{formatCurrency(totalTechMonthly)}/mo</div>
          <span className="text-[11px] text-slate-400 mt-1 block">{computeRecords.length} Active Cloud Clusters</span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-md">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total Budget Envelope</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Building className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-emerald-400">{formatCurrency(totalBudgeted)}</div>
          <span className="text-[11px] text-slate-400 mt-1 block">{budgetRecords.length} Budget Allocations</span>
        </div>
      </div>

      {/* Visual Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Revenue vs Expenses by Segment */}
        <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-950 tracking-wide flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-400" />
              <span>Revenue vs Expense by Business Segment</span>
            </h3>
            <span className="text-[10px] font-mono text-slate-400">INR Actuals</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={segmentPerformanceData} margin={{ top: 10, right: 10, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 11 }} interval={0} angle={-15} textAnchor="end" />
                <YAxis stroke="#64748b" tick={{ fontSize: 10 }} tickFormatter={v => `₹${v / 1000}k`} />
                <Tooltip
                  formatter={(val: any) => formatCurrency(Number(val))}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="revenue" name="Revenue" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Profitability & Contribution Pie */}
        <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-950 tracking-wide flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-cyan-400" />
              <span>Segment Revenue Contribution Matrix</span>
            </h3>
            <span className="text-[10px] font-mono text-slate-400">Share %</span>
          </div>
          <div className="h-64 w-full flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={segmentPerformanceData.filter(s => s.revenue > 0)}
                  dataKey="revenue"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  innerRadius={45}
                  paddingAngle={4}
                  label={({ name, percent }) => `${name} (${((percent || 0) * 100).toFixed(0)}%)`}
                >
                  {segmentPerformanceData.map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(val: any) => formatCurrency(Number(val))}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2">
        <button
          onClick={() => setActiveTab('segments')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'segments'
              ? 'bg-blue-500 text-slate-950 shadow-md'
              : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
          }`}
        >
          Business Segments &amp; Performance
        </button>
        <button
          onClick={() => setActiveTab('tech_infra')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'tech_infra'
              ? 'bg-blue-500 text-slate-950 shadow-md'
              : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
          }`}
        >
          Technology &amp; AI Infrastructure Costs
        </button>
        <button
          onClick={() => setActiveTab('budgets')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'budgets'
              ? 'bg-blue-500 text-slate-950 shadow-md'
              : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
          }`}
        >
          Budget vs Actuals Tracking
        </button>
        <button
          onClick={() => setActiveTab('matrix')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'matrix'
              ? 'bg-blue-500 text-slate-950 shadow-md'
              : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
          }`}
        >
          8-Pillar Synchronization Matrix
        </button>
      </div>

      {/* TAB 1: Business Segments */}
      {activeTab === 'segments' && (
        <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search business segment or vertical..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-400"
              />
            </div>
            <span className="text-xs text-slate-400 font-mono">
              Showing {filteredSegments.length} of {segmentPerformanceData.length} Segments
            </span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0b1c36] text-[11px] font-bold uppercase tracking-wider text-slate-300 border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3.5 px-4">Segment / Vertical</th>
                  <th className="py-3.5 px-4 text-right">Revenue (INR)</th>
                  <th className="py-3.5 px-4 text-right">Operating Outlay</th>
                  <th className="py-3.5 px-4 text-right">Net Margin</th>
                  <th className="py-3.5 px-4 text-right">Budget Allocated</th>
                  <th className="py-3.5 px-4">Customer Acquisition (CAC)</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  {canManage && <th className="py-3.5 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredSegments.map(seg => (
                  <tr key={seg.name} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-950 text-sm">{seg.name}</div>
                      <div className="text-[11px] text-slate-400 max-w-sm truncate">{seg.description}</div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-blue-300">
                      {formatCurrency(seg.revenue)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-300">
                      {formatCurrency(seg.expenses)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-mono font-bold ${
                          seg.profit >= 0
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        }`}
                      >
                        {formatCurrency(seg.profit)} ({seg.margin}%)
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-300">
                      {formatCurrency(seg.budgeted)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-300">{seg.cac}</td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                          seg.archived
                            ? 'bg-slate-800 text-slate-400 border border-[#E2E8F0]'
                            : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {seg.archived ? 'Archived' : 'Active'}
                      </span>
                    </td>
                    {canManage && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setEditingSegment(seg);
                              setSegmentName(seg.name);
                              setSegmentDesc(seg.description);
                              setShowSegmentModal(true);
                            }}
                            title="Edit Segment Details"
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleArchiveSegment(seg.name, seg.archived)}
                            title={seg.archived ? 'Restore Segment' : 'Archive Segment'}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-amber-400"
                          >
                            <Archive className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Technology Infrastructure */}
      {activeTab === 'tech_infra' && (
        <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-950 tracking-wide flex items-center gap-2">
                <Server className="w-4 h-4 text-blue-400" />
                <span>Cloud Hosting, GPU Clusters &amp; AI Platform Expenditure</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Real-time tracking of CoreWeave clusters, OpenAI platform token consumption &amp; third-party APIs.
              </p>
            </div>
            {canManage && (
              <button
                onClick={() => setShowTechModal(true)}
                className="px-3.5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Record Tech Asset</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {computeRecords.map((r: any) => {
              const p = r.payload || {};
              return (
                <div key={r.id} className="p-5 rounded-2xl bg-slate-900/80 border border-[#E2E8F0] flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-500/20">
                        {p.service_type || 'Cloud Infra'}
                      </span>
                      <span className="text-[10px] text-emerald-400 font-mono">SLA {p.uptime_sla_pct || 99.95}%</span>
                    </div>
                    <h4 className="text-sm font-bold text-white mt-2 leading-snug">{p.title}</h4>
                    <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                      <Cloud className="w-3.5 h-3.5 text-blue-400" />
                      <span>{p.infrastructure_provider || 'Enterprise Cloud'}</span>
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Monthly Cost</span>
                      <span className="font-mono font-bold text-white text-sm">{formatCurrency(p.monthly_cost || 0)}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Unit Cost / Query</span>
                      <span className="font-mono font-bold text-blue-400 text-sm">₹ {p.unit_cost_per_query || 0.05}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: Budget vs Actuals */}
      {activeTab === 'budgets' && (
        <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-950 tracking-wide flex items-center gap-2">
                <Building className="w-4 h-4 text-emerald-400" />
                <span>Quarterly Budget Allocations vs Actual Outlay</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Corporate governance envelopes assigned to division heads &amp; expense categories.
              </p>
            </div>
            {canManage && (
              <button
                onClick={() => setShowBudgetModal(true)}
                className="px-3.5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Assign Budget</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0b1c36] text-[11px] font-bold uppercase tracking-wider text-slate-300 border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-3 px-4">Budget Line Item</th>
                  <th className="py-3 px-4">Segment</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4 text-right">Budget (INR)</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {budgetRecords.map((r: any) => {
                  const p = r.payload || {};
                  return (
                    <tr key={r.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-950">{p.title}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 text-[10px] font-mono font-bold">
                          {p.segment}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-300">{p.category}</td>
                      <td className="py-3 px-4 font-mono text-slate-400">{p.period}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400">
                        {formatCurrency(p.budgeted_amount || 0)}
                      </td>
                      <td className="py-3 px-4 text-slate-300">{p.owner}</td>
                      <td className="py-3 px-4 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-800 text-slate-300 border border-[#E2E8F0]">
                          {r.status || 'Active'}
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

      {/* TAB 4: 8-Pillar Synchronization Matrix */}
      {activeTab === 'matrix' && (
        <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-950 tracking-wide flex items-center gap-2">
              <Layers2 className="w-4 h-4 text-blue-400" />
              <span>8-Pillar Enterprise Synchronization Architecture</span>
            </h3>
            <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/15 px-2.5 py-0.5 rounded border border-emerald-500/30">
              100% Operational Alignment
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { num: 'Pillar 1', title: 'Strategy & Capitalization', status: 'SYNCHRONIZED', desc: 'MCA authorized capital, ESOP pool dilution, and Cap table waterfall.' },
              { num: 'Pillar 2', title: 'Product Delivery & Unit Economics', status: 'ACTIVE', desc: 'Pricing tiers, gross margin thresholds (>75%) & automated checkout.' },
              { num: 'Pillar 3', title: 'Revenue Recognition & Billing', status: 'SYNCHRONIZED', desc: 'Ind AS 115 performance obligations, deferred revenue amortization.' },
              { num: 'Pillar 4', title: 'Spend & Budgetary Guardrails', status: 'ENFORCED', desc: 'Automated circuit breakers, PO validation & monthly OPEX ceilings.' },
              { num: 'Pillar 5', title: 'Workforce & People Operations', status: 'ACTIVE', desc: 'Headcount plans, TDS Section 192 tax deductions & engineering payroll.' },
              { num: 'Pillar 6', title: 'AI & Compute Infrastructure', status: 'ACTIVE', desc: 'CoreWeave GPU nodes, query unit cost metering (<₹0.10) & vLLM.' },
              { num: 'Pillar 7', title: 'Dual Maker-Checker Governance', status: 'ENFORCED', desc: 'Segregation of duties on vouchers, journal approval chains & limits.' },
              { num: 'Pillar 8', title: 'ICFR & Statutory Audit Trail', status: 'COMPLIANT', desc: 'HMAC-SHA256 hash chains, period locking & Companies Act Sec 134.' },
            ].map(p => (
              <div key={p.num} className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] flex flex-col justify-between">
                <div>
                  <span className="text-[10px] font-extrabold text-blue-400 uppercase tracking-wider">{p.num}</span>
                  <h4 className="text-xs font-bold text-slate-950 mt-1">{p.title}</h4>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{p.desc}</p>
                </div>
                <div className="mt-3 pt-2 border-t border-[#E2E8F0]/80 flex items-center justify-between">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    {p.status}
                  </span>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL 1: Add/Edit Business Segment */}
      {showSegmentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl max-w-md w-full space-y-4 text-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-950">
                {editingSegment ? 'Edit Business Segment' : 'Add New Business Segment'}
              </h3>
              <button
                onClick={() => setShowSegmentModal(false)}
                className="text-slate-400 hover:text-slate-950 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSegment} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Segment Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Asperion AI Studio"
                  value={segmentName}
                  onChange={e => setSegmentName(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Description &amp; Operational Scope</label>
                <textarea
                  rows={3}
                  placeholder="Describe market focus, products, and direct revenue streams..."
                  value={segmentDesc}
                  onChange={e => setSegmentDesc(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSegmentModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold"
                >
                  {editingSegment ? 'Update Segment' : 'Create Segment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Add Technology Expense */}
      {showTechModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl max-w-md w-full space-y-4 text-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-950">Record Technology &amp; AI Expense</h3>
              <button
                onClick={() => setShowTechModal(false)}
                className="text-slate-400 hover:text-slate-950 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveTechExpense} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Asset / Service Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AWS Core VPC & EKS Staging Cluster"
                  value={techTitle}
                  onChange={e => setTechTitle(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Infrastructure Provider</label>
                  <input
                    type="text"
                    required
                    value={techProvider}
                    onChange={e => setTechProvider(e.target.value)}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Monthly Cost (INR)</label>
                  <input
                    type="number"
                    required
                    value={techMonthlyCost}
                    onChange={e => setTechMonthlyCost(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Monthly Query Volume</label>
                  <input
                    type="number"
                    value={techQueries}
                    onChange={e => setTechQueries(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Uptime SLA (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={techSla}
                    onChange={e => setTechSla(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTechModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold"
                >
                  Save Tech Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Assign Budget */}
      {showBudgetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl max-w-md w-full space-y-4 text-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-950">Assign Segment Budget</h3>
              <button
                onClick={() => setShowBudgetModal(false)}
                className="text-slate-400 hover:text-slate-950 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveBudget} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Budget Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Q4 Cloud & GPU Allocation"
                  value={budgetTitle}
                  onChange={e => setBudgetTitle(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Assigned Segment</label>
                  <select
                    value={budgetSegment}
                    onChange={e => setBudgetSegment(e.target.value)}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                  >
                    {segments.map(s => (
                      <option key={s.name} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Budget Amount (INR)</label>
                  <input
                    type="number"
                    required
                    value={budgetAmount}
                    onChange={e => setBudgetAmount(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Category</label>
                  <input
                    type="text"
                    value={budgetCategory}
                    onChange={e => setBudgetCategory(e.target.value)}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Period</label>
                  <input
                    type="text"
                    value={budgetPeriod}
                    onChange={e => setBudgetPeriod(e.target.value)}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-xl px-3 py-2 text-white focus:outline-none focus:border-blue-400"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBudgetModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold"
                >
                  Assign Budget
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
