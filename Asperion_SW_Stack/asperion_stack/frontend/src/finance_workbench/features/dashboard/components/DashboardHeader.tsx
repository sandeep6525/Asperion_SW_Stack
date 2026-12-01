import React from 'react';
import { useAuth } from '../../auth/context/AuthContext';
import { RotateCw, Download, Calendar, ShieldCheck, Building, Sparkles } from 'lucide-react';

interface DashboardHeaderProps {
  onRefresh: () => void;
  isRefreshing?: boolean;
  selectedRangeText?: string;
  onExport: () => void;
  onExportPdf?: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  onRefresh,
  isRefreshing = false,
  selectedRangeText = 'This Financial Year (FY26-27)',
  onExport,
  onExportPdf,
}) => {
  const { userProfile, currentRole, currentUser } = useAuth();

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-2xl bg-[#0F172A] border border-[#1E3A5F] shadow-lg text-white">
      {/* Left: Branding & Status */}
      <div>
        <div className="flex items-center gap-2.5 mb-2 flex-wrap">
          <span className="text-[10px] font-extrabold tracking-wider uppercase px-2.5 py-0.5 rounded bg-blue-500/20 text-[#2DD4BF] border border-blue-500/30 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-[#2DD4BF]" />
            <span>Asperion Digital Technologies Pvt Ltd</span>
          </span>
          <span className="text-[10px] font-mono text-[#CBD5E1] bg-[#0F172A] px-2 py-0.5 rounded border border-[#1E3A5F]">
            CIN: U72900MH2026PTC123456
          </span>
          <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Live Ind AS Core</span>
          </span>
        </div>
        <h1 className="text-2xl lg:text-3xl font-black tracking-tight text-[#FFFFFF] m-0">
          Executive Finance &amp; Operations Dashboard
        </h1>
        <p className="text-xs text-[#CBD5E1] mt-1.5 flex items-center gap-2 flex-wrap">
          <span>Welcome, <strong className="text-white font-semibold">{userProfile?.title || currentUser}</strong></span>
          <span className="text-[#64748B]">•</span>
          <span className="flex items-center gap-1 text-[#5EEAD4] font-medium">
            <Calendar className="w-3.5 h-3.5 text-[#5EEAD4]" />
            <span>Period: {selectedRangeText}</span>
          </span>
          <span className="text-[#64748B]">•</span>
          <span className="text-[#CBD5E1] text-[11px]">Reporting Currency: INR (₹)</span>
        </p>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-2.5 flex-wrap">
        <button
          onClick={onRefresh}
          disabled={isRefreshing}
          className="h-10 px-4 rounded-xl bg-white hover:bg-[#F8FAFC] text-[#334155] border border-[#CBD5E1] text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 shadow-xs"
        >
          <RotateCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-[#1D4ED8]' : 'text-[#64748B]'}`} />
          <span>{isRefreshing ? 'Syncing...' : 'Refresh Data'}</span>
        </button>

        <button
          onClick={onExport}
          title="Export CSV Data"
          className="h-10 px-4 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm cursor-pointer transition-all"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export CSV</span>
        </button>

        <button
          onClick={onExportPdf || (() => window.print())}
          title="Export PDF / Print Statement"
          className="h-10 px-4 rounded-xl bg-white hover:bg-[#F8FAFC] text-[#334155] border border-[#CBD5E1] text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-xs cursor-pointer transition-all"
        >
          <Download className="w-3.5 h-3.5 text-rose-500" />
          <span>Export PDF</span>
        </button>
      </div>
    </div>
  );
};

