import React from 'react';
import { useAuth } from '../../auth/context/AuthContext';
import { SharedDashboardHeader } from '../components/SharedDashboardHeader';
import { SharedMetricCard } from '../components/SharedMetricCard';
import { formatCurrency, formatNumber } from '../../../utils/formatters';
import { ShieldAlert, Server, Users, Database, Layers, CheckCircle, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const AdminDashboard: React.FC = () => {
  const { state } = useAuth();

  const totalRecords = state?.records?.length || 0;
  const totalJournals = state?.journals?.length || 0;
  const closedPeriodsCount = state?.closed_periods?.length || 0;
  const modulesCount = state?.modules?.length || 0;

  return (
    <div className="space-y-6">
      <SharedDashboardHeader
        title="System Administration & Enterprise Governance"
        subtitle="Full superuser operations: Ledger closing, module configuration, audit verification, and RBAC control"
        badge="Superuser Access"
        badgeColor="purple"
      />

      {/* Top Admin Telemetry */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SharedMetricCard
          label="Registered Modules"
          value={String(modulesCount)}
          subtext="27 Sub-registers active"
          icon={Layers}
          badge="Live"
        />
        <SharedMetricCard
          label="Total Journals Posted"
          value={formatNumber(totalJournals)}
          subtext="Integer-paise double entry"
          icon={Database}
          badge="Balanced"
        />
        <SharedMetricCard
          label="Active Operating Records"
          value={formatNumber(totalRecords)}
          subtext="Sub-ledger workflow items"
          icon={Server}
          badge="Audit Tracked"
        />
        <SharedMetricCard
          label="Closed Financial Periods"
          value={String(closedPeriodsCount)}
          subtext="Hard-locked Ind AS periods"
          icon={ShieldAlert}
          badge="Immutable"
        />
      </div>

      {/* Admin Operations Quick Matrix */}
      <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0]">
        <h3 className="text-sm font-bold uppercase tracking-wider text-blue-400 mb-4">
          Administrative Command Controls
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link
            to="/controls-close"
            className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] hover:border-blue-500/50 transition-all group flex items-start justify-between"
          >
            <div>
              <div className="font-bold text-slate-950 text-sm group-hover:text-blue-300 transition-colors">
                Period Lock &amp; Close
              </div>
              <p className="text-xs text-slate-400 mt-1">Lock accounting periods to prevent retroactive modifications</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 group-hover:translate-x-1 transition-all" />
          </Link>

          <Link
            to="/security-guardrails"
            className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] hover:border-blue-500/50 transition-all group flex items-start justify-between"
          >
            <div>
              <div className="font-bold text-slate-950 text-sm group-hover:text-blue-300 transition-colors">
                Statutory Guardrails &amp; Audit
              </div>
              <p className="text-xs text-slate-400 mt-1">Verify SHA-256 HMAC cryptographic chain and PAN/GSTIN validation</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 group-hover:translate-x-1 transition-all" />
          </Link>

          <Link
            to="/batch-operations"
            className="p-4 rounded-xl bg-slate-900/80 border border-[#E2E8F0] hover:border-blue-500/50 transition-all group flex items-start justify-between"
          >
            <div>
              <div className="font-bold text-slate-950 text-sm group-hover:text-blue-300 transition-colors">
                Batch Mass Processing
              </div>
              <p className="text-xs text-slate-400 mt-1">Execute high-volume billing, depreciation, and payroll mass runs</p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 group-hover:translate-x-1 transition-all" />
          </Link>
        </div>
      </div>
    </div>
  );
};

