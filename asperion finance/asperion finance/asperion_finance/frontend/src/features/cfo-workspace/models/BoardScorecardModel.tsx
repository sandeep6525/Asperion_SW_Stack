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

interface BoardScorecardModelProps {
  inputData: any;
  onChange: (newData: any) => void;
  result: any;
}

export const BoardScorecardModel: React.FC<BoardScorecardModelProps> = ({
  inputData,
  onChange,
  result,
}) => {
  const chartData = (result?.rows || []).map((r: any) => ({
    name: r.name,
    actual: typeof r.actual === 'number' ? r.actual : 0,
    target: typeof r.target === 'number' ? r.target : 0,
  }));

  return (
    <div className="space-y-6">
      {result && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#0D9488]">
              Board Scorecard Metric Variance vs Target
            </h4>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="name" stroke="#64748B" tick={{ fontSize: 10 }} />
                  <YAxis stroke="#64748B" tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#10243A', borderColor: '#334155', color: '#FFFFFF', borderRadius: 8 }}
                  />
                  <Legend />
                  <Bar dataKey="actual" fill="#0D9488" name="Actual" />
                  <Bar dataKey="target" fill="#2563EB" name="Board Target" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs overflow-x-auto">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#0D9488] mb-3">
              Fiduciary Board KPI Variance Scorecard
            </h4>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#475569] font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-3">Metric Name</th>
                  <th className="py-2.5 px-3 text-right">Actual Value</th>
                  <th className="py-2.5 px-3 text-right">Target Value</th>
                  <th className="py-2.5 px-3 text-right">Variance</th>
                  <th className="py-2.5 px-3 text-center">Board Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] font-mono text-[#334155]">
                {result.rows.map((r: any) => {
                  const isPass = r.status === 'on_track' || r.status === 'pass';
                  return (
                    <tr key={r.name} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 px-3 font-sans font-bold text-[#172B4D]">{r.name}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#0D9488]">
                        {typeof r.actual === 'number' ? r.actual.toLocaleString() : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {typeof r.target === 'number' ? r.target.toLocaleString() : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#64748B]">
                        {typeof r.delta === 'number' ? (r.delta > 0 ? `+${r.delta}` : r.delta) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold font-sans uppercase border ${
                            isPass
                              ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
                              : 'bg-[#FEF3C7] text-[#D97706] border-[#FDE68A]'
                          }`}
                        >
                          {r.status || 'REPORTED'}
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
