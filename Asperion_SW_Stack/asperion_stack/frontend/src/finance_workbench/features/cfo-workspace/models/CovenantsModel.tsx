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

interface CovenantsModelProps {
  inputData: any;
  onChange: (newData: any) => void;
  result: any;
}

export const CovenantsModel: React.FC<CovenantsModelProps> = ({
  inputData,
  onChange,
  result,
}) => {
  const chartData = (result?.rows || []).map((r: any) => ({
    metric: r.metric.replace(/_/g, ' ').toUpperCase(),
    actual: typeof r.value === 'number' ? r.value : 0,
    threshold: typeof r.threshold === 'number' ? r.threshold : 0,
  }));

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
          Debt &amp; Banking Parameters
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#475569] uppercase">Cash (₹)</label>
            <input
              type="number"
              value={inputData?.cash || 250000}
              onChange={e => onChange({ ...inputData, cash: parseFloat(e.target.value) || 0 })}
              className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#475569] uppercase">Bank Debt (₹)</label>
            <input
              type="number"
              value={inputData?.debt || 100000}
              onChange={e => onChange({ ...inputData, debt: parseFloat(e.target.value) || 0 })}
              className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#475569] uppercase">Annual EBITDA (₹)</label>
            <input
              type="number"
              value={inputData?.annual_ebitda || 200000}
              onChange={e => onChange({ ...inputData, annual_ebitda: parseFloat(e.target.value) || 0 })}
              className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[#475569] uppercase">Annual Debt Service (₹)</label>
            <input
              type="number"
              value={inputData?.annual_debt_service || 30000}
              onChange={e => onChange({ ...inputData, annual_debt_service: parseFloat(e.target.value) || 0 })}
              className="w-full h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>
        </div>
      </div>

      {result && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
              Covenant Actual vs Threshold Comparison
            </h4>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="metric" stroke="#64748B" tick={{ fontSize: 10 }} />
                  <YAxis stroke="#64748B" tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', color: '#FFFFFF', borderRadius: 8 }}
                  />
                  <Legend />
                  <Bar dataKey="actual" fill="#1D4ED8" name="Actual Ratio / Value" />
                  <Bar dataKey="threshold" fill="#D97706" name="Covenant Limit" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs overflow-x-auto">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mb-3">
              Banking Covenant Compliance Scorecard
            </h4>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#475569] font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Covenant Metric</th>
                  <th className="py-2.5 px-3 text-right">Actual Ratio / Value</th>
                  <th className="py-2.5 px-3 text-right">Contract Threshold</th>
                  <th className="py-2.5 px-3 text-right">Headroom</th>
                  <th className="py-2.5 px-3 text-center">Compliance Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] font-mono text-[#334155]">
                {(result?.rows || []).map((r: any) => {
                  const isPass = r.status === 'pass';
                  return (
                    <tr key={r.metric} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 px-3 font-sans font-bold text-[#0F172A]">{r.metric.replace(/_/g, ' ').toUpperCase()}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#1D4ED8]">
                        {typeof r.value === 'number' ? r.value.toFixed(2) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {typeof r.threshold === 'number' ? r.threshold.toFixed(2) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#64748B]">
                        {typeof r.headroom === 'number' ? r.headroom.toFixed(2) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold font-sans uppercase border ${
                            isPass
                              ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
                              : 'bg-[#FEE2E2] text-[#DC2626] border-[#FCA5A5]'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
