import React, { useState, useMemo } from 'react';
import { useAuth } from '../../store/AuthContext';
import { DataTable } from '../../components/data-display/DataTable';
import { financeService } from '../../services/financeService';
import { fmtCur, exportToCsv } from '../../utils/formatters';
import {
  ClipboardList,
  Plus,
  Check,
  Clock,
  X,
  AlertCircle,
  Search,
  Filter,
  Download,
  Calendar,
  CheckCircle2,
  Trash2,
  Tag,
  ArrowRight,
  ShieldCheck,
  ChevronRight,
  Eye
} from 'lucide-react';

export const FinanceRegistersPage: React.FC = () => {
  const { state, currentRole, refetchState } = useAuth();
  const [selectedModule, setSelectedModule] = useState<string>('invoice');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<any | null>(null);
  const [formFields, setFormFields] = useState<Record<string, any>>({
    title: '',
    owner: 'Financial Analyst',
    amount: '',
    notes: '',
  });

  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const allModules = state?.all_modules || [];
  const allRecords = state?.records || [];

  // Group registers by category
  const categorizedModules = useMemo(() => {
    const categories: Record<string, typeof allModules> = {
      'Core Financial & Ledger': [],
      'Statutory & Tax Compliance': [],
      'Treasury & Liquidity': [],
      'Governance & Capital': [],
      'Operations & Architecture': [],
    };

    for (const m of allModules) {
      if (['invoice', 'bill', 'budget', 'cost_allocation', 'pricing_tier'].includes(m.module)) {
        categories['Core Financial & Ledger'].push(m);
      } else if (['tax_calendar', 'close_task', 'control', 'risk'].includes(m.module)) {
        categories['Statutory & Tax Compliance'].push(m);
      } else if (['bank_account', 'bank_reconciliation', 'payout_batch', 'subscription'].includes(m.module)) {
        categories['Treasury & Liquidity'].push(m);
      } else if (['investor', 'investor_update', 'capital_milestone', 'stakeholder_view', 'funding_pipeline', 'business_plan'].includes(m.module)) {
        categories['Governance & Capital'].push(m);
      } else {
        categories['Operations & Architecture'].push(m);
      }
    }
    return categories;
  }, [allModules]);

  // Active module metadata
  const currentModuleMeta = useMemo(() => {
    return allModules.find(m => m.module === selectedModule) || {
      module: selectedModule,
      label: selectedModule.replace('_', ' ').toUpperCase(),
      description: 'Enterprise Financial Sub-Ledger Register',
    };
  }, [allModules, selectedModule]);

  // Records for active module
  const moduleRecords = useMemo(() => {
    return allRecords.filter(r => r.module === selectedModule);
  }, [allRecords, selectedModule]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    return moduleRecords.filter(r => {
      const p = r.payload || {};
      const title = p.title || p.customer_name || p.vendor_name || p.name || `Record #${r.id}`;
      const matchesSearch = title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(r.id).includes(searchQuery) ||
        (r.creator || '').toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'ALL' || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [moduleRecords, searchQuery, statusFilter]);

  // Register Dashboard Metrics
  const stats = useMemo(() => {
    const total = allRecords.length;
    const pending = allRecords.filter(r => r.status === 'submitted').length;
    const approved = allRecords.filter(r => r.status === 'approved').length;
    const drafts = allRecords.filter(r => r.status === 'draft').length;
    return { total, pending, approved, drafts };
  }, [allRecords]);

  if (!state) return null;

  // Handlers
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formFields.title || !formFields.owner) {
      alert('Title and Owner are required fields');
      return;
    }
    setLoading(true);
    try {
      await financeService.createRecord(selectedModule, {
        ...formFields,
        amount: formFields.amount ? Number(formFields.amount) : undefined,
        created_date: new Date().toISOString().slice(0, 10),
      });
      await refetchState();
      setIsCreateOpen(false);
      setFormFields({ title: '', owner: 'Financial Analyst', amount: '', notes: '' });
      setNotification({ type: 'success', message: `Draft record saved in ${currentModuleMeta.label}.` });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleTransition = async (id: number, version: number, status: string) => {
    setLoading(true);
    try {
      await financeService.transitionRecord(id, version, status);
      await refetchState();
      setNotification({ type: 'success', message: `Record #${id} transitioned to ${status.toUpperCase()}.` });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm(`Delete record #${id}? This action is irreversible.`)) return;
    setLoading(true);
    try {
      await financeService.deleteRecord(id);
      await refetchState();
      setNotification({ type: 'success', message: `Record #${id} deleted.` });
    } catch (err: any) {
      setNotification({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = () => {
    const rows = filteredRecords.map(r => ({
      ID: r.id,
      Module: r.module,
      Title: r.payload?.title || r.payload?.name || `Record #${r.id}`,
      Owner: r.creator || r.payload?.owner,
      Status: r.status,
      Amount: r.payload?.taxable_amount || r.payload?.budgeted_amount || r.payload?.amount || 0,
      Version: r.version,
    }));
    exportToCsv(`${selectedModule}_Register_Export.csv`, rows);
  };

  const columns = [
    { key: 'id', header: 'Record ID', numeric: true },
    {
      key: 'title',
      header: 'Subject / Identifier',
      render: (r: any) => (
        <span className="font-semibold text-slate-900 font-sans">
          {r.payload?.title || r.payload?.customer_name || r.payload?.vendor_name || r.payload?.name || `Record #${r.id}`}
        </span>
      ),
    },
    {
      key: 'creator',
      header: 'Owner / Creator',
      render: (r: any) => (
        <span className="text-[#475569] font-sans text-xs">{r.creator || r.payload?.owner || 'System'}</span>
      ),
    },
    {
      key: 'amount',
      header: 'Value (₹)',
      numeric: true,
      render: (r: any) => {
        const amt = r.payload?.taxable_amount || r.payload?.budgeted_amount || r.payload?.amount || r.payload?.total_amount;
        return <span className="font-mono font-semibold text-[#1E40AF]">{amt !== undefined ? fmtCur(amt) : '—'}</span>;
      },
    },
    {
      key: 'status',
      header: 'Approval State',
      render: (r: any) => {
        const colors: Record<string, string> = {
          draft: 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]',
          submitted: 'bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]',
          approved: 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]',
          rejected: 'bg-[#FEE2E2] text-[#DC2626] border-[#FCA5A5]',
        };
        return (
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${colors[r.status] || colors.draft}`}>
            {r.status}
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: 'Workflow Actions',
      render: (r: any) => (
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setSelectedRecord(r)}
            className="p-1 rounded bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#334155] text-xs border border-[#CBD5E1]"
            title="Inspect Record Details"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          {r.status === 'draft' && ['admin', 'analyst', 'approver'].includes(currentRole) && (
            <button
              onClick={() => handleTransition(r.id, r.version, 'submitted')}
              className="px-2 py-0.5 rounded bg-[#DBEAFE] hover:bg-[#BFDBFE] text-[#1E40AF] border border-[#93C5FD] text-[10px] font-bold"
            >
              Submit
            </button>
          )}
          {r.status === 'submitted' && ['admin', 'approver', 'founder'].includes(currentRole) && (
            <>
              <button
                onClick={() => handleTransition(r.id, r.version, 'approved')}
                className="px-2 py-0.5 rounded bg-[#DCFCE7] hover:bg-[#BBF7D0] text-[#15803D] border border-[#86EFAC] text-[10px] font-bold"
              >
                Approve
              </button>
              <button
                onClick={() => handleTransition(r.id, r.version, 'rejected')}
                className="px-2 py-0.5 rounded bg-[#FEE2E2] hover:bg-[#FECACA] text-[#DC2626] border border-[#FCA5A5] text-[10px] font-bold"
              >
                Reject
              </button>
            </>
          )}
          {['admin', 'approver'].includes(currentRole) && (
            <button
              onClick={() => handleDelete(r.id)}
              className="p-1 text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
              title="Delete Record"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 border border-slate-800 text-white shadow-lg shadow-xl">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
              Module 8
            </span>
            <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-[#E2E8F0]">
              27 Enterprise Financial Sub-Ledgers
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 border border-blue-500/30">
              {allRecords.length} Persisted Records
            </span>
          </div>
          <h1 className="text-2xl font-black text-white m-0 tracking-tight">Enterprise Finance Registers Management</h1>
          <p className="text-xs text-slate-400 mt-1">
            Maker-checker signoffs, document stores, and statutory ledgers across all 27 operational domains.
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
          {['admin', 'approver', 'analyst', 'founder'].includes(currentRole) && (
            <button
              onClick={() => setIsCreateOpen(true)}
              className="h-9 px-3 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-teal-500/20"
            >
              <Plus className="w-4 h-4" />
              <span>Create Entry</span>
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

      {/* 2. Register Dashboard KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] border-l-4 border-l-teal-600 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">Total Registers</span>
          <div className="text-2xl font-bold text-[#1D4ED8] font-mono tabular-nums mt-0.5">27 Sub-Ledgers</div>
          <span className="text-xs text-[#64748B] mt-1 block">Active &amp; Initialized</span>
        </div>
        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] border-l-4 border-l-blue-600 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">Total Records</span>
          <div className="text-2xl font-bold text-[#2563EB] font-mono tabular-nums mt-0.5">{stats.total} Records</div>
          <span className="text-xs text-[#64748B] mt-1 block">Persisted in SQLite</span>
        </div>
        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] border-l-4 border-l-amber-600 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">Pending Approvals</span>
          <div className="text-2xl font-bold text-[#D97706] font-mono tabular-nums mt-0.5">{stats.pending} Items</div>
          <span className="text-xs text-[#D97706] font-medium mt-1 block">Maker-Checker Queue</span>
        </div>
        <div className="p-4 rounded-xl bg-white border border-[#E2E8F0] border-l-4 border-l-emerald-600 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#475569]">Approved &amp; Enforced</span>
          <div className="text-2xl font-bold text-[#15803D] font-mono tabular-nums mt-0.5">{stats.approved} Items</div>
          <span className="text-xs text-[#15803D] font-medium mt-1 block">Audited Status</span>
        </div>
      </div>

      {/* 3. Register Category Selector Tabs */}
      <div className="space-y-3">
        <div className="flex gap-2 border-b border-[#E2E8F0] overflow-x-auto pb-1 scrollbar-thin">
          <button
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
              selectedCategory === 'ALL'
                ? 'bg-[#1D4ED8] text-white shadow-xs'
                : 'text-[#475569] hover:text-[#1D4ED8] hover:bg-[#F1F5F9]'
            }`}
          >
            All 27 Registers
          </button>
          {Object.keys(categorizedModules).map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#1D4ED8] hover:bg-[#F1F5F9]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Register Pills Strip */}
        <div className="flex items-center gap-2 flex-wrap p-3 rounded-xl bg-white border border-[#E2E8F0] shadow-2xs">
          {(selectedCategory === 'ALL'
            ? allModules
            : (categorizedModules[selectedCategory] || [])
          ).map(m => {
            const count = allRecords.filter(r => r.module === m.module).length;
            const isSelected = selectedModule === m.module;
            return (
              <button
                key={m.module}
                onClick={() => setSelectedModule(m.module)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
                    : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:bg-[#E2E8F0] hover:text-[#0F172A]'
                }`}
              >
                <span>{m.label}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono ${
                  isSelected ? 'bg-white/20 text-slate-950 font-bold' : 'bg-[#E2E8F0] text-[#475569]'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Active Register Sub-Header & Filters */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 p-4 rounded-xl bg-white border border-[#E2E8F0] shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[#1D4ED8]" />
            <h3 className="text-base font-bold text-[#0F172A] tracking-tight">{currentModuleMeta.label}</h3>
            <span className="text-[11px] font-mono text-[#64748B] bg-[#F1F5F9] px-2 py-0.5 rounded border border-[#CBD5E1]">
              module: {currentModuleMeta.module}
            </span>
          </div>
          <p className="text-xs text-[#475569] mt-0.5">{currentModuleMeta.description}</p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-56">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#64748B]" />
            <input
              type="text"
              placeholder="Search in register..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-[#CBD5E1] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#0F172A] placeholder-[#94A3B8] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="bg-white border border-[#CBD5E1] rounded-lg px-3 py-1.5 text-xs text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
          >
            <option value="ALL">All Statuses</option>
            <option value="draft">Drafts</option>
            <option value="submitted">Submitted</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* 5. Register Data Table */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-xl">
        <DataTable
          data={filteredRecords}
          columns={columns}
          searchPlaceholder={`Filter ${currentModuleMeta.label} entries...`}
          exportFileName={`${selectedModule}_register`}
        />
      </div>

      {/* Create Record Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl space-y-4 text-slate-900 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <h3 className="text-sm font-bold text-slate-950">New Entry in {currentModuleMeta.label}</h3>
              <button onClick={() => setIsCreateOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Title / Subject Identifier</label>
              <input
                type="text"
                required
                placeholder="e.g. Q4 Server Hosting Agreement"
                value={formFields.title}
                onChange={e => setFormFields({ ...formFields, title: e.target.value })}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Assigned Owner / Lead</label>
              <input
                type="text"
                required
                value={formFields.owner}
                onChange={e => setFormFields({ ...formFields, owner: e.target.value })}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Monetary Value / Commitment (₹ optional)</label>
              <input
                type="number"
                placeholder="0.00"
                value={formFields.amount}
                onChange={e => setFormFields({ ...formFields, amount: e.target.value })}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-1.5 text-white font-mono focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-slate-400 font-bold mb-1">Operational Notes / Justification</label>
              <textarea
                rows={3}
                placeholder="Supporting context, contract references, or statutory clauses..."
                value={formFields.notes}
                onChange={e => setFormFields({ ...formFields, notes: e.target.value })}
                className="w-full bg-slate-900 border border-[#E2E8F0] rounded-lg px-3 py-1.5 text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-slate-950 font-bold cursor-pointer shadow-lg shadow-teal-500/20"
              >
                {loading ? 'Creating...' : 'Create Draft Record'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Inspect Record Modal */}
      {selectedRecord && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-2xl space-y-4 text-slate-900 text-xs">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <span className="text-[10px] font-mono text-cyan-400 uppercase">{selectedRecord.module}</span>
                <h3 className="text-sm font-bold text-slate-950">Record #{selectedRecord.id} Audit Inspection</h3>
              </div>
              <button onClick={() => setSelectedRecord(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-slate-300">
              <div><strong>Creator:</strong> {selectedRecord.creator || 'System'}</div>
              <div><strong>Approver:</strong> {selectedRecord.approver || 'Pending Approval'}</div>
              <div><strong>Status:</strong> <span className="uppercase font-bold text-blue-400">{selectedRecord.status}</span></div>
              <div><strong>Record Version:</strong> {selectedRecord.version}</div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 font-mono text-[11px] overflow-x-auto max-h-60">
              <span className="font-bold text-slate-600 font-sans block mb-1">Payload Document:</span>
              <pre className="text-slate-900 whitespace-pre-wrap">
                {JSON.stringify(selectedRecord.payload, null, 2)}
              </pre>
            </div>

            <button
              onClick={() => setSelectedRecord(null)}
              className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
