import React from 'react';
import { ShieldCheck, Info } from 'lucide-react';

export const LoginFooter: React.FC = () => {
  return (
    <div className="pt-6 border-t border-slate-800/80 space-y-3 text-center">
      <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
        <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
        <span>TLS 1.3 / AES-256 Multi-Factor Statutory Cryptographic Enclave</span>
      </div>
      <p className="text-[10px] text-slate-500 leading-relaxed max-w-sm mx-auto">
        Unauthorized access attempts are monitored, cryptographically signed, and rate-limited.
        Development mode is authorized for demonstration and statutory evaluations.
      </p>
    </div>
  );
};

