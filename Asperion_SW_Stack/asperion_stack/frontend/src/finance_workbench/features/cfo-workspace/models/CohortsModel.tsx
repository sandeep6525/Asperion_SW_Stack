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

interface CohortsModelProps {
  inputData: any;
  onChange: (newData: any) => void;
  result: any;
}

export const CohortsModel: React.FC<CohortsModelProps> = ({
  inputData,
  onChange,
  result,
}) => {
  const cohorts = inputData?.cohorts || [];

  const chartData = (result?.cohorts || []).map((c: any) => ({
    name: c.name,
    users: Math.round(c.ending_active_users || 0),
    netMargin: c.cumulative_contribution_after_cac || 0,
    payback: c.payback_months || 0,
  }));

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
          Subscriber Acquisition Cohorts
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#475569] font-bold uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3">Cohort Name</th>
                <th className="py-2.5 px-3 text-right">Start Month</th>
                <th className="py-2.5 px-3 text-right">Initial Users</th>
                <th className="py-2.5 px-3 text-right">Monthly ARPU (₹)</th>
                <th className="py-2.5 px-3 text-right">Monthly Churn</th>
                <th className="py-2.5 px-3 text-right">Acquisition CAC Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] font-mono text-[#334155]">
              {cohorts.map((c: any, idx: number) => (
                <tr key={idx} className="hover:bg-[#F8FAFC]">
                  <td className="py-2 px-3 font-sans font-bold text-[#0F172A]">{c.name}</td>
                  <td className="py-2 px-3 text-right">Month {c.start_month}</td>
                  <td className="py-2 px-3 text-right">{c.users}</td>
                  <td className="py-2 px-3 text-right text-[#15803D] font-bold">{formatCurrency(c.monthly_arpu)}</td>
                  <td className="py-2 px-3 text-right text-[#DC2626]">{(c.monthly_churn * 100).toFixed(1)}%</td>
                  <td className="py-2 px-3 text-right text-[#D97706]">{formatCurrency(c.acquisition_spend)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {result && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Cohort Margin &amp; Retention Comparison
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
                  <Bar dataKey="netMargin" fill="#1D4ED8" name="Net Margin After CAC" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs overflow-x-auto">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mb-3">
              Cohort LTV &amp; Payback Performance Matrix
            </h4>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#475569] font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Cohort Name</th>
                  <th className="py-2.5 px-3 text-right">Ending Active Users</th>
                  <th className="py-2.5 px-3 text-right">Net Cumulative Margin (Post-CAC)</th>
                  <th className="py-2.5 px-3 text-right">CAC Payback Horizon</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] font-mono text-[#334155]">
                {(result?.cohorts || []).map((c: any) => (
                  <tr key={c.name} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3 font-bold text-[#0F172A] font-sans">{c.name}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#2563EB]">{Math.round(c.ending_active_users)} Users</td>
                    <td className={`py-2.5 px-3 text-right font-bold ${c.cumulative_contribution_after_cac >= 0 ? 'text-[#15803D]' : 'text-[#DC2626]'}`}>
                      {formatCurrency(c.cumulative_contribution_after_cac)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#1D4ED8] font-bold">
                      {c.payback_months ? `${c.payback_months} Months` : 'Unrecovered'}
                    </td>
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
