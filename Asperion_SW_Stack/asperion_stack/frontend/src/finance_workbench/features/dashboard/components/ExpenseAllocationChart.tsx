import React from 'react';
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import { formatCurrency } from '../../../utils/formatters';

interface ExpenseItem {
  name: string;
  amount: number;
}

interface ExpenseAllocationChartProps {
  expenses: ExpenseItem[];
}

const COLORS = ['#DC2626', '#EA580C', '#D97706', '#1D4ED8', '#2563EB', '#7C3AED'];

export const ExpenseAllocationChart: React.FC<ExpenseAllocationChartProps> = ({ expenses }) => {
  const displayData = expenses.length > 0 ? expenses : [
    { name: 'Cloud Infrastructure & AI Compute (AWS/GCP)', amount: 145000 },
    { name: 'Core Engineering Payroll & Consultants', amount: 320000 },
    { name: 'Sales, Marketing & Lead Acquisition', amount: 85000 },
    { name: 'Statutory GST & Corporate Taxes', amount: 35000 },
    { name: 'General & Administrative Facilities', amount: 45000 },
  ];

  const totalExpense = displayData.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-sm flex flex-col justify-between">
      <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#0F172A] tracking-wide">Operating Expense Allocation &amp; Burn</h3>
          <p className="text-xs text-[#64748B] mt-0.5">Functional cost distribution across operational accounts</p>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA] uppercase">
          Cost Centers
        </span>
      </div>

      <div className="h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={displayData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={95}
              paddingAngle={4}
              dataKey="amount"
            >
              {displayData.map((_, idx) => (
                <Cell key={`cell-${idx}`} fill={COLORS[idx % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: '#0F172A',
                borderColor: '#1E3A5F',
                borderRadius: '0.75rem',
                fontSize: '12px',
                color: '#FFFFFF',
              }}
              formatter={(val: any) => [formatCurrency(Number(val)), 'Expenditure']}
            />
            <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 pt-4 border-t border-[#F1F5F9] flex items-center justify-between text-xs text-[#64748B]">
        <span>Cumulative Operating Outlay: <strong className="text-[#0F172A] font-bold">{formatCurrency(totalExpense)}</strong></span>
        <span className="font-mono text-[11px] text-[#1D4ED8] font-semibold">Expense Class 5000</span>
      </div>
    </div>
  );
};

