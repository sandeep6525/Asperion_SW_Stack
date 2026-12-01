import React from 'react';
import { formatCurrency } from '../../../utils/formatters';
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

interface TreasuryModelProps {
  inputData: any;
  onChange: (newData: any) => void;
  result: any;
}

export const TreasuryModel: React.FC<TreasuryModelProps> = ({
  inputData,
  onChange,
  result,
}) => {
  const openingCash = inputData?.opening_cash || 500000;
  const minimumCash = inputData?.minimum_cash || 200000;

  const handleScalarChange = (field: string, val: number) => {
    onChange({
      ...inputData,
      [field]: val,
    });
  };

  const chartData = (result?.rows || []).map((r: any) => ({
    week: `W${r.week}`,
    closingCash: r.closing_cash,
    inflows: r.inflows,
    outflows: r.outflows,
    bufferHeadroom: r.buffer_headroom,
  }));

  return (
    <div className="space-y-6">
      {/* 1. Global Treasury Parameters */}
      <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
          Treasury Cash Parameters
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#475569] uppercase tracking-wider">
              Opening Treasury Cash (₹)
            </label>
            <input
              type="number"
              value={openingCash}
              onChange={e => handleScalarChange('opening_cash', parseFloat(e.target.value) || 0)}
              className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#475569] uppercase tracking-wider">
              Minimum Safety Buffer (₹)
            </label>
            <input
              type="number"
              value={minimumCash}
              onChange={e => handleScalarChange('minimum_cash', parseFloat(e.target.value) || 0)}
              className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
        </div>
      </div>

      {/* 2. Calculated Treasury Visuals & Matrix */}
      {result && (
        <div className="space-y-6">
          {/* Key Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] shadow-xs">
              <span className="text-[11px] font-bold text-[#475569] uppercase">Lowest Projected Cash</span>
              <div className="text-xl font-black text-[#0F172A] mt-1">{formatCurrency(result.lowest_cash)}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] shadow-xs">
              <span className="text-[11px] font-bold text-[#475569] uppercase">First Buffer Breach</span>
              <div className="text-xl font-black text-[#15803D] mt-1">
                {result.first_buffer_breach ? `Week ${result.first_buffer_breach}` : 'No Breach (Safe)'}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] shadow-xs">
              <span className="text-[11px] font-bold text-[#475569] uppercase">Required Liquidity Infusion</span>
              <div className="text-xl font-black text-[#1D4ED8] mt-1">{formatCurrency(result.required_liquidity)}</div>
            </div>
          </div>

          {/* Chart */}
          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mb-3">
              13-Week Cash Trajectory
            </h4>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="week" stroke="#64748B" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#64748B" tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0F172A',
                      borderColor: '#334155',
                      color: '#FFFFFF',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                    }}
                    formatter={(v: any) => formatCurrency(Number(v))}
                  />
                  <ReferenceLine y={minimumCash} stroke="#D97706" strokeDasharray="4 4" label={{ value: 'Min Buffer', fill: '#D97706', fontSize: 10 }} />
                  <Area type="monotone" dataKey="closingCash" stroke="#1D4ED8" fill="#1D4ED8" fillOpacity={0.15} name="Closing Cash" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Table */}
          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs overflow-x-auto">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mb-3">
              13-Week Cash Receipts &amp; Disbursements Ledger
            </h4>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#475569] font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Week</th>
                  <th className="py-2.5 px-3 text-right">Opening Cash</th>
                  <th className="py-2.5 px-3 text-right">Inflows</th>
                  <th className="py-2.5 px-3 text-right">Outflows</th>
                  <th className="py-2.5 px-3 text-right">Closing Cash</th>
                  <th className="py-2.5 px-3 text-right">Buffer Headroom</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] font-mono text-[#334155]">
                {(result?.rows || []).map((r: any) => (
                  <tr key={r.week} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3 font-bold text-[#1D4ED8]">Week {r.week}</td>
                    <td className="py-2.5 px-3 text-right">{formatCurrency(r.opening_cash)}</td>
                    <td className="py-2.5 px-3 text-right text-[#15803D] font-bold">+{formatCurrency(r.inflows)}</td>
                    <td className="py-2.5 px-3 text-right text-[#DC2626]">-{formatCurrency(r.outflows)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#0F172A]">{formatCurrency(r.closing_cash)}</td>
                    <td className="py-2.5 px-3 text-right text-[#1E40AF] font-medium">{formatCurrency(r.buffer_headroom)}</td>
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
