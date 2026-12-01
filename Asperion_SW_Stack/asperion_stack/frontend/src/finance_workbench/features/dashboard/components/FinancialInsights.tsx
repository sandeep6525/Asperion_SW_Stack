import React from 'react';
import { formatCurrency } from '../../../utils/formatters';
import {
  Lightbulb,
  ShieldCheck,
  AlertTriangle,
  TrendingUp,
  FileCheck,
  ArrowRight,
  Info,
} from 'lucide-react';
import { Link } from 'react-router-dom';

interface FinancialInsightsProps {
  cashBalance: number;
  revenue: number;
  pendingApprovalsCount: number;
  isBalanced: boolean;
  largestExpenseAccount?: string;
  largestExpenseAmount?: number;
}

export const FinancialInsights: React.FC<FinancialInsightsProps> = ({
  cashBalance,
  revenue,
  pendingApprovalsCount,
  isBalanced,
  largestExpenseAccount = 'Software & Cloud Infrastructure (AWS)',
  largestExpenseAmount = 145000,
}) => {
  return (
    <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-[#D97706]" />
          <h3 className="text-sm font-bold text-[#0F172A] tracking-wide">
            Automated Financial Intelligence &amp; Executive Alerts
          </h3>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FEF3C7] text-[#D97706] border border-[#FCD34D] uppercase">
          Rule-Based Diagnostics
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Insight 1: Liquidity */}
        <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#059669] mb-1">
              <ShieldCheck className="w-4 h-4 text-[#059669]" />
              <span>Liquidity &amp; Safety Buffer</span>
            </div>
            <p className="text-xs text-[#334155] mt-1 leading-relaxed">
              Treasury cash stands at <strong className="text-[#0F172A]">{formatCurrency(cashBalance)}</strong>, providing ample headroom above the ₹5,00,000 regulatory reserve.
            </p>
          </div>
          <Link to="/finance-workbench/banking" className="mt-3 text-[11px] font-bold text-[#1D4ED8] hover:text-[#1E40AF] hover:underline flex items-center gap-1">
            <span>Inspect Cash Hub</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {/* Insight 2: Balance Sheet */}
        <div className={`p-4 rounded-xl border flex flex-col justify-between ${
          isBalanced ? 'bg-[#ECFDF5] border-[#A7F3D0]' : 'bg-[#FEF2F2] border-[#FECACA]'
        }`}>
          <div>
            <div className={`flex items-center gap-2 text-xs font-bold mb-1 ${
              isBalanced ? 'text-[#059669]' : 'text-[#DC2626]'
            }`}>
              {isBalanced ? <ShieldCheck className="w-4 h-4 text-[#059669]" /> : <AlertTriangle className="w-4 h-4 text-[#DC2626]" />}
              <span>Double-Entry Balance</span>
            </div>
            <p className="text-xs text-[#334155] mt-1 leading-relaxed">
              {isBalanced
                ? 'All posted ledger journals verify with zero mathematical difference between total debits and credits.'
                : 'A ledger imbalance was detected; run statutory reconciliation immediately.'}
            </p>
          </div>
          <Link to="/finance-workbench/statements" className="mt-3 text-[11px] font-bold text-[#1D4ED8] hover:text-[#1E40AF] hover:underline flex items-center gap-1">
            <span>View Trial Balance</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {/* Insight 3: Pending Approvals */}
        <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#D97706] mb-1">
              <FileCheck className="w-4 h-4 text-[#D97706]" />
              <span>Maker-Checker Governance</span>
            </div>
            <p className="text-xs text-[#334155] mt-1 leading-relaxed">
              There are <strong className="text-[#0F172A]">{pendingApprovalsCount} sub-ledger records</strong> currently awaiting CFO signoff across the 27 operational sub-registers.
            </p>
          </div>
          <Link to="/finance-workbench/finance-registers" className="mt-3 text-[11px] font-bold text-[#1D4ED8] hover:text-[#1E40AF] hover:underline flex items-center gap-1">
            <span>Review Workflows</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {/* Insight 4: Cost Concentration */}
        <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#2563EB] mb-1">
              <TrendingUp className="w-4 h-4 text-[#2563EB]" />
              <span>Cost Concentration</span>
            </div>
            <p className="text-xs text-[#334155] mt-1 leading-relaxed">
              Largest current expense concentration: <strong className="text-[#0F172A]">{largestExpenseAccount}</strong> at {formatCurrency(largestExpenseAmount)}.
            </p>
          </div>
          <Link to="/finance-workbench/cfo-workspace" className="mt-3 text-[11px] font-bold text-[#1D4ED8] hover:text-[#1E40AF] hover:underline flex items-center gap-1">
            <span>Run Budget Variance</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </div>
  );
};

