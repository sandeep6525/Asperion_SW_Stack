import React, { useState, useMemo } from 'react';
import { useAuth } from '../../store/AuthContext';
import { financeService } from '../../services/financeService';
import { GenericFinancePage } from '../../components/common/GenericFinancePage';
import { fmtCur, exportToCsv } from '../../utils/formatters';
import {
  Network,
  Plus,
  Edit2,
  Archive,
  RotateCw,
  Building,
  Users,
  Target,
  DollarSign,
  TrendingUp,
  PieChart as PieIcon,
  CheckCircle,
  AlertTriangle,
  Download,
  Filter,
  Search,
  ChevronRight,
  ShieldAlert,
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

interface Department {
  id: string;
  name: string;
  head: string;
  costCenter: string;
  vertical: string;
  budget: number;
  spent: number;
  performanceScore: number;
}

const DEFAULT_DEPARTMENTS: Department[] = [
  { id: 'DEP-ENG', name: 'Software & AI Engineering', head: 'DevOps & ML Infra Lead', costCenter: 'CC-101', vertical: 'YuktiPrep', budget: 1200000, spent: 435000, performanceScore: 94 },
  { id: 'DEP-PROD', name: 'Curriculum & Content Operations', head: 'Lead Content Curator', costCenter: 'CC-102', vertical: 'YuktiPrep', budget: 450000, spent: 125000, performanceScore: 91 },
  { id: 'DEP-GROWTH', name: 'Growth, Marketing & Acquisition', head: 'Head of Growth', costCenter: 'CC-103', vertical: 'YuktiPrep', budget: 600000, spent: 180000, performanceScore: 88 },
  { id: 'DEP-B2B', name: 'Enterprise Institutional Sales', head: 'VP Enterprise Partnerships', costCenter: 'CC-201', vertical: 'YuktiEnterprise', budget: 800000, spent: 140000, performanceScore: 86 },
  { id: 'DEP-CORP', name: 'Executive Administration & Legal', head: 'Chief of Staff', costCenter: 'CC-301', vertical: 'Corporate', budget: 500000, spent: 95000, performanceScore: 96 },
  { id: 'DEP-STUDIO', name: 'Foundation Model R&D', head: 'Lead AI Scientist', costCenter: 'CC-401', vertical: 'Asperion AI Studio', budget: 1500000, spent: 380000, performanceScore: 95 },
];

export const EnterpriseStructurePage: React.FC = () => {
  const { state, currentRole, refetchState } = useAuth();
  const [activeTab, setActiveTab] = useState<'hierarchy' | 'verticals' | 'departments' | 'cost_centers' | 'analytics'>('verticals');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVerticalFilter, setSelectedVerticalFilter] = useState('ALL');

  // Modals
  const [showVerticalModal, setShowVerticalModal] = useState(false);
  const [verticalName, setVerticalName] = useState('');
  const [verticalDesc, setVerticalDesc] = useState('');
  const [editingVertical, setEditingVertical] = useState<any | null>(null);

  const [departments, setDepartments] = useState<Department[]>(DEFAULT_DEPARTMENTS);
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [deptForm, setDeptForm] = useState<Partial<Department>>({
    name: '',
    head: '',
    costCenter: 'CC-100',
    vertical: 'YuktiPrep',
    budget: 500000,
    spent: 0,
    performanceScore: 90,
  });

  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const segments = state?.all_segments || [];
  const costAllocations = (state?.records || []).filter(r => r.module === 'cost_allocation');
  const budgetRecords = (state?.records || []).filter(r => r.module === 'budget');

  // Vertical financial analytics
  const verticalMetrics = useMemo(() => {
    if (!state) return [];
    return segments.map(seg => {
      const segStmt = state.segments?.[seg.name];
      const tb = segStmt?.trial_balance || [];
      const revenue = tb.filter((r: any) => ['revenue', 'income'].includes((r.kind || '').toLowerCase())).reduce((s: number, r: any) => s + r.balance, 0);
      const expenses = tb.filter((r: any) => (r.kind || '').toLowerCase() === 'expense').reduce((s: number, r: any) => s + r.balance, 0);
      const assets = tb.filter((r: any) => (r.kind || '').toLowerCase() === 'asset').reduce((s: number, r: any) => s + r.balance, 0);
      const netMargin = revenue - expenses;
      const marginPct = revenue > 0 ? (netMargin / revenue) * 100 : 0;

      const deptCount = departments.filter(d => d.vertical.toLowerCase() === seg.name.toLowerCase()).length;
      const totalDeptBudget = departments.filter(d => d.vertical.toLowerCase() === seg.name.toLowerCase()).reduce((s, d) => s + d.budget, 0);

      return {
        name: seg.name,
        code: (seg as any).code || seg.name.slice(0, 4).toUpperCase(),
        description: seg.description || 'Enterprise Operating Business Unit',
        revenue,
        expenses,
        netMargin,
        marginPct: Math.round(marginPct * 10) / 10,
        assets,
        deptCount,
        totalDeptBudget,
        archived: (seg as any).archived || false,
      };
    });
  }, [segments, state, departments]);

  const filteredVerticals = useMemo(() => {
    return verticalMetrics.filter(v => {
      const matchesSearch = v.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesFilter = selectedVerticalFilter === 'ALL' || v.name === selectedVerticalFilter;
      return matchesSearch && matchesFilter;
    });
  }, [verticalMetrics, searchQuery, selectedVerticalFilter]);

  const filteredDepartments = useMemo(() => {
    return departments.filter(d => {
      const matchesSearch = d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.head.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.costCenter.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesFilter = selectedVerticalFilter === 'ALL' || d.vertical === selectedVerticalFilter;
      return matchesSearch && matchesFilter;
    });
  }, [departments, searchQuery, selectedVerticalFilter]);

  if (!state) return null;

  // Actions
  const handleSaveVertical = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verticalName.trim()) return;
    setLoading(true);
    try {
      if (editingVertical) {
        await financeService.updateSegment({
          name: editingVertical.name,
          new_name: verticalName.trim(),
          description: verticalDesc.trim(),
        });
        setNotification({ type: 'success', message: `Vertical '${verticalName}' successfully updated.` });
      } else {
        await financeService.createSegment({
          name: verticalName.trim(),
          description: verticalDesc.trim(),
        });
        setNotification({ type: 'success', message: `Vertical '${verticalName}' successfully created and persisted.` });
      }
      await refetchState();
      setShowVerticalModal(false);
      setEditingVertical(null);
      setVerticalName('');
      setVerticalDesc('');
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleArchive = async (name: string, currentArchived: boolean) => {
    if (!['admin', 'approver'].includes(currentRole)) {
      alert('Only Administrators and Approvers can archive or restore verticals.');
      return;
    }
    setLoading(true);
    try {
      await financeService.archiveSegment({ name, archived: !currentArchived });
      setNotification({
        type: 'success',
        message: `Vertical '${name}' ${currentArchived ? 'restored to active' : 'archived'}.`,
      });
      await refetchState();
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDepartment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptForm.name || !deptForm.head) return;
    const newDept: Department = {
      id: `DEP-${Date.now().toString().slice(-4)}`,
      name: deptForm.name,
      head: deptForm.head,
      costCenter: deptForm.costCenter || 'CC-100',
      vertical: deptForm.vertical || 'YuktiPrep',
      budget: Number(deptForm.budget) || 500000,
      spent: Number(deptForm.spent) || 0,
      performanceScore: Number(deptForm.performanceScore) || 90,
    };
    setDepartments([...departments, newDept]);
    setShowDeptModal(false);
    setDeptForm({ name: '', head: '', costCenter: 'CC-100', vertical: 'YuktiPrep', budget: 500000, spent: 0, performanceScore: 90 });
    setNotification({ type: 'success', message: `Department '${newDept.name}' registered under ${newDept.vertical}.` });
  };

  const handleExportCSV = () => {
    const rows = departments.map(d => ({
      Department: d.name,
      Head: d.head,
      CostCenter: d.costCenter,
      Vertical: d.vertical,
      Budget: d.budget,
      Spent: d.spent,
      Remaining: d.budget - d.spent,
      PerformanceScore: `${d.performanceScore}%`,
    }));
    exportToCsv('Enterprise_Structure_Departments.csv', rows);
  };

  const COLORS = ['#1D4ED8', '#0284c7', '#6366f1', '#8b5cf6', '#f59e0b', '#ec4899', '#10b981'];

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-slate-800 text-white shadow-lg shadow-xl">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
              Module 6
            </span>
            <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-[#E2E8F0]">
              Corporate Hierarchy &amp; Segment Matrix
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">
              {segments.length} Operating Business Units
            </span>
          </div>
          <h1 className="text-2xl font-black text-white m-0 tracking-tight">Enterprise Structure &amp; Business Verticals</h1>
          <p className="text-xs text-slate-400 mt-1">
            Segment governance, business unit CRUD, departmental cost centers, and inter-vertical expense allocations.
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
          {['admin', 'approver'].includes(currentRole) && (
            <>
              <button
                onClick={() => {
                  setEditingVertical(null);
                  setVerticalName('');
                  setVerticalDesc('');
                  setShowVerticalModal(true);
                }}
                className="h-9 px-3 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-teal-500/20"
              >
                <Plus className="w-4 h-4" />
                <span>Add Vertical</span>
              </button>
              <button
                onClick={() => setShowDeptModal(true)}
                className="h-9 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-blue-600/20"
              >
                <Plus className="w-4 h-4" />
                <span>Add Department</span>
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

      {/* 2. Global Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 rounded-2xl bg-white border border-[#E2E8F0] text-slate-900 shadow-md">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search verticals, departments, cost centers..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-blue-400" />
          <span className="text-xs font-bold text-slate-300">Filter Vertical:</span>
          <select
            value={selectedVerticalFilter}
            onChange={e => setSelectedVerticalFilter(e.target.value)}
            className="bg-slate-900 border border-[#E2E8F0] rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-blue-500"
          >
            <option value="ALL">All Enterprise Verticals</option>
            {segments.map(s => (
              <option key={s.name} value={s.name}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. Tab Navigation */}
      <div className="flex gap-2 border-b border-[#E2E8F0]">
        {[
          { id: 'verticals', label: '1. Business Verticals & Segments', icon: Building },
          { id: 'departments', label: '2. Departmental Management', icon: Users },
          { id: 'cost_centers', label: '3. Cost Centers & Allocations', icon: Target },
          { id: 'hierarchy', label: '4. Corporate Hierarchy Tree', icon: Network },
          { id: 'analytics', label: '5. Segment Margin Analytics', icon: BarChart },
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

      {/* A. Business Verticals */}
      {activeTab === 'verticals' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredVerticals.map(v => (
            <div
              key={v.name}
              className={`p-5 rounded-2xl bg-white border ${
                v.archived ? 'border-[#E2E8F0] opacity-60' : 'border-[#E2E8F0]'
              } shadow-xl flex flex-col justify-between hover:border-[#E2E8F0] transition-all`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-400" />
                    <h3 className="text-sm font-bold text-slate-950 tracking-wide">{v.name}</h3>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                    v.archived
                      ? 'bg-slate-800 text-slate-400 border border-[#E2E8F0]'
                      : 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                  }`}>
                    {v.archived ? 'Archived' : 'Active Operating'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 line-clamp-2 mb-4">{v.description}</p>

                <div className="space-y-1.5 text-xs border-t border-[#E2E8F0] pt-3">
                  <div className="flex justify-between text-slate-300">
                    <span>Recognized Revenue</span>
                    <span className="font-mono text-cyan-300 font-bold">{fmtCur(v.revenue)}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Operating Expenses</span>
                    <span className="font-mono text-rose-300">{fmtCur(v.expenses)}</span>
                  </div>
                  <div className="flex justify-between font-bold pt-1 border-t border-[#E2E8F0]/60">
                    <span>Net Operating Margin</span>
                    <span className={`font-mono ${v.netMargin >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {fmtCur(v.netMargin)} ({v.marginPct}%)
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400 text-[11px] pt-1">
                    <span>Assigned Departments</span>
                    <span className="font-bold text-slate-950">{v.deptCount} Active Teams</span>
                  </div>
                </div>
              </div>

              {['admin', 'approver'].includes(currentRole) && (
                <div className="flex items-center gap-2 pt-4 mt-3 border-t border-[#E2E8F0]">
                  <button
                    onClick={() => {
                      setEditingVertical(v);
                      setVerticalName(v.name);
                      setVerticalDesc(v.description);
                      setShowVerticalModal(true);
                    }}
                    className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => handleToggleArchive(v.name, v.archived)}
                    className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    {v.archived ? 'Restore' : 'Archive'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* B. Department Management */}
      {activeTab === 'departments' && (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-xl text-slate-900">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-950 tracking-wide">Departmental Performance &amp; Budget Envelope</h3>
              <p className="text-xs text-slate-400 mt-0.5">Assigned business units, functional department heads, and spend ceilings</p>
            </div>
            <span className="text-[10px] font-mono text-blue-400 bg-blue-500/15 border border-blue-500/30 px-2 py-0.5 rounded">
              {filteredDepartments.length} Departments Managed
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] text-slate-400 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Department Name</th>
                  <th className="py-2.5 px-3">Department Head</th>
                  <th className="py-2.5 px-3">Cost Center</th>
                  <th className="py-2.5 px-3">Assigned Vertical</th>
                  <th className="py-2.5 px-3 text-right">Budget (₹)</th>
                  <th className="py-2.5 px-3 text-right">Actual Spent (₹)</th>
                  <th className="py-2.5 px-3 text-right">Remaining (₹)</th>
                  <th className="py-2.5 px-3 text-center">Health</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 font-mono text-slate-300">
                {filteredDepartments.map(d => {
                  const rem = d.budget - d.spent;
                  const utilPct = Math.round((d.spent / d.budget) * 100);
                  return (
                    <tr key={d.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-3 font-bold text-slate-950 font-sans">{d.name}</td>
                      <td className="py-3 px-3 font-sans text-slate-400">{d.head}</td>
                      <td className="py-3 px-3 text-cyan-400 font-mono">{d.costCenter}</td>
                      <td className="py-3 px-3 font-sans">
                        <span className="px-2 py-0.5 rounded bg-slate-800 border border-[#E2E8F0] text-slate-300 text-[11px]">
                          {d.vertical}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right text-slate-200">{fmtCur(d.budget)}</td>
                      <td className="py-3 px-3 text-right text-rose-300">{fmtCur(d.spent)}</td>
                      <td className="py-3 px-3 text-right font-bold text-emerald-400">{fmtCur(rem)}</td>
                      <td className="py-3 px-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          utilPct <= 85
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                        }`}>
                          {utilPct}% Used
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

      {/* C. Cost Centers & Allocations */}
      {activeTab === 'cost_centers' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {departments.map(d => (
              <div key={d.id} className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-blue-400 bg-blue-500/15 px-2 py-0.5 rounded border border-blue-500/30">
                    {d.costCenter}
                  </span>
                  <span className="text-[11px] text-slate-400 font-sans">{d.vertical}</span>
                </div>
                <h4 className="text-sm font-bold text-slate-950">{d.name}</h4>
                <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-blue-500 h-2 rounded-full"
                    style={{ width: `${Math.min(100, (d.spent / d.budget) * 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-slate-400 pt-1">
                  <span>Spent: {fmtCur(d.spent)}</span>
                  <span>Cap: {fmtCur(d.budget)}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Inter-segment cost allocation ledger */}
          <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl text-slate-900">
            <h3 className="text-sm font-bold text-slate-950 mb-2">Inter-Segment Overhead Cost Allocation Register</h3>
            <p className="text-xs text-slate-400 mb-4">Centralized corporate cloud hosting, legal retainers, and shared licensing transfers</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E8F0] text-slate-400 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">Allocation Title</th>
                    <th className="py-2.5 px-3">Source Unit</th>
                    <th className="py-2.5 px-3">Target Unit</th>
                    <th className="py-2.5 px-3">Shared Category</th>
                    <th className="py-2.5 px-3">Basis</th>
                    <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 font-sans text-slate-300">
                  {costAllocations.map(r => (
                    <tr key={r.id} className="hover:bg-slate-800/40">
                      <td className="py-3 px-3 font-bold text-slate-950">{r.payload?.title}</td>
                      <td className="py-3 px-3 text-slate-400">{r.payload?.source_segment}</td>
                      <td className="py-3 px-3 text-blue-400 font-semibold">{r.payload?.target_segment}</td>
                      <td className="py-3 px-3 text-slate-300">{r.payload?.shared_category}</td>
                      <td className="py-3 px-3 text-slate-400 italic">{r.payload?.basis}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-cyan-300">{fmtCur(r.payload?.allocation_amount || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* D. Corporate Hierarchy Tree */}
      {activeTab === 'hierarchy' && (
        <div className="p-8 bg-white border border-[#E2E8F0] rounded-2xl shadow-xl text-slate-900 space-y-6">
          <div className="text-center max-w-xl mx-auto">
            <div className="inline-block px-4 py-2 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-600 text-slate-950 font-black text-sm shadow-lg mb-2">
              ASPERION DIGITAL TECHNOLOGIES PVT LTD (Holding Parent)
            </div>
            <p className="text-xs text-slate-400">Board of Directors &bull; Chief Executive Officer &bull; CFO Signoff Gate</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-6 border-t border-[#E2E8F0]">
            {segments.map(seg => {
              const deptsInSeg = departments.filter(d => d.vertical.toLowerCase() === seg.name.toLowerCase());
              return (
                <div key={seg.name} className="p-4 rounded-xl bg-slate-900 border border-[#E2E8F0] space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-blue-400" />
                    <h4 className="text-xs font-bold text-slate-950">{seg.name}</h4>
                  </div>
                  <p className="text-[11px] text-slate-400">{seg.description || 'Enterprise Business Unit'}</p>
                  <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Reporting Teams:</span>
                    {deptsInSeg.length > 0 ? (
                      deptsInSeg.map(d => (
                        <div key={d.id} className="text-[11px] text-slate-300 flex items-center justify-between">
                          <span>{d.name}</span>
                          <span className="text-[10px] text-blue-400 font-mono">{d.costCenter}</span>
                        </div>
                      ))
                    ) : (
                      <span className="text-[11px] text-slate-500 italic">No assigned departments</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* E. Visual Analytics */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl">
            <h3 className="text-sm font-bold text-slate-950 tracking-wide mb-1">Revenue vs Expenses by Vertical</h3>
            <p className="text-xs text-slate-400 mb-4">Operating performance across business segments</p>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={verticalMetrics}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 10 }} />
                  <YAxis stroke="#64748b" tick={{ fontSize: 10 }} tickFormatter={v => `₹${(v / 100000).toFixed(1)}L`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', fontSize: '12px' }}
                    formatter={(v: any) => [fmtCur(v), 'Amount']}
                  />
                  <Legend />
                  <Bar dataKey="revenue" name="Revenue" fill="#06b6d4" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl">
            <h3 className="text-sm font-bold text-slate-950 tracking-wide mb-1">Departmental Budget Allocation</h3>
            <p className="text-xs text-slate-400 mb-4">Total budget distribution by functional unit</p>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={departments.map(d => ({ name: d.name, value: d.budget }))}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {departments.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderColor: '#1e293b', color: '#fff', fontSize: '12px' }}
                    formatter={(v: any) => [fmtCur(v), 'Budget']}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', color: '#94a3b8' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Vertical Modal */}
      {showVerticalModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 w-full max-w-md shadow-2xl text-slate-900">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-950">
                {editingVertical ? 'Edit Business Vertical' : 'Register New Business Vertical'}
              </h3>
              <button onClick={() => setShowVerticalModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveVertical} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Vertical / Segment Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Asperion AI Studio"
                  value={verticalName}
                  onChange={e => setVerticalName(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Business Purpose &amp; Description</label>
                <textarea
                  rows={3}
                  placeholder="Core revenue and operational scope..."
                  value={verticalDesc}
                  onChange={e => setVerticalDesc(e.target.value)}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowVerticalModal(false)}
                  className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold cursor-pointer shadow-lg shadow-teal-500/20"
                >
                  {loading ? 'Saving...' : 'Save Vertical'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Department Modal */}
      {showDeptModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-6 w-full max-w-md shadow-2xl text-slate-900">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3 mb-4">
              <h3 className="text-base font-bold text-slate-950">Register Department &amp; Cost Center</h3>
              <button onClick={() => setShowDeptModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveDepartment} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-400 font-bold mb-1">Department Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AI Research Lab"
                  value={deptForm.name}
                  onChange={e => setDeptForm({ ...deptForm, name: e.target.value })}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Department Head / Lead</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Lead AI Scientist"
                  value={deptForm.head}
                  onChange={e => setDeptForm({ ...deptForm, head: e.target.value })}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Cost Center Code</label>
                  <input
                    type="text"
                    required
                    placeholder="CC-401"
                    value={deptForm.costCenter}
                    onChange={e => setDeptForm({ ...deptForm, costCenter: e.target.value })}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 font-bold mb-1">Assigned Vertical</label>
                  <select
                    value={deptForm.vertical}
                    onChange={e => setDeptForm({ ...deptForm, vertical: e.target.value })}
                    className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-2.5 py-2 text-white focus:outline-none focus:border-blue-500"
                  >
                    {segments.map(s => (
                      <option key={s.name} value={s.name}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-slate-400 font-bold mb-1">Budget Allocation (₹)</label>
                <input
                  type="number"
                  required
                  value={deptForm.budget}
                  onChange={e => setDeptForm({ ...deptForm, budget: Number(e.target.value) })}
                  className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-2 text-white focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeptModal(false)}
                  className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer shadow-lg shadow-blue-600/20"
                >
                  Save Department
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};


export const FinancialHealthRatiosPage: React.FC = () => (
  <GenericFinancePage
    title="Financial Health &amp; Solvency Ratios"
    subtitle="Working capital, quick ratio, debt-to-equity, and cash runway defensive intervals under Ind AS."
    moduleKey="risk"
  />
);

export const ScenarioTestingPage: React.FC = () => (
  <GenericFinancePage
    title="Scenario Testing &amp; Macroeconomic Stress Modeling"
    subtitle="Simulate downside revenue shocks, variable headcount hiring, and runway sensitivities."
    moduleKey="business_plan"
  />
);

export const FinancialReportsPdfPage: React.FC = () => (
  <GenericFinancePage
    title="Financial Statement Assembly &amp; PDF Export Center"
    subtitle="Generate audit-ready statutory reports, balance sheets, and notes on accounts."
    moduleKey="close_task"
  />
);
