import React from 'react';
import { User, KeyRound } from 'lucide-react';

interface CredentialInputProps {
  userId: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export const CredentialInput: React.FC<CredentialInputProps> = ({
  userId,
  onChange,
  disabled = false,
}) => {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
          Demo User ID / Corporate Identifier
        </label>
        <span className="text-[10px] font-mono text-teal-400 font-semibold">Auto-Synced</span>
      </div>
      <div className="relative">
        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
          <User className="w-4 h-4" />
        </div>
        <input
          type="text"
          value={userId}
          onChange={e => onChange(e.target.value)}
          disabled={disabled}
          placeholder="e.g. DEMO-CFO or DEMO-ADMIN"
          className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-900 border border-slate-700/80 text-white font-mono text-xs font-semibold tracking-wider placeholder:text-slate-500 focus:outline-none focus:border-teal-400 focus:ring-1 focus:ring-teal-400 transition-all disabled:opacity-50"
        />
      </div>
    </div>
  );
};

