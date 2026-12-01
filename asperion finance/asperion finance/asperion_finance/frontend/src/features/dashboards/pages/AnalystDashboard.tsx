import React from 'react';
import { useAuth } from '../../auth/context/AuthContext';
import { SharedDashboardHeader } from '../components/SharedDashboardHeader';
import { SharedMetricCard } from '../components/SharedMetricCard';
import { formatNumber } from '../../../utils/formatters';
import { FileEdit, ClipboardList, BookOpen, Clock, ArrowRight, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';

export const AnalystDashboard: React.FC = () => {
  const { state, currentUser } = useAuth();

  const allRecords = state?.records || [];
  const myDrafts = allRecords.filter(r => r.creator === currentUser && r.status === 'draft');
  const mySubmitted = allRecords.filter(r => r.creator === currentUser && r.status === 'submitted');
  const myApproved = allRecords.filter(r => r.creator === currentUser && r.status === 'approved');

  return (
    <div className="space-y-6">
      <SharedDashboardHeader
        title="Financial Analyst &amp; Operations Maker Workbench"
        subtitle="Data entry, voucher draft preparation, 27 operating registers, and reconciliation"
        badge="Operational Maker"
        badgeColor="cyan"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SharedMetricCard
          label="My Active Drafts"
          value={String(myDrafts.length)}
          subtext="In preparation"
          icon={FileEdit}
          badge="Drafting"
        />
        <SharedMetricCard
          label="Awaiting Checker Signoff"
          value={String(mySubmitted.length)}
          subtext="Submitted to CFO"
          icon={Clock}
          badge="Maker-Checker"
        />
        <SharedMetricCard
          label="Approved Entries"
          value={String(myApproved.length)}
          subtext="Processed by approver"
          icon={ClipboardList}
          badge="Completed"
        />
        <SharedMetricCard
          label="Total General Journals"
          value={formatNumber(state?.journals?.length || 0)}
          subtext="Balanced vouchers"
          icon={BookOpen}
          badge="Read-Only"
        />
      </div>

      <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-teal-400">
            Maker Workstation: Operating Drafts ({myDrafts.length})
          </h3>
          <Link
            to="/finance-registers"
            className="px-3 py-1.5 rounded-lg bg-teal-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 hover:bg-teal-400 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create New Record</span>
          </Link>
        </div>

        {myDrafts.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs font-mono">
            No drafts currently pending. Select an enterprise register to draft invoices, bills, or bank records.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] text-slate-400 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">ID</th>
                  <th className="py-2.5 px-3">Register</th>
                  <th className="py-2.5 px-3">Title</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300">
                {myDrafts.slice(0, 5).map(r => (
                  <tr key={r.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-bold text-teal-400">#{r.id}</td>
                    <td className="py-2.5 px-3">{r.module}</td>
                    <td className="py-2.5 px-3">{r.payload?.title || r.module}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px] font-bold uppercase">
                        {r.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <Link
                        to="/finance-registers"
                        className="text-xs text-teal-400 hover:underline inline-flex items-center gap-1"
                      >
                        <span>Edit &amp; Submit</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

