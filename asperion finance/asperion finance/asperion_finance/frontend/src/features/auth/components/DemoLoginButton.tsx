import React from 'react';
import { Zap, Loader2 } from 'lucide-react';

interface DemoLoginButtonProps {
  onClick: () => void;
  isLoading?: boolean;
  disabled?: boolean;
  roleTitle?: string;
}

export const DemoLoginButton: React.FC<DemoLoginButtonProps> = ({
  onClick,
  isLoading = false,
  disabled = false,
  roleTitle = 'Selected Persona',
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || isLoading}
      className="w-full h-11 rounded-xl bg-gradient-to-r from-teal-500 via-teal-400 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-teal-500/20 hover:shadow-teal-500/30 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
    >
      {isLoading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
          <span>Authenticating Session...</span>
        </>
      ) : (
        <>
          <Zap className="w-4 h-4 fill-slate-950" />
          <span>DEMO LOGIN (Instant Sign In)</span>
        </>
      )}
    </button>
  );
};

