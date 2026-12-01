import React from 'react';
import {
  PieChart as RechartsPie,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { formatCurrency } from '../../../utils/formatters';

interface CapitalStructureChartProps {
  assets: number;
  liabilities: number;
  equity: number;
}

const COLORS = ['#0D9488', '#2563EB', '#8B5CF6'];

export const CapitalStructureChart: React.FC<CapitalStructureChartProps> = ({
  assets,
  liabilities,
  equity,
}) => {
  const data = [
    { name: 'Contributed Equity', value: Math.max(0, equity) },
    { name: 'Current Liabilities', value: Math.max(0, liabilities) },
    { name: 'Retained Assets Surplus', value: Math.max(0, assets - liabilities) },
  ];

  return (
    <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#10243A] tracking-wide">Capital Structure &amp; Balance Sheet</h3>
          <p className="text-xs text-[#64748B] mt-0.5">Asset backing, debt obligations, and shareholder equity</p>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F3E8FF] text-[#7E22CE] border border-[#E9D5FF] uppercase">
          Reconciliation
        </span>
      </div>

      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RechartsPie>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={65}
              outerRadius={95}
              paddingAngle={5}
              dataKey="value"
            >
              {data.map((_, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: '#10243A',
                borderColor: '#1E3A5F',
                borderRadius: '0.75rem',
                fontSize: '12px',
                color: '#FFFFFF',
              }}
              formatter={(value: any) => [formatCurrency(Number(value)), 'Capital Amount']}
            />
            <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
          </RechartsPie>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 pt-4 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#64748B]">
        <span>Total Backing Assets: <strong className="text-[#10243A] font-bold">{formatCurrency(assets)}</strong></span>
        <span className="font-mono text-[11px] text-[#0D9488] font-semibold">Ind AS Compliant</span>
      </div>
    </div>
  );
};

