import React from 'react';
import { useAuth } from '../../auth/context/AuthContext';
import { SharedDashboardHeader } from '../components/SharedDashboardHeader';
import { SharedMetricCard } from '../components/SharedMetricCard';
import { formatCurrency } from '../../../utils/formatters';
import { Rocket, Landmark, Flame, PieChart, Layers, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const FounderDashboard: React.FC = () => {
  const { state } = useAuth();

  const trialBalance = state?.statements?.trial_balance || [];
  const liquidCash = trialBalance
    .filter(r => r.account.startsWith('10'))
    .reduce((sum, r) => sum + r.balance, 0);
  const totalRev = trialBalance
    .filter(r => r.kind === 'Income')
    .reduce((sum, r) => sum + r.balance, 0);

  return (
    <div className="space-y-6">
      <SharedDashboardHeader
        title="Founder &amp; Chief Executive Operating Overview"
        subtitle="Strategic capital, cash runway, Business &amp; Tech matrix, cap table distribution, and institutional growth"
        badge="Executive Promoter"
        badgeColor="purple"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SharedMetricCard
          label="Treasury Cash Balance"
          value={formatCurrency(liquidCash)}
          subtext="Available capital"
          icon={Landmark}
          badge="Liquidity"
        />
        <SharedMetricCard
          label="Recognized Revenue"
          value={formatCurrency(totalRev)}
          subtext="EdTech & SaaS Verticals"
          icon={Rocket}
          badge="Growth"
        />
        <SharedMetricCard
          label="Equity Ownership"
          value="80.0%"
          subtext="80,000 Common Shares"
          icon={PieChart}
          badge="Promoter Pool"
        />
        <SharedMetricCard
          label="Business Pillars"
          value="8 Verticals"
          subtext="YuktiPrep Integration"
          icon={Layers}
          badge="Operations"
        />
      </div>

      <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0]">
        <h3 className="text-sm font-bold uppercase tracking-wider text-blue-400 mb-4">
          Strategic Executive Portals
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            to="/business-tech"
            className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] hover:border-blue-500/50 transition-all flex items-start justify-between"
          >
            <div>
              <div className="font-bold text-slate-950 text-sm">Business &amp; Tech Matrix</div>
              <p className="text-xs text-slate-400 mt-1">Cross-functional architecture linking EdTech LMS with ERP</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500" />
          </Link>

          <Link
            to="/cap-table"
            className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] hover:border-blue-500/50 transition-all flex items-start justify-between"
          >
            <div>
              <div className="font-bold text-slate-950 text-sm">Cap Table &amp; Waterfall</div>
              <p className="text-xs text-slate-400 mt-1">Series Seed CCPS, liquidation preferences, and ESOP pool</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500" />
          </Link>

          <Link
            to="/board-report"
            className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] hover:border-blue-500/50 transition-all flex items-start justify-between"
          >
            <div>
              <div className="font-bold text-slate-950 text-sm">Board Report Pack</div>
              <p className="text-xs text-slate-400 mt-1">Executive summaries, financial metrics, and governance memos</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500" />
          </Link>
        </div>
      </div>
    </div>
  );
};

