import React from 'react';
import { formatCurrency } from '../../../utils/formatters';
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

interface AllocationModelProps {
  inputData: any;
  onChange: (newData: any) => void;
  result: any;
}

export const AllocationModel: React.FC<AllocationModelProps> = ({
  inputData,
  onChange,
  result,
}) => {
  const budget = inputData?.budget || 1000000;
  const projects = inputData?.projects || [];

  const chartData = projects.map((p: any) => ({
    name: p.name,
    cost: p.initial_cost || 0,
    selected: result?.selected?.includes(p.name) ? 'Selected' : 'Omitted',
  }));

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
            Investment Capital Constraint
          </h4>
          <span className="text-xs text-[#64748B]">Total Investment Budget: <strong className="text-[#0F172A]">{formatCurrency(budget)}</strong></span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#475569] font-bold uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3">Project Candidate</th>
                <th className="py-2.5 px-3 text-right">Upfront Cost (₹)</th>
                <th className="py-2.5 px-3 text-right">Forecast Cashflow Periods</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] font-mono text-[#334155]">
              {projects.map((p: any, idx: number) => (
                <tr key={idx} className="hover:bg-[#F8FAFC]">
                  <td className="py-2 px-3 font-sans font-bold text-[#0F172A]">{p.name}</td>
                  <td className="py-2 px-3 text-right text-[#DC2626]">{formatCurrency(p.initial_cost)}</td>
                  <td className="py-2 px-3 text-right text-[#2563EB]">{(p.future_cashflows || []).length} Periods</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {result && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] shadow-xs">
              <span className="text-[11px] font-bold text-[#475569] uppercase">Selected Projects</span>
              <div className="text-base font-bold text-[#1D4ED8] mt-1">{(result.selected || []).join(', ')}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] shadow-xs">
              <span className="text-[11px] font-bold text-[#475569] uppercase">Capital Allocated</span>
              <div className="text-xl font-black text-[#0F172A] mt-1">{formatCurrency(result.capital_used)}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] shadow-xs">
              <span className="text-[11px] font-bold text-[#475569] uppercase">Maximized Aggregate NPV</span>
              <div className="text-xl font-black text-[#15803D] mt-1">{formatCurrency(result.total_npv)}</div>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Project Upfront Capital Requirements
            </h4>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" stroke="#64748B" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#64748B" tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', color: '#FFFFFF', borderRadius: 8 }}
                    formatter={(v: any) => [formatCurrency(Number(v)), '']}
                  />
                  <Legend />
                  <Bar dataKey="cost" fill="#1D4ED8" name="Initial Cost" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
