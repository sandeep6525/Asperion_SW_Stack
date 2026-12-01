import React from 'react';
import { useAuth } from '../../auth/context/AuthContext';
import { SharedDashboardHeader } from '../components/SharedDashboardHeader';
import { SharedMetricCard } from '../components/SharedMetricCard';
import { formatCurrency, formatNumber } from '../../../utils/formatters';
import { Landmark, TrendingUp, Briefcase, FileCheck, ShieldCheck, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const CFODashboard: React.FC = () => {
  const { state } = useAuth();

  const trialBalance = state?.statements?.trial_balance || [];
  const liquidCash = trialBalance
    .filter(r => r.account.startsWith('10'))
    .reduce((sum, r) => sum + r.balance, 0);
  const totalRev = trialBalance
    .filter(r => r.kind === 'Income')
    .reduce((sum, r) => sum + r.balance, 0);

  const pendingApprovals = (state?.records || []).filter(r => r.status === 'submitted');

  return (
    <div className="space-y-6">
      <SharedDashboardHeader
        title="CFO Executive Treasury &amp; Approval Command"
        subtitle="Dual maker-checker review, 8 financial decision models, liquidity runway, and statutory signoff"
        badge="Approver &amp; Treasury"
        badgeColor="emerald"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SharedMetricCard
          label="Total Liquid Cash"
          value={formatCurrency(liquidCash)}
          subtext="Operating & Escrow Accounts"
          icon={Landmark}
          badge="Treasury"
        />
        <SharedMetricCard
          label="Cumulative Revenue"
          value={formatCurrency(totalRev)}
          subtext="Ind AS Recognized"
          icon={TrendingUp}
          badge="P&L"
        />
        <SharedMetricCard
          label="Awaiting Checker Approval"
          value={String(pendingApprovals.length)}
          subtext="Requires CFO signoff"
          icon={FileCheck}
          badge="Maker-Checker"
        />
        <SharedMetricCard
          label="CFO Decision Models"
          value="8 Engines"
          subtext="DCF, WACC, Burn, CAC, LTV"
          icon={Briefcase}
          badge="Quantitative"
        />
      </div>

      {/* Approvals Quick Queue */}
      <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0]">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-blue-400">
            Pending Sub-Ledger Approvals ({pendingApprovals.length})
          </h3>
          <Link to="/finance-workbench/finance-registers" className="text-xs text-blue-400 hover:underline flex items-center gap-1">
            <span>View All Registers</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {pendingApprovals.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs font-mono">
            All submitted sub-ledger records have been reviewed. No pending approvals in queue.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] text-slate-400 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">ID</th>
                  <th className="py-2.5 px-3">Module</th>
                  <th className="py-2.5 px-3">Title / Reference</th>
                  <th className="py-2.5 px-3">Maker</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono text-slate-300">
                {pendingApprovals.slice(0, 5).map(r => (
                  <tr key={r.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-bold text-blue-400">#{r.id}</td>
                    <td className="py-2.5 px-3">{r.module}</td>
                    <td className="py-2.5 px-3 truncate max-w-[200px]">{r.payload?.title || r.module}</td>
                    <td className="py-2.5 px-3 text-slate-400">{r.creator}</td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold uppercase">
                        {r.status}
                      </span>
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

