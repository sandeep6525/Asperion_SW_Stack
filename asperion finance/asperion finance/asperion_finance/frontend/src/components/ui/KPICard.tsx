import React from 'react';
import { LucideIcon } from 'lucide-react';

export interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: LucideIcon;
  trend?: {
    value: number | string;
    isPositive?: boolean;
    label?: string;
  };
  variant?: 'default' | 'teal' | 'success' | 'warning' | 'danger';
  className?: string;
}

export const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  variant = 'default',
  className = '',
}) => {
  const getVariantStyles = () => {
    switch (variant) {
      case 'teal':
        return {
          iconColor: 'text-[#0D9488]',
          valueColor: 'text-[#0D9488]',
        };
      case 'success':
        return {
          iconColor: 'text-[#16A34A]',
          valueColor: 'text-[#16A34A]',
        };
      case 'warning':
        return {
          iconColor: 'text-[#D97706]',
          valueColor: 'text-[#D97706]',
        };
      case 'danger':
        return {
          iconColor: 'text-[#DC2626]',
          valueColor: 'text-[#DC2626]',
        };
      default:
        return {
          iconColor: 'text-[#0D9488]',
          valueColor: 'text-[#10243A]',
        };
    }
  };

  const { iconColor, valueColor } = getVariantStyles();

  return (
    <div className={`p-4 rounded-xl bg-white border border-[#E2E8F0] shadow-xs hover:border-[#CBD5E1] transition-all ${className}`}>
      <div className="flex items-center justify-between text-[#64748B] mb-1">
        <span className="text-[11px] font-bold uppercase tracking-wider truncate">{title}</span>
        {Icon && <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />}
      </div>
      <div className={`text-xl font-black tracking-tight font-mono ${valueColor}`}>{value}</div>
      {subtitle && <span className="text-[10px] text-[#64748B] mt-0.5 block truncate">{subtitle}</span>}
      {trend && (
        <div className="mt-1 flex items-center gap-1 text-[11px]">
          <span className={`font-bold ${trend.isPositive ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
            {trend.value}
          </span>
          {trend.label && <span className="text-[#64748B] text-[10px]">{trend.label}</span>}
        </div>
      )}
    </div>
  );
};
