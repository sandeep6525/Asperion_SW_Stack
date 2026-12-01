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

interface FundraiseModelProps {
  inputData: any;
  onChange: (newData: any) => void;
  result: any;
}

export const FundraiseModel: React.FC<FundraiseModelProps> = ({
  inputData,
  onChange,
  result,
}) => {
  const chartData = result ? [
    { name: 'Net Capital', amount: result.net_capital_required || 0 },
    { name: 'Gross Target', amount: result.gross_raise_required || 0 },
    { name: 'Safety Buffer', amount: inputData?.minimum_cash || 200000 },
  ] : [];

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
          Fundraising &amp; Lead Time Assumptions
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#475569] uppercase">Opening Cash (₹)</label>
            <input
              type="number"
              value={inputData?.opening_cash || 400000}
              onChange={e => onChange({ ...inputData, opening_cash: parseFloat(e.target.value) || 0 })}
              className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#475569] uppercase">Safety Buffer (₹)</label>
            <input
              type="number"
              value={inputData?.minimum_cash || 200000}
              onChange={e => onChange({ ...inputData, minimum_cash: parseFloat(e.target.value) || 0 })}
              className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#475569] uppercase">Raise Cost Rate</label>
            <input
              type="number"
              step="0.01"
              value={inputData?.raise_cost_rate || 0.05}
              onChange={e => onChange({ ...inputData, raise_cost_rate: parseFloat(e.target.value) || 0 })}
              className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#475569] uppercase">Lead Time (Months)</label>
            <input
              type="number"
              value={inputData?.lead_time_months || 3}
              onChange={e => onChange({ ...inputData, lead_time_months: parseFloat(e.target.value) || 0 })}
              className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
        </div>
      </div>

      {result && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] shadow-xs">
              <span className="text-[11px] font-bold text-[#475569] uppercase">Net Capital Required</span>
              <div className="text-xl font-black text-[#0F172A] mt-1">{formatCurrency(result.net_capital_required)}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] shadow-xs">
              <span className="text-[11px] font-bold text-[#475569] uppercase">Gross Raise Target</span>
              <div className="text-xl font-black text-[#1D4ED8] mt-1">{formatCurrency(result.gross_raise_required)}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] shadow-xs">
              <span className="text-[11px] font-bold text-[#475569] uppercase">Campaign Launch Horizon</span>
              <div className="text-xl font-black text-[#D97706] mt-1">
                {result.start_raise_by_month !== null ? `Month ${result.start_raise_by_month}` : 'Immediate'}
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Capital Requirements Breakdown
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
                  <Bar dataKey="amount" fill="#1D4ED8" name="Amount" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
