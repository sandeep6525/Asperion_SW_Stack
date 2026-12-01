import React from 'react';
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

interface FinancialHealthChartProps {
  currentRatio: number;
  quickRatio: number;
  solvencyRatio: number;
  operatingMarginRatio: number;
  cashRunwayScore: number;
  balanceIntegrityScore: number;
}

export const FinancialHealthChart: React.FC<FinancialHealthChartProps> = ({
  currentRatio,
  quickRatio,
  solvencyRatio,
  operatingMarginRatio,
  cashRunwayScore,
  balanceIntegrityScore,
}) => {
  const radarData = [
    { subject: 'Current Ratio', value: Math.min(100, currentRatio * 40) },
    { subject: 'Quick Ratio', value: Math.min(100, quickRatio * 45) },
    { subject: 'Solvency & Debt', value: Math.min(100, solvencyRatio * 80) },
    { subject: 'Net Margin', value: Math.min(100, Math.max(0, operatingMarginRatio * 100)) },
    { subject: 'Cash Runway', value: Math.min(100, cashRunwayScore) },
    { subject: 'B/S Invariant', value: balanceIntegrityScore },
  ];

  return (
    <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
      <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#10243A] tracking-wide">Financial Health &amp; Solvency Radar</h3>
          <p className="text-xs text-[#64748B] mt-0.5">DuPont decomposition, liquidity buffers, and debt coverage</p>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#CCFBF1] text-[#0F766E] border border-[#99F6E4] uppercase">
          Quant Metrics
        </span>
      </div>

      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={radarData}>
            <PolarGrid stroke="#E2E8F0" />
            <PolarAngleAxis dataKey="subject" stroke="#64748B" tick={{ fontSize: 10, fill: '#64748B' }} />
            <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#CBD5E1" tick={{ fontSize: 9, fill: '#64748B' }} />
            <Radar name="Institutional Score" dataKey="value" stroke="#0D9488" fill="#0D9488" fillOpacity={0.25} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#10243A',
                borderColor: '#1E3A5F',
                borderRadius: '0.75rem',
                fontSize: '12px',
                color: '#FFFFFF',
              }}
              formatter={(val: any) => [`${Number(val).toFixed(0)}/100`, 'Health Index']}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 pt-4 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#64748B]">
        <span>Current Ratio: <strong className="text-[#10243A] font-bold">{currentRatio.toFixed(2)}x</strong> | Quick Ratio: <strong className="text-[#10243A] font-bold">{quickRatio.toFixed(2)}x</strong></span>
        <span className="font-mono text-[11px] text-[#0D9488] font-semibold">Solvency Safe</span>
      </div>
    </div>
  );
};

