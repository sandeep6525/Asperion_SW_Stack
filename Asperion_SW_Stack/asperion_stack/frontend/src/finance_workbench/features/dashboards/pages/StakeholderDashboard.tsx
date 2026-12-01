import React from 'react';
import { useAuth } from '../../auth/context/AuthContext';
import { SharedDashboardHeader } from '../components/SharedDashboardHeader';
import { SharedMetricCard } from '../components/SharedMetricCard';
import { formatCurrency } from '../../../utils/formatters';
import { Shield, FileSpreadsheet, Building2, Landmark, PieChart, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const StakeholderDashboard: React.FC = () => {
  const { userProfile, currentRole } = useAuth();

  const titleByRole: Record<string, string> = {
    investor: 'Institutional Investor & Shareholder Portal',
    board: 'Board of Directors Fiduciary Governance Desk',
    lender: 'Commercial Banking & Working Capital Covenants',
    tax_officer: 'GSTN & Direct Taxes Statutory Compliance Review',
    stakeholder: 'Employee Stock Option Plan (ESOP) Beneficiary Portal',
  };

  const descByRole: Record<string, string> = {
    investor: 'Capital holdings, series seed liquidation preferences, quarterly MIS, and financial statements.',
    board: 'Fiduciary board oversight, resolution approvals, governance reports, and financial controls.',
    lender: 'Cash escrow covenants, working capital facility health, and debt-service coverage ratio.',
    tax_officer: 'GSTR-1, GSTR-3B filings, TDS Section 194J/C reconciliation, and statutory returns.',
    stakeholder: 'ESOP trust holdings, vesting schedules, valuation reports, and corporate performance.',
  };

  return (
    <div className="space-y-6">
      <SharedDashboardHeader
        title={titleByRole[currentRole] || 'Institutional Stakeholder Portal'}
        subtitle={descByRole[currentRole] || 'Authorized institutional access to statutory financial statements and reports'}
        badge="Authorized Stakeholder"
        badgeColor="blue"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <SharedMetricCard
          label="Entity Represented"
          value={userProfile?.entity || 'Stakeholder'}
          subtext={userProfile?.title || currentRole}
          icon={Building2}
          badge="Verified"
        />
        <SharedMetricCard
          label="Holdings / Allocation"
          value={userProfile?.holdings?.split('(')[0] || '10.0%'}
          subtext={userProfile?.holdings || 'Authorized stake'}
          icon={PieChart}
          badge="Cap Table"
        />
        <SharedMetricCard
          label="Governance & Rights"
          value="Information Rights"
          subtext={userProfile?.governance || 'Statutory review'}
          icon={Shield}
          badge="Legal"
        />
      </div>

      <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0]">
        <h3 className="text-sm font-bold uppercase tracking-wider text-blue-400 mb-4">
          Authorized Stakeholder Portals
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link
            to="/statements"
            className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] hover:border-blue-500/50 transition-all flex items-start justify-between"
          >
            <div>
              <div className="font-bold text-slate-950 text-sm">Financial Statements</div>
              <p className="text-xs text-slate-400 mt-1">Review official Ind AS P&amp;L and Balance Sheet</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500" />
          </Link>

          {['investor', 'board', 'founder'].includes(currentRole) && (
            <Link
              to="/cap-table"
              className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] hover:border-blue-500/50 transition-all flex items-start justify-between"
            >
              <div>
                <div className="font-bold text-slate-950 text-sm">Cap Table &amp; Waterfall</div>
                <p className="text-xs text-slate-400 mt-1">Inspect equity structure and CCPS terms</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500" />
            </Link>
          )}

          {['tax_officer', 'admin', 'approver'].includes(currentRole) && (
            <Link
              to="/tax-compliance"
              className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] hover:border-blue-500/50 transition-all flex items-start justify-between"
            >
              <div>
                <div className="font-bold text-slate-950 text-sm">Tax &amp; Compliance Hub</div>
                <p className="text-xs text-slate-400 mt-1">GSTR-1, GSTR-3B, and TDS returns</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500" />
            </Link>
          )}

          {['lender', 'admin', 'approver'].includes(currentRole) && (
            <Link
              to="/banking"
              className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] hover:border-blue-500/50 transition-all flex items-start justify-between"
            >
              <div>
                <div className="font-bold text-slate-950 text-sm">Banking &amp; Cash Hub</div>
                <p className="text-xs text-slate-400 mt-1">Operating accounts, escrows, and bank reconciliation</p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-500" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

