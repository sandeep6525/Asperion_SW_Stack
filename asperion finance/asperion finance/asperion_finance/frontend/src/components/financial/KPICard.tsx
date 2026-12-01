import React from 'react';
import { fmtCur, fmt } from '../../utils/formatters';
import { LucideIcon } from 'lucide-react';

export interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  badge?: string;
  positive?: boolean;
  icon?: LucideIcon;
  colorBorder?: string;
  onClick?: () => void;
}

export const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  subtitle,
  badge,
  positive = true,
  icon: Icon,
  colorBorder = 'border-l-teal-500',
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`p-4 rounded-xl bg-[var(--card-bg)] border border-[var(--border)] border-l-4 ${colorBorder} shadow-xs hover:-translate-y-0.5 hover:shadow-md transition-all ${
        onClick ? 'cursor-pointer' : ''
      } flex flex-col justify-between`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] truncate">
          {title}
        </span>
        {badge && (
          <span
            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
              positive ? 'bg-emerald-500/15 text-emerald-600' : 'bg-rose-500/15 text-rose-600'
            }`}
          >
            {badge}
          </span>
        )}
      </div>
      <div className="text-xl font-black text-[var(--dark)] tabular-nums mb-1">
        {typeof value === 'number' ? fmtCur(value) : value}
      </div>
      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span className="truncate">{subtitle}</span>
        {Icon && <Icon className="w-3.5 h-3.5 shrink-0 ml-1 text-slate-400" />}
      </div>
    </div>
  );
};

