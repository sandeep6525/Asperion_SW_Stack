import React from 'react';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'teal';
  size?: 'sm' | 'md';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'sm',
  className = '',
}) => {
  const getStyles = () => {
    switch (variant) {
      case 'success':
        return 'bg-[#DCFCE7] text-[#16A34A] border-[#86EFAC]';
      case 'warning':
        return 'bg-[#FEF3C7] text-[#D97706] border-[#FCD34D]';
      case 'danger':
        return 'bg-[#FEE2E2] text-[#DC2626] border-[#FCA5A5]';
      case 'info':
        return 'bg-[#DBEAFE] text-[#2563EB] border-[#93C5FD]';
      case 'teal':
        return 'bg-[#CCFBF1] text-[#0D9488] border-[#99F6E4]';
      default:
        return 'bg-[#F1F5F9] text-[#64748B] border-[#E2E8F0]';
    }
  };

  const sizeStyles = size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-xs px-2.5 py-1';

  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold rounded-full border tracking-wide uppercase font-mono ${getStyles()} ${sizeStyles} ${className}`}
    >
      {children}
    </span>
  );
};
