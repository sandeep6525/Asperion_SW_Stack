import React from 'react';
import { useAuth } from '../../auth/context/AuthContext';
import { SharedDashboardHeader } from '../components/SharedDashboardHeader';
import { SharedMetricCard } from '../components/SharedMetricCard';
import { formatCurrency, formatNumber } from '../../../utils/formatters';
import { ShieldCheck, FileSearch, Scale, FileText, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const AuditorDashboard: React.FC = () => {
  const { state } = useAuth();

  const trialBalance = state?.statements?.trial_balance || [];
  const balanceDiff = state?.statements?.balance_sheet?.difference || 0;
  const isBalanced = balanceDiff === 0;

  return (
    <div className="space-y-6">
      <SharedDashboardHeader
        title="Statutory Auditor &amp; ICFR Compliance Oversight"
        subtitle="Independent read-only audit inspection: Ind AS 3-statement financials, trial balance integrity, and immutable audit logs"
        badge="Strict Read-Only"
        badgeColor="amber"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SharedMetricCard
          label="Trial Balance Invariant"
          value={isBalanced ? 'BALANCED' : 'IMBALANCE'}
          delta={isBalanced ? 'Diff = ₹0.00' : `Diff = ₹${balanceDiff}`}
          isPositive={isBalanced}
          icon={Scale}
          badge="Ind AS Core"
        />
        <SharedMetricCard
          label="Journal Vouchers Audited"
          value={formatNumber(state?.journals?.length || 0)}
          subtext="Integer-paise verified"
          icon={FileSearch}
          badge="General Ledger"
        />
        <SharedMetricCard
          label="Closed Periods Locked"
          value={String(state?.closed_periods?.length || 0)}
          subtext="Statutory hard locks"
          icon={ShieldCheck}
          badge="Tamper-Evident"
        />
        <SharedMetricCard
          label="Audit Trail Entries"
          value={formatNumber(state?.records?.length || 0)}
          subtext="Maker-checker tracking"
          icon={FileText}
          badge="Audited"
        />
      </div>

      <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-amber-400">
          Statutory Review Direct Access
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            to="/statements"
            className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] hover:border-amber-500/50 transition-all flex items-start justify-between"
          >
            <div>
              <div className="font-bold text-slate-950 text-sm">3-Statement Financials</div>
              <p className="text-xs text-slate-400 mt-1">Review Ind AS Balance Sheet, P&amp;L, and Cash Flow</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500" />
          </Link>

          <Link
            to="/ledger"
            className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] hover:border-amber-500/50 transition-all flex items-start justify-between"
          >
            <div>
              <div className="font-bold text-slate-950 text-sm">General Ledger Journals</div>
              <p className="text-xs text-slate-400 mt-1">Inspect voucher lines and chronological posting history</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500" />
          </Link>

          <Link
            to="/security-guardrails"
            className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] hover:border-amber-500/50 transition-all flex items-start justify-between"
          >
            <div>
              <div className="font-bold text-slate-950 text-sm">HMAC Cryptographic Verification</div>
              <p className="text-xs text-slate-400 mt-1">Validate SHA-256 Merkle integrity across all records</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500" />
          </Link>
        </div>
      </div>
    </div>
  );
};

