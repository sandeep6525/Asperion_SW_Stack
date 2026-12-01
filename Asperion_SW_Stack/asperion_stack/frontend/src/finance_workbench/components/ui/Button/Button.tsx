import React from 'react';

export function cn(...inputs: Array<string | false | null | undefined>) {
  return inputs.filter(Boolean).join(' ');
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  className,
  variant = 'primary',
  size = 'md',
  children,
  ...props
}) => {
  const base = 'inline-flex items-center justify-center font-semibold rounded-lg transition-all cursor-pointer select-none disabled:bg-[#F1F5F9] disabled:text-[#94A3B8] disabled:border-[#E2E8F0] disabled:cursor-not-allowed disabled:shadow-none';
  
  const variants = {
    primary: 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF] shadow-xs border border-[#1D4ED8] active:scale-[0.98]',
    secondary: 'bg-white text-[#334155] border border-[#CBD5E1] hover:bg-[#F8FAFC] shadow-xs',
    danger: 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] hover:bg-[#FEE2E2] shadow-xs',
    ghost: 'bg-transparent text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]',
    outline: 'bg-white border border-[#CBD5E1] text-[#334155] hover:border-[#1D4ED8] hover:text-[#1D4ED8]',
  };

  const sizes = {
    sm: 'text-xs px-2.5 py-1 gap-1.5',
    md: 'text-xs px-3.5 py-2 gap-2',
    lg: 'text-sm px-4 py-2.5 gap-2.5',
  };

  return (
    <button className={cn(base, variants[variant], sizes[size], className)} {...props}>
      {children}
    </button>
  );
};

