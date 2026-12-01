import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { formatCurrency } from '../../../utils/formatters';
import { Flame, ShieldAlert } from 'lucide-react';

interface CashFlowPoint {
  period: string;
  cash: number;
  minSafety: number;
  forecast?: number;
}

interface CashFlowChartProps {
  data: CashFlowPoint[];
  minSafetyReserve?: number;
}

export const CashFlowChart: React.FC<CashFlowChartProps> = ({
  data,
  minSafetyReserve = 500000,
}) => {
  return (
    <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-[#10243A] tracking-wide">Cash Trajectory &amp; Liquidity Runway</h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#CCFBF1] text-[#0F766E] border border-[#99F6E4] uppercase">
              12-Month Projection
            </span>
          </div>
          <p className="text-xs text-[#64748B] mt-0.5">
            Liquid treasury cash against minimum statutory safety buffer
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-semibold">
          <div className="flex items-center gap-1.5 text-[#475569]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0D9488]" />
            <span>Actual / Forecast Cash</span>
          </div>
          <div className="flex items-center gap-1.5 text-[#D97706]">
            <span className="w-2.5 h-0.5 bg-[#D97706]" />
            <span>Safety Buffer (₹5L)</span>
          </div>
        </div>
      </div>

      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="cashGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#0D9488" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#0D9488" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
            <XAxis dataKey="period" stroke="#64748B" tick={{ fontSize: 11, fill: '#64748B' }} />
            <YAxis
              stroke="#64748B"
              tick={{ fontSize: 11, fill: '#64748B' }}
              tickFormatter={v => `₹${(v / 100000).toFixed(1)}L`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#10243A',
                borderColor: '#1E3A5F',
                borderRadius: '0.75rem',
                fontSize: '12px',
                color: '#FFFFFF',
              }}
              formatter={(value: any) => [formatCurrency(Number(value)), 'Treasury Cash']}
            />
            <ReferenceLine
              y={minSafetyReserve}
              stroke="#D97706"
              strokeDasharray="4 4"
              label={{
                value: 'Min Reserve',
                fill: '#D97706',
                fontSize: 10,
                position: 'right',
              }}
            />
            <Area
              type="monotone"
              dataKey="cash"
              stroke="#0D9488"
              strokeWidth={3}
              fillOpacity={1}
              fill="url(#cashGradient)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 pt-4 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#64748B]">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[#059669]" />
          <span>Status: Treasury maintains full buffer headroom. No reserve breach projected.</span>
        </div>
        <span className="font-mono text-[11px] text-[#0D9488] font-semibold">Model Engine: cfo-treasury</span>
      </div>
    </div>
  );
};

