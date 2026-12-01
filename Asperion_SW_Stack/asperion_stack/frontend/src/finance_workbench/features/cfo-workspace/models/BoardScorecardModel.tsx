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
  const rows: any[] = result?.scorecard || result?.rows || [];
  const chartData = rows.map((r: any) => ({
    name: r.name,
    actual: typeof r.actual === 'number' ? r.actual : 0,
    target: typeof r.target === 'number' ? r.target : 0,
  }));

  const items: any[] = inputData?.scorecard_items || [];
  const decisions: any[] = result?.decisions || inputData?.decisions || [];
  const unresolved: any[] = result?.unresolved_items || [];
  const attention: any[] = result?.attention_items || [];

  return (
    <div className="space-y-6">
      {/* Input Summary & As-Of Control */}
      <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] m-0">
            Board Scorecard Inputs &amp; Governance Items
          </h4>
          <div className="flex items-center gap-2 text-xs">
            <label className="font-semibold text-[#475569]">As Of:</label>
            <input
              type="date"
              value={inputData?.as_of || '2026-11-10'}
              onChange={(e) => onChange({ ...inputData, as_of: e.target.value })}
              className="px-2.5 py-1 rounded-lg border border-[#CBD5E1] text-xs font-mono text-[#0F172A]"
            />
          </div>
        </div>
        {items.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {items.map((item: any, idx: number) => (
              <div key={idx} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                <div>
                  <div className="font-bold text-[#0F172A]">{item.name}</div>
                  <div className="text-[11px] text-[#64748B]">Owner: {item.owner || 'Founder'}</div>
                </div>
                <div className="text-right font-mono">
                  <div className="font-bold text-[#1D4ED8]">
                    {typeof item.actual === 'number' ? item.actual.toLocaleString() : 'Unknown'}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    Target: {typeof item.target === 'number' ? item.target.toLocaleString() : 'Not Set'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#64748B] m-0">
            Click <strong>Load Example</strong> or <strong>Calculate</strong> to evaluate the Board Decision Scorecard.
          </p>
        )}
      </div>

      {result && (
        <div className="space-y-6">
          {chartData.length > 0 && (
            <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                Board Scorecard Metric Variance vs Target
              </h4>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" stroke="#64748B" tick={{ fontSize: 10 }} />
                    <YAxis stroke="#64748B" tick={{ fontSize: 11 }} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', color: '#FFFFFF', borderRadius: 8 }}
                    />
                    <Legend />
                    <Bar dataKey="actual" fill="#1D4ED8" name="Actual" />
                    <Bar dataKey="target" fill="#2563EB" name="Board Target" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs overflow-x-auto">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] mb-3">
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
                {rows.map((r: any) => {
                  const isPass = r.status === 'on_track' || r.status === 'pass';
                  const diff = r.variance ?? r.delta;
                  return (
                    <tr key={r.name} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 px-3 font-sans font-bold text-[#0F172A]">{r.name}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#1D4ED8]">
                        {typeof r.actual === 'number' ? r.actual.toLocaleString() : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {typeof r.target === 'number' ? r.target.toLocaleString() : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#64748B]">
                        {typeof diff === 'number' ? (diff > 0 ? `+${diff}` : diff) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold font-sans uppercase border ${
                            isPass
                              ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
                              : 'bg-[#FEF3C7] text-[#D97706] border-[#FDE68A]'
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

          {(decisions.length > 0 || unresolved.length > 0 || attention.length > 0) && (
            <div className="p-5 rounded-2xl bg-[#FFFFFF] border border-[#E2E8F0] shadow-xs space-y-3 text-xs">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] m-0">
                Board Decisions &amp; Open Governance Items
              </h4>
              {decisions.map((d: any, i: number) => (
                <div key={i} className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between">
                  <span className="font-semibold text-[#0F172A]">{d.title || d.decision || JSON.stringify(d)}</span>
                  <span className="px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1E40AF] text-[10px] font-bold uppercase">
                    {d.status || 'OPEN'}
                  </span>
                </div>
              ))}
              {unresolved.map((u: any, i: number) => (
                <div key={`u-${i}`} className="p-2.5 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E]">
                  Unresolved: <strong>{u.name || JSON.stringify(u)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
