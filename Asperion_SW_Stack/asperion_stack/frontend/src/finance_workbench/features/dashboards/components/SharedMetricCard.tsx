import React from 'react';
import { LucideIcon } from 'lucide-react';

interface SharedMetricCardProps {
  label: string;
  value: string;
  delta?: string;
  isPositive?: boolean;
  subtext?: string;
  icon: LucideIcon;
  badge?: string;
}

export const SharedMetricCard: React.FC<SharedMetricCardProps> = ({
  label,
  value,
  delta,
  isPositive = true,
  subtext,
  icon: Icon,
  badge,
}) => {
  return (
    <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0]/80 shadow-md hover:border-[#E2E8F0] transition-all flex flex-col justify-between">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{label}</span>
        <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center">
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div>
        <div className="text-2xl font-black text-slate-950 tracking-tight">{value}</div>
        <div className="flex items-center gap-2 mt-2">
          {delta && (
            <span
              className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${
                isPositive ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
              }`}
            >
              {delta}
            </span>
          )}
          {subtext && <span className="text-[11px] text-slate-400 truncate">{subtext}</span>}
          {badge && (
            <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-[#E2E8F0]">
              {badge}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

