import React from 'react';
import { useAuth } from '../../auth/context/AuthContext';
import { ShieldCheck, UserCheck } from 'lucide-react';

interface SharedDashboardHeaderProps {
  title: string;
  subtitle: string;
  badge?: string;
  badgeColor?: 'emerald' | 'cyan' | 'blue' | 'amber' | 'purple';
}

export const SharedDashboardHeader: React.FC<SharedDashboardHeaderProps> = ({
  title,
  subtitle,
  badge = 'Statutory Authorized',
  badgeColor = 'emerald',
}) => {
  const { userProfile, currentRole } = useAuth();

  const colorStyles = {
    emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    cyan: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    blue: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    purple: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  }[badgeColor];

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-[#0b1a30] border border-[#E2E8F0] shadow-xl mb-6">
      <div>
        <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${colorStyles}`}>
            {badge}
          </span>
          <span className="text-[10px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded border border-[#E2E8F0]">
            CIN: U72900MH2026PTC123456
          </span>
          <span className="text-[10px] font-semibold text-teal-400 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
            <span>Ind AS Statutory Enclave</span>
          </span>
        </div>
        <h1 className="text-xl md:text-2xl font-black text-white tracking-tight">{title}</h1>
        <p className="text-xs text-slate-400 mt-1">{subtitle}</p>
      </div>

      {userProfile && (
        <div className="p-3 rounded-xl bg-slate-900/90 border border-[#E2E8F0] flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-teal-500/10 border border-teal-500/20 text-teal-400 flex items-center justify-center font-bold text-xs uppercase">
            {currentRole.slice(0, 2)}
          </div>
          <div>
            <div className="text-xs font-bold text-slate-200">{userProfile.title || currentRole.toUpperCase()}</div>
            <div className="text-[10px] text-slate-400 font-mono truncate max-w-[200px]">
              {userProfile.entity || 'Authorized Stakeholder'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

