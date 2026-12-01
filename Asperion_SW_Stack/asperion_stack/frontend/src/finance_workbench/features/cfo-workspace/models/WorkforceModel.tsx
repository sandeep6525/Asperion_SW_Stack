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

interface WorkforceModelProps {
  inputData: any;
  onChange: (newData: any) => void;
  result: any;
}

export const WorkforceModel: React.FC<WorkforceModelProps> = ({
  inputData,
  onChange,
  result,
}) => {
  const months = inputData?.months || 12;
  const roles = inputData?.roles || [];

  const chartData = (result?.rows || []).map((row: any) => ({
    month: `M${row.month}`,
    salary: row.salary || 0,
    employerCost: row.employer_cost || 0,
    oneOff: row.one_off || 0,
    total: row.total || 0,
  }));

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
            Workforce Roles &amp; Headcount Plan
          </h4>
          <span className="text-xs text-[#64748B]">Forecast Horizon: <strong className="text-[#0F172A]">{months} Months</strong></span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#475569] font-bold uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3">Role Title</th>
                <th className="py-2.5 px-3 text-right">Headcount</th>
                <th className="py-2.5 px-3 text-right">Monthly Salary (₹)</th>
                <th className="py-2.5 px-3 text-right">Employer Loading</th>
                <th className="py-2.5 px-3 text-right">Start Month</th>
                <th className="py-2.5 px-3 text-right">End Month</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] font-mono text-[#334155]">
              {roles.map((r: any, idx: number) => (
                <tr key={idx} className="hover:bg-[#F8FAFC]">
                  <td className="py-2 px-3 font-sans font-bold text-[#0F172A]">{r.role}</td>
                  <td className="py-2 px-3 text-right">{r.headcount}</td>
                  <td className="py-2 px-3 text-right text-[#15803D] font-bold">{formatCurrency(r.monthly_salary)}</td>
                  <td className="py-2 px-3 text-right">{(r.employer_rate * 100).toFixed(0)}%</td>
                  <td className="py-2 px-3 text-right">Month {r.start_month}</td>
                  <td className="py-2 px-3 text-right">Month {r.end_month}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {result && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs flex items-center justify-between">
            <span className="text-xs font-bold text-[#475569] uppercase">Cumulative Workforce &amp; Founder Outlay</span>
            <span className="text-2xl font-black text-[#0F172A]">{formatCurrency(result.total)}</span>
          </div>

          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Monthly Payroll Outlay Trend
            </h4>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" stroke="#64748B" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#64748B" tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', color: '#FFFFFF', borderRadius: 8 }}
                    formatter={(v: any) => [formatCurrency(Number(v)), '']}
                  />
                  <Legend />
                  <Bar dataKey="salary" fill="#1D4ED8" stackId="a" name="Base Salary" />
                  <Bar dataKey="employerCost" fill="#2563EB" stackId="a" name="Employer Loading" />
                  <Bar dataKey="oneOff" fill="#D97706" stackId="a" name="One-Off Hiring" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs overflow-x-auto">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mb-3">
              Monthly Payroll Cash Schedule
            </h4>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#475569] font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Month</th>
                  <th className="py-2.5 px-3 text-right">Base Salary</th>
                  <th className="py-2.5 px-3 text-right">Employer Costs</th>
                  <th className="py-2.5 px-3 text-right">One-Off Hiring</th>
                  <th className="py-2.5 px-3 text-right">Total Monthly Cash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] font-mono text-[#334155]">
                {(result?.rows || []).map((row: any) => (
                  <tr key={row.month} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3 font-bold text-[#1D4ED8]">Month {row.month}</td>
                    <td className="py-2.5 px-3 text-right">{formatCurrency(row.salary)}</td>
                    <td className="py-2.5 px-3 text-right text-[#475569]">{formatCurrency(row.employer_cost)}</td>
                    <td className="py-2.5 px-3 text-right text-[#D97706]">{formatCurrency(row.one_off)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#0F172A]">{formatCurrency(row.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
