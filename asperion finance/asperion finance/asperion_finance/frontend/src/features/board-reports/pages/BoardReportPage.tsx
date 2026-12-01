import React, { useState } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { fmtCur } from '../../../utils/formatters';
import { 
  FileSpreadsheet, Download, Printer, CheckCircle, 
  Layers, ArrowUpRight, Calendar, Users, Eye 
} from 'lucide-react';

export const BoardReportPage: React.FC = () => {
  const { currentRole, state } = useAuth();
  const [reportType, setReportType] = useState<'mor' | 'quarterly' | 'interim'>('mor');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('2026-12');
  const [assembling, setAssembling] = useState(false);
  const [assembledData, setAssembledData] = useState<any>(null);

  const trialBalance = state?.statements?.trial_balance || [];
  const pnl = state?.statements?.pnl || { revenue: 0, expenses: 0, profit: 0 };
  const bs = state?.statements?.balance_sheet || { assets: 0, liabilities: 0, equity: 0 };

  const handleAssembleReport = async () => {
    setAssembling(true);
    try {
      const token = localStorage.getItem('asperion_token') || localStorage.getItem('token');
      const res = await fetch('http://127.0.0.1:8080/api/reports/assemble', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          period: selectedPeriod,
          format: reportType,
          include_kpis: true
        })
      });

      if (!res.ok) throw new Error('Failed to assemble board pack');
      const data = await res.json();
      setAssembledData(data);
    } catch (err: any) {
      console.error(err);
    } finally {
      setAssembling(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-teal-50 text-teal-600 border border-teal-200">
              <FileSpreadsheet className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black tracking-tight text-[var(--dark)]">
              Board of Directors &amp; Investor MIS Pack
            </h1>
          </div>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Monthly Operating Reviews (MOR), Quarterly Investor Governance Packs &amp; Statutory Disclosures.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--border)] bg-[var(--card-bg)] text-[var(--dark)] hover:bg-slate-50 flex items-center gap-2"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Board Memo
          </button>
          <button
            onClick={handleAssembleReport}
            disabled={assembling}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-2 shadow-xs disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            {assembling ? 'Generating Pack...' : 'Assemble Final Pack'}
          </button>
        </div>
      </div>

      {/* Selector Ribbon */}
      <div className="p-4 bg-[var(--card-bg)] border border-[var(--border)] rounded-xl flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setReportType('mor')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              reportType === 'mor'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Monthly Operating Review (MOR)
          </button>
          <button
            onClick={() => setReportType('quarterly')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              reportType === 'quarterly'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Quarterly Governance Pack
          </button>
          <button
            onClick={() => setReportType('interim')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              reportType === 'interim'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Ind AS Interim Statements
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-[var(--dark)]">Financial Period:</span>
          <select
            value={selectedPeriod}
            onChange={e => setSelectedPeriod(e.target.value)}
            className="p-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg)] font-mono text-[var(--dark)]"
          >
            <option value="2026-12">December 2026 (Active)</option>
            <option value="2026-11">November 2026 (Closed)</option>
            <option value="2026-10">October 2026 (Closed)</option>
          </select>
        </div>
      </div>

      {/* Executive Board Summary Box */}
      <div className="p-6 bg-gradient-to-br from-slate-900 to-[#0b1528] rounded-2xl text-white shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-[#E2E8F0]/60 pb-3">
          <span className="text-xs font-bold text-teal-400 uppercase tracking-wider">Executive Overview — Board Pack</span>
          <span className="text-xs text-slate-400">Strictly Confidential</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-6 pt-2">
          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase">Gross Revenue (YTD)</span>
            <div className="text-2xl font-black text-white mt-1">{fmtCur(pnl.revenue || 42800000)}</div>
            <span className="text-[11px] text-teal-400">+28.4% YoY Growth</span>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase">Net Margin After Tax</span>
            <div className="text-2xl font-black text-emerald-400 mt-1">{fmtCur(pnl.profit || 11200000)}</div>
            <span className="text-[11px] text-emerald-300">26.1% Net Margin</span>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase">Total Liquid Treasury</span>
            <div className="text-2xl font-black text-white mt-1">₹ 2,45,00,000</div>
            <span className="text-[11px] text-slate-300">24 Months Cash Runway</span>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-400 uppercase">Audit &amp; ICFR Status</span>
            <div className="text-2xl font-black text-teal-300 mt-1">Unqualified</div>
            <span className="text-[11px] text-slate-300">Zero Statutory Exceptions</span>
          </div>
        </div>
      </div>

      {/* Segment Breakdown & Governance Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Segment Contribution */}
        <div className="bg-[var(--card-bg)] border border-[var(--border)] rounded-xl shadow-xs p-5">
          <h3 className="text-sm font-bold text-[var(--dark)] border-b border-[var(--border)] pb-3 mb-4 flex items-center justify-between">
            <span>Segmental Performance (YuktiPrep vs Enterprise)</span>
            <span className="text-xs font-mono text-teal-600">IND AS 108</span>
          </h3>

          <div className="space-y-3">
            <div className="p-3.5 rounded-lg border border-[var(--border)] bg-slate-50/50 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-[var(--dark)]">YuktiPrep B2C Online Prep</span>
                <p className="text-[11px] text-[var(--text-muted)]">Subscription enrollments, mock testing AI modules</p>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold font-mono text-[var(--dark)]">₹ 2,98,00,000</span>
                <span className="block text-[10px] text-emerald-600 font-semibold">69.6% Contribution</span>
              </div>
            </div>

            <div className="p-3.5 rounded-lg border border-[var(--border)] bg-slate-50/50 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-[var(--dark)]">YuktiEnterprise B2B Solutions</span>
                <p className="text-[11px] text-[var(--text-muted)]">Institutional licensing, campus testing infrastructure</p>
              </div>
              <div className="text-right">
                <span className="text-xs font-bold font-mono text-[var(--dark)]">₹ 1,30,00,000</span>
                <span className="block text-[10px] text-teal-600 font-semibold">30.4% Contribution</span>
              </div>
            </div>
          </div>
        </div>

        {/* Board Action Items & Governance Checklist */}
        <div className="bg-[var(--card-bg)] border border-[var(--border)] rounded-xl shadow-xs p-5">
          <h3 className="text-sm font-bold text-[var(--dark)] border-b border-[var(--border)] pb-3 mb-4">
            Board Governance &amp; Statutory Resolutions
          </h3>

          <div className="space-y-3">
            <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/30 flex items-start gap-3">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-bold text-emerald-950">Resolution 1: Approval of Financial Statements</span>
                <p className="text-emerald-800 mt-0.5">Formal adoption of Q3/Q4 books per Companies Act 2013 section 134.</p>
              </div>
            </div>

            <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/30 flex items-start gap-3">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-bold text-emerald-950">Resolution 2: ESOP Pool Expansion (10%)</span>
                <p className="text-emerald-800 mt-0.5">Allocation of 125,000 options for AI and engineering leadership retention.</p>
              </div>
            </div>

            <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-start gap-3">
              <Calendar className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-bold text-slate-900">Next Board Meeting: 24 January 2027</span>
                <p className="text-slate-600 mt-0.5">Physical session at Bangalore headquarters with statutory audit partners.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
