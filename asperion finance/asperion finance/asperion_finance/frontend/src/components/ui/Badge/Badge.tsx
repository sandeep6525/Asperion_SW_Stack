import React from 'react';
import { cn } from '../Button/Button';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'success' | 'danger' | 'warning' | 'info' | 'neutral';
}

export const Badge: React.FC<BadgeProps> = ({
  className,
  variant = 'default',
  children,
  ...props
}) => {
  const base = 'inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border';
  
  const variants = {
    default: 'bg-teal-500/15 text-teal-600 border-teal-500/30',
    success: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30',
    danger: 'bg-rose-500/15 text-rose-600 border-rose-500/30',
    warning: 'bg-amber-500/15 text-amber-600 border-amber-500/30',
    info: 'bg-blue-500/15 text-blue-600 border-blue-500/30',
    neutral: 'bg-slate-500/15 text-slate-600 border-slate-500/30',
  };

  return (
    <span className={cn(base, variants[variant], className)} {...props}>
      {children}
    </span>
  );
};

