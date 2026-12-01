import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { formatCurrency } from '../../../utils/formatters';

interface RevenueExpensePoint {
  month: string;
  revenue: number;
  expenses: number;
  netProfit: number;
}

interface RevenueExpenseChartProps {
  data: RevenueExpensePoint[];
}

export const RevenueExpenseChart: React.FC<RevenueExpenseChartProps> = ({ data }) => {
  return (
    <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#10243A] tracking-wide">Revenue vs Operating Expenses</h3>
          <p className="text-xs text-[#64748B] mt-0.5">Monthly Ind AS recognized income against operating burn</p>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1D4ED8] border border-[#BFDBFE] uppercase">
          P&amp;L Performance
        </span>
      </div>

      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
            <XAxis dataKey="month" stroke="#64748B" tick={{ fontSize: 11, fill: '#64748B' }} />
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
              formatter={(value: any, name: any) => [
                formatCurrency(Number(value)),
                name === 'revenue' ? 'Revenue' : (name === 'expenses' ? 'Expenses' : 'Net Margin'),
              ]}
            />
            <Legend
              wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }}
              formatter={v => (v === 'revenue' ? 'Revenue' : (v === 'expenses' ? 'Expenses' : 'Net Margin'))}
            />
            <Bar dataKey="revenue" fill="#0D9488" radius={[4, 4, 0, 0]} />
            <Bar dataKey="expenses" fill="#DC2626" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 pt-4 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#64748B]">
        <span>Operating Profitability Trend</span>
        <span className="font-mono text-[11px] text-[#0D9488] font-semibold">Accrual Accounting</span>
      </div>
    </div>
  );
};

