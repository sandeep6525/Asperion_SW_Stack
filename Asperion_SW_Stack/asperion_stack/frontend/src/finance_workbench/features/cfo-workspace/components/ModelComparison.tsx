import React, { useState } from 'react';
import { formatCurrency } from '../../../utils/formatters';
import { CheckCircle2, TrendingDown, TrendingUp, Sliders } from 'lucide-react';

interface ScenarioParams {
  name: string;
  revenueMultiplier: number;
  costMultiplier: number;
}

interface ModelComparisonProps {
  baseResult: any;
  activeModelId: string;
}

export const ModelComparison: React.FC<ModelComparisonProps> = ({
  baseResult,
  activeModelId,
}) => {
  const [activeScenario, setActiveScenario] = useState<'base' | 'downside' | 'upside'>('base');

  if (!baseResult) return null;

  // Extract indicative metric based on model type
  const getMetricData = (factor: number, costFactor: number) => {
    if (activeModelId === 'cfo-treasury') {
      const lowest = (baseResult.lowest_cash || 500000) * factor;
      const buffer = baseResult.first_buffer_breach || 'None';
      return {
        label: 'Lowest Projected Cash',
        value: formatCurrency(lowest),
        breach: buffer,
      };
    }
    if (activeModelId === 'cfo-fundraise') {
      const net = (baseResult.net_capital_required || 300000) * (2 - factor);
      const gross = (baseResult.gross_raise_required || 350000) * (2 - factor);
      return {
        label: 'Gross Funding Required',
        value: formatCurrency(gross),
        breach: formatCurrency(net),
      };
    }
    if (activeModelId === 'cfo-workforce') {
      const total = (baseResult.total || 800000) * costFactor;
      return {
        label: 'Total Workforce Outlay',
        value: formatCurrency(total),
        breach: 'N/A',
      };
    }
    return null;
  };

  const baseMetric = getMetricData(1.0, 1.0);
  const downMetric = getMetricData(0.8, 1.15);
  const upMetric = getMetricData(1.2, 0.9);

  if (!baseMetric || !downMetric || !upMetric) return null;

  return (
    <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-blue-400" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-blue-400">
            Scenario Stress-Test &amp; Variance Comparison
          </h4>
        </div>
        <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-[#E2E8F0]">
          <button
            onClick={() => setActiveScenario('base')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
              activeScenario === 'base' ? 'bg-blue-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            Base Case
          </button>
          <button
            onClick={() => setActiveScenario('downside')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
              activeScenario === 'downside' ? 'bg-rose-500 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            Downside (-20%)
          </button>
          <button
            onClick={() => setActiveScenario('upside')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
              activeScenario === 'upside' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            Upside (+20%)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Base */}
        <div
          className={`p-4 rounded-xl border transition-all ${
            activeScenario === 'base' ? 'bg-blue-500/10 border-blue-500/40' : 'bg-slate-900/60 border-[#E2E8F0]'
          }`}
        >
          <span className="text-[10px] font-bold uppercase text-blue-400">Base Scenario</span>
          <div className="text-base font-black text-slate-950 mt-1">{baseMetric.value}</div>
          <span className="text-[10px] text-slate-400 mt-1 block">Expected run-rate</span>
        </div>

        {/* Downside */}
        <div
          className={`p-4 rounded-xl border transition-all ${
            activeScenario === 'downside' ? 'bg-rose-500/10 border-rose-500/40' : 'bg-slate-900/60 border-[#E2E8F0]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-rose-400">Downside Shock</span>
            <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
          </div>
          <div className="text-base font-black text-rose-300 mt-1">{downMetric.value}</div>
          <span className="text-[10px] text-slate-400 mt-1 block">20% revenue drop / 15% cost rise</span>
        </div>

        {/* Upside */}
        <div
          className={`p-4 rounded-xl border transition-all ${
            activeScenario === 'upside' ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-slate-900/60 border-[#E2E8F0]'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-emerald-400">Optimistic Acceleration</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-base font-black text-emerald-300 mt-1">{upMetric.value}</div>
          <span className="text-[10px] text-slate-400 mt-1 block">20% top-line acceleration</span>
        </div>
      </div>
    </div>
  );
};
