import React from 'react';
import { X, ShieldCheck, Database, Layers } from 'lucide-react';
import { MetricDetailModalData } from '../types/dashboard.types';

interface MetricDetailModalProps {
  data: MetricDetailModalData | null;
  onClose: () => void;
}

export const MetricDetailModal: React.FC<MetricDetailModalProps> = ({ data, onClose }) => {
  if (!data) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1728]/70 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-white border border-[#CBD5E1] rounded-2xl p-6 text-[#172B4D] shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#CCFBF1] text-[#0D9488]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#10243A]">{data.title}</h3>
              <p className="text-xs text-[#64748B]">{data.subtitle}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#172B4D] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Primary Metric Display */}
        <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-center">
          <div className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
            Current Authenticated Value
          </div>
          <div className="text-2xl font-black text-[#0D9488] mt-1 font-mono tabular-nums">{data.value}</div>
        </div>

        {/* Accounting Basis & Breakdown */}
        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <h4 className="font-bold text-[#334155] uppercase tracking-wider text-[10px] mb-1">
              Accounting &amp; Calculation Basis
            </h4>
            <p className="text-[#475569] leading-relaxed">{data.calculationBasis}</p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <h4 className="font-bold text-[#334155] uppercase tracking-wider text-[10px] mb-1.5 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-[#0D9488]" />
              <span>Underlying General Ledger Accounts</span>
            </h4>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {data.underlyingAccounts.map((acct, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded bg-white border border-[#CBD5E1] text-[#0F766E] font-mono text-[11px] font-semibold"
                >
                  {acct}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B] font-mono">
          <span>Source: Ind AS Double-Entry DB</span>
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#334155] hover:text-[#172B4D] text-xs font-semibold cursor-pointer shadow-xs transition-colors"
          >
            Close Inspector
          </button>
        </div>
      </div>
    </div>
  );
};

