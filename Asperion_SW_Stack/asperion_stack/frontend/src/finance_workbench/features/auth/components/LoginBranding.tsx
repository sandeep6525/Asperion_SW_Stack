import React from 'react';
import { Layers, ShieldCheck, Database, Award, ArrowUpRight } from 'lucide-react';

export const LoginBranding: React.FC = () => {
  return (
    <div className="relative flex flex-col justify-between p-8 lg:p-12 h-full text-white bg-gradient-to-br from-[#0F172A] via-[#091a33] to-[#0c2445] overflow-hidden border-b lg:border-b-0 lg:border-r border-slate-800/80">
      {/* Subtle Glows */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-0 w-80 h-80 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header & Logo */}
      <div className="relative z-10">
        <div className="flex items-center gap-3.5 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-500 via-teal-400 to-cyan-500 flex items-center justify-center text-[#0F172A] shadow-lg shadow-teal-500/20 font-black">
            <Layers className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-black tracking-widest text-white">ASPERION</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30">
                Enterprise
              </span>
            </div>
            <p className="text-xs font-semibold text-slate-400 tracking-wide uppercase mt-0.5">
              Digital Technologies Pvt Ltd
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800/60 border border-slate-700/80 text-[11px] font-semibold text-blue-300">
            <Award className="w-3.5 h-3.5 text-blue-400" />
            <span>Institutional Multi-Stakeholder Core</span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-white leading-tight">
            Corporate Finance &amp; Operations Workbench
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed max-w-md">
            Enterprise treasury, automated Ind AS 3-statement accounting, dual maker-checker governance,
            and cryptographic audit trails for high-growth tech enterprises.
          </p>
        </div>
      </div>

      {/* Middle: Feature Badges */}
      <div className="relative z-10 my-8 space-y-3 max-w-md">
        <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-start gap-3 backdrop-blur-xs">
          <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 mt-0.5">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-200">Strict Role-Based Access Control (RBAC)</h4>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">
              Statutory segregation of duties: Administrative Superuser, CFO Approver, Maker Analyst, Auditor GAAP Reviewer, and Investor Portals.
            </p>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-start gap-3 backdrop-blur-xs">
          <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 mt-0.5">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-slate-200">Tamper-Evident Ledger Integrity</h4>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-normal">
              Integer-paise double-entry engine with cryptographically anchored SHA-256 hash chains across 27 operational sub-registers.
            </p>
          </div>
        </div>
      </div>

      {/* Footer / Regulatory Signoff */}
      <div className="relative z-10 pt-6 border-t border-slate-800/60 flex flex-wrap items-center justify-between text-[11px] text-slate-400 gap-2 font-mono">
        <div>CIN: U72900MH2026PTC123456</div>
        <div className="flex items-center gap-1.5 text-blue-400">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>Ind AS Compliant</span>
        </div>
      </div>
    </div>
  );
};

