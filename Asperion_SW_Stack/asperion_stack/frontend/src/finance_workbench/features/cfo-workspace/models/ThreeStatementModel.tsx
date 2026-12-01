import React from 'react';
import { formatCurrency } from '../../../utils/formatters';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

interface ThreeStatementModelProps {
  inputData: any;
  onChange: (newData: any) => void;
  result: any;
}

export const ThreeStatementModel: React.FC<ThreeStatementModelProps> = ({
  inputData,
  onChange,
  result,
}) => {
  const opening = inputData?.opening || {
    cash: 500000,
    receivables: 100000,
    net_ppe: 200000,
    payables: 80000,
    deferred_revenue: 50000,
    tax_payable: 20000,
    debt: 100000,
    equity: 500000,
    retained_earnings: 50000,
  };

  const handleOpeningChange = (field: string, val: number) => {
    onChange({
      ...inputData,
      opening: {
        ...opening,
        [field]: val,
      },
    });
  };

  const chartData = (result?.rows || []).map((r: any) => ({
    period: `M${r.period}`,
    revenue: r.pnl?.revenue || 0,
    netIncome: r.pnl?.net_income || 0,
    cash: r.balance_sheet?.cash || 0,
    operatingCF: r.cashflow?.operating || 0,
  }));

  return (
    <div className="space-y-6">
      {/* 1. Opening Balance Sheet Inputs */}
      <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
          Opening Balance Sheet (Must Balance Assets = Liabilities + Equity)
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {Object.entries(opening).map(([k, v]) => (
            <div key={k} className="space-y-1">
              <label className="text-[11px] font-bold text-[#475569] uppercase tracking-wider">
                {k.replace('_', ' ')} (₹)
              </label>
              <input
                type="number"
                value={Number(v)}
                onChange={e => handleOpeningChange(k, parseFloat(e.target.value) || 0)}
                className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 2. Calculated Results Output */}
      {result && (
        <div className="space-y-6">
          {/* Chart */}
          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mb-3">
              12-Month Integrated Financial Forecast
            </h4>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="period" stroke="#64748B" tick={{ fontSize: 11 }} />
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
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Line type="monotone" dataKey="revenue" stroke="#1D4ED8" strokeWidth={2} name="Revenue" />
                  <Line type="monotone" dataKey="cash" stroke="#2563EB" strokeWidth={2} name="Closing Cash" />
                  <Line type="monotone" dataKey="netIncome" stroke="#15803D" strokeWidth={2} name="Net Income" />
                  <Line type="monotone" dataKey="operatingCF" stroke="#7C3AED" strokeWidth={2} name="Operating Cash Flow" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Table */}
          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs overflow-x-auto">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mb-3">
              Monthly Financial Model Matrix
            </h4>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#475569] font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Period</th>
                  <th className="py-2.5 px-3 text-right">Revenue</th>
                  <th className="py-2.5 px-3 text-right">Gross Profit</th>
                  <th className="py-2.5 px-3 text-right">EBITDA</th>
                  <th className="py-2.5 px-3 text-right">Net Income</th>
                  <th className="py-2.5 px-3 text-right">Operating CF</th>
                  <th className="py-2.5 px-3 text-right">Ending Cash</th>
                  <th className="py-2.5 px-3 text-center">B/S Check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] font-mono text-[#334155]">
                {(result?.rows || []).map((r: any) => (
                  <tr key={r.period} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3 font-bold text-[#1D4ED8]">Month {r.period}</td>
                    <td className="py-2.5 px-3 text-right text-[#0F172A] font-bold">{formatCurrency(r.pnl?.revenue)}</td>
                    <td className="py-2.5 px-3 text-right">{formatCurrency(r.pnl?.gross_profit)}</td>
                    <td className="py-2.5 px-3 text-right">{formatCurrency(r.pnl?.ebitda)}</td>
                    <td className="py-2.5 px-3 text-right text-[#15803D] font-bold">{formatCurrency(r.pnl?.net_income)}</td>
                    <td className="py-2.5 px-3 text-right text-[#7C3AED]">{formatCurrency(r.cashflow?.operating)}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-[#0F172A]">{formatCurrency(r.balance_sheet?.cash)}</td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D] text-[10px] font-bold border border-[#86EFAC]">
                        {r.balance_check === 0 ? '₹0.00' : r.balance_check}
                      </span>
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
