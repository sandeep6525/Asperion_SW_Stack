import React from 'react';
import { formatCurrency, formatNumber } from '../../../utils/formatters';
import {
  Landmark,
  Building,
  CreditCard,
  TrendingUp,
  Receipt,
  Scale,
  Flame,
  Briefcase,
  ShieldCheck,
  Activity,
  LucideIcon,
  ChevronRight,
} from 'lucide-react';

interface MetricItem {
  id: string;
  label: string;
  value: string;
  subtext: string;
  delta?: string;
  isPositive?: boolean;
  icon: LucideIcon;
  badge?: string;
  badgeColor?: 'emerald' | 'amber' | 'cyan' | 'blue' | 'purple';
  onClick?: () => void;
}

interface FinancialKPIsProps {
  cashBalance: number;
  totalAssets: number;
  totalLiabilities: number;
  revenue: number;
  operatingExpenses: number;
  netProfit: number;
  cashRunwayMonths: number;
  workingCapital: number;
  balanceSheetDiff: number;
  healthScore: number;
  onCardClick?: (metricId: string) => void;
}

export const FinancialKPIs: React.FC<FinancialKPIsProps> = ({
  cashBalance,
  totalAssets,
  totalLiabilities,
  revenue,
  operatingExpenses,
  netProfit,
  cashRunwayMonths,
  workingCapital,
  balanceSheetDiff,
  healthScore,
  onCardClick,
}) => {
  const isBalanced = Math.abs(balanceSheetDiff) < 0.01;

  const metrics: MetricItem[] = [
    {
      id: 'cash',
      label: 'Cash & Bank Balances',
      value: formatCurrency(cashBalance),
      subtext: 'Liquid Current & Escrow accounts',
      icon: Landmark,
      badge: 'Treasury',
      badgeColor: 'emerald',
    },
    {
      id: 'assets',
      label: 'Total Enterprise Assets',
      value: formatCurrency(totalAssets),
      subtext: 'Current & Fixed non-current assets',
      icon: Building,
      badge: 'Balance Sheet',
      badgeColor: 'blue',
    },
    {
      id: 'liabilities',
      label: 'Total Liabilities',
      value: formatCurrency(totalLiabilities),
      subtext: 'Payables, GST, TDS & Provisions',
      icon: CreditCard,
      badge: 'Obligations',
      badgeColor: 'purple',
    },
    {
      id: 'revenue',
      label: 'Recognized Revenue',
      value: formatCurrency(revenue),
      subtext: 'Gross operating Ind AS collections',
      icon: TrendingUp,
      badge: 'P&L Core',
      badgeColor: 'cyan',
    },
    {
      id: 'opex',
      label: 'Operating Expenses',
      value: formatCurrency(operatingExpenses),
      subtext: 'Direct, COGS, Cloud & Payroll',
      icon: Receipt,
      badge: 'Cost Center',
      badgeColor: 'amber',
    },
    {
      id: 'net_profit',
      label: 'Net Profit / (Loss)',
      value: formatCurrency(netProfit),
      subtext: netProfit >= 0 ? 'Operating Surplus' : 'Net Burn in Period',
      delta: netProfit >= 0 ? 'Profitable' : 'Deficit',
      isPositive: netProfit >= 0,
      icon: Scale,
      badge: 'Bottom Line',
      badgeColor: netProfit >= 0 ? 'emerald' : 'amber',
    },
    {
      id: 'runway',
      label: 'Projected Cash Runway',
      value: cashRunwayMonths > 0 ? `${cashRunwayMonths.toFixed(1)} Months` : 'Infinite / Cash Positive',
      subtext: 'Based on current net burn velocity',
      icon: Flame,
      badge: 'Liquidity',
      badgeColor: 'emerald',
    },
    {
      id: 'working_capital',
      label: 'Working Capital',
      value: formatCurrency(workingCapital),
      subtext: 'Current Assets minus Current Liabilities',
      icon: Briefcase,
      badge: 'Operating',
      badgeColor: 'blue',
    },
    {
      id: 'bs_integrity',
      label: 'Balance Sheet Integrity',
      value: isBalanced ? 'BALANCED' : 'IMBALANCE',
      subtext: isBalanced ? 'Debit == Credit (Ind AS Compliant)' : `Difference: ${formatCurrency(balanceSheetDiff)}`,
      delta: isBalanced ? '100% Invariant' : 'Action Required',
      isPositive: isBalanced,
      icon: ShieldCheck,
      badge: 'Ind AS Core',
      badgeColor: isBalanced ? 'emerald' : 'amber',
    },
    {
      id: 'health_score',
      label: 'Financial Health Score',
      value: `${healthScore}/100`,
      subtext: 'Solvency, Liquidity, & Margins',
      delta: healthScore >= 80 ? 'Institutional' : 'Operational',
      isPositive: healthScore >= 70,
      icon: Activity,
      badge: 'Quant Matrix',
      badgeColor: 'cyan',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
      {metrics.map(m => {
        const Icon = m.icon;
        return (
          <div
            key={m.id}
            onClick={() => onCardClick?.(m.id)}
            className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm hover:border-[#0D9488]/60 hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between min-h-[148px]"
          >
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569] leading-tight">
                  {m.label}
                </span>
                <div className="w-8 h-8 rounded-lg bg-[#CCFBF1] text-[#0D9488] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl font-black text-[#0F172A] tracking-tight mt-1 font-mono tabular-nums break-words">
                {m.value}
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-[#F1F5F9] flex items-center justify-between text-[11px]">
              <span className="text-[#64748B] text-[11px] leading-snug">{m.subtext}</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#0D9488] group-hover:translate-x-1 transition-all shrink-0 ml-1" />
            </div>
          </div>
        );
      })}
    </div>
  );
};

