import React, { useState, useEffect } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { financeService } from '../../../services/financeService';
import { fmtCur, exportToCsv } from '../../../utils/formatters';
import {
  TrendingUp,
  Sliders,
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCw,
  Layers,
  ArrowRight,
  ShieldAlert,
  Percent
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line
} from 'recharts';

export const ScenarioTestingPage: React.FC = () => {
  const { currentRole, state, refetchState } = useAuth();

  // Macro Stress Assumptions
  const [activeScenario, setActiveScenario] = useState<'base' | 'optimistic' | 'downside' | 'severe'>('base');
  const [openingCash, setOpeningCash] = useState<number>(3245000);
  const [monthlyBaseRev, setMonthlyBaseRev] = useState<number>(450000);
  const [monthlyBaseOpex, setMonthlyBaseOpex] = useState<number>(350000);

  // Shock Sliders
  const [revShockPct, setRevShockPct] = useState<number>(0);
  const [opexHikePct, setOpexHikePct] = useState<number>(0);
  const [churnRatePct, setChurnRatePct] = useState<number>(5);
  const [cloudCostHikePct, setCloudCostHikePct] = useState<number>(0);

  // Saved scenarios
  const [savedScenarios, setSavedScenarios] = useState<any[]>(() => {
    return (state?.records || []).filter((r: any) => r.module === 'financial_scenario');
  });

  const handleSelectPreset = (type: 'base' | 'optimistic' | 'downside' | 'severe') => {
    setActiveScenario(type);
    if (type === 'base') {
      setRevShockPct(0);
      setOpexHikePct(0);
      setChurnRatePct(5);
      setCloudCostHikePct(0);
    } else if (type === 'optimistic') {
      setRevShockPct(35);
      setOpexHikePct(10);
      setChurnRatePct(3);
      setCloudCostHikePct(5);
    } else if (type === 'downside') {
      setRevShockPct(-20);
      setOpexHikePct(15);
      setChurnRatePct(10);
      setCloudCostHikePct(20);
    } else if (type === 'severe') {
      setRevShockPct(-40);
      setOpexHikePct(25);
      setChurnRatePct(18);
      setCloudCostHikePct(35);
    }
  };

  // Run 12-Month Simulation
  const effectiveRev = monthlyBaseRev * (1 + revShockPct / 100);
  const effectiveOpex = monthlyBaseOpex * (1 + opexHikePct / 100);
  const netMonthlyCashflow = effectiveRev - effectiveOpex;

  const simulationRows: any[] = [];
  let cumCash = openingCash;
  let breachMonth: number | null = null;

  for (let m = 1; m <= 12; m++) {
    cumCash += netMonthlyCashflow;
    if (cumCash < 0 && breachMonth === null) breachMonth = m;
    simulationRows.push({
      month: `M${m}`,
      cash: Math.round(cumCash),
      revenue: Math.round(effectiveRev),
      opex: Math.round(effectiveOpex),
      net: Math.round(netMonthlyCashflow)
    });
  }

  const projectedRunway = netMonthlyCashflow < 0 ? (openingCash / Math.abs(netMonthlyCashflow)).toFixed(1) : 'Sustainable (&gt; 24M)';

  const handleSaveScenario = async () => {
    try {
      await financeService.createRecord('financial_scenario', {
        title: `Stress Scenario: ${activeScenario.toUpperCase()} (${new Date().toLocaleTimeString()})`,
        owner: currentRole,
        name: `${activeScenario.toUpperCase()} Stress Shock`,
        type: activeScenario,
        growth_shock_pct: revShockPct,
        opex_shock_pct: opexHikePct,
        churn_rate_pct: churnRatePct,
        runway_months: typeof projectedRunway === 'number' || !isNaN(Number(projectedRunway)) ? Number(projectedRunway) : 24,
        cash_shortfall_inr: cumCash < 0 ? Math.abs(cumCash) : 0,
        created_by: currentRole,
        created_at: new Date().toISOString(),
        notes: `Simulated under revenue shock ${revShockPct}%, OpEx shock +${opexHikePct}%, churn ${churnRatePct}%.`
      });
      alert('Stress-test scenario successfully saved to audit ledger.');
      if (refetchState) refetchState();
    } catch (err: any) {
      alert(`Save failed: ${err.message}`);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-teal-50 text-teal-600 border border-teal-200">
              <TrendingUp className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black tracking-tight text-[var(--dark)]">
              Scenario Stress-Testing &amp; Macroeconomic Shocks
            </h1>
          </div>
          <p className="text-sm text-[var(--text-muted)] mt-1">
            Simulate revenue shocks, student churn escalations, GPU cloud inflation, and capital runway defensive buffers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {['admin', 'approver', 'founder'].includes(currentRole) && (
            <button
              onClick={handleSaveScenario}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-1.5 shadow-xs"
            >
              Save Scenario Snapshot
            </button>
          )}
          <button
            onClick={() => exportToCsv(`stress_test_${activeScenario}.csv`, simulationRows)}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--border)] bg-[var(--card-bg)] text-[var(--dark)] hover:bg-slate-50 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Preset Scenario Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[
          { id: 'base', name: 'Base Case Plan', desc: 'Current operating baseline with 5% normal churn.', color: 'border-teal-500' },
          { id: 'optimistic', name: 'Optimistic Growth (+35%)', desc: 'Rapid market capture with +35% ARR expansion.', color: 'border-blue-500' },
          { id: 'downside', name: 'Downside Stress (-20%)', desc: 'EdTech macro freeze, 10% student churn.', color: 'border-amber-500' },
          { id: 'severe', name: 'Severe Downturn (-40%)', desc: 'Severe recession, +25% OpEx, 18% churn.', color: 'border-rose-500' }
        ].map(sc => (
          <button
            key={sc.id}
            onClick={() => handleSelectPreset(sc.id as any)}
            className={`p-4 rounded-xl border text-left cursor-pointer transition-all ${
              activeScenario === sc.id
                ? `bg-teal-50/70 border-teal-600 shadow-md ring-2 ring-teal-500/20`
                : 'bg-[var(--card-bg)] border-[var(--border)] hover:bg-slate-50'
            }`}
          >
            <span className="text-xs font-bold uppercase text-[var(--dark)] block">{sc.name}</span>
            <span className="text-[11px] text-[var(--text-muted)] mt-1 block">{sc.desc}</span>
          </button>
        ))}
      </div>

      {/* Sliders & Impact */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs space-y-4 text-xs">
          <h3 className="text-sm font-bold text-[var(--dark)] flex items-center gap-2">
            <Sliders className="w-4 h-4 text-teal-600" />
            Stress Levers &amp; Shock Magnitudes
          </h3>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[var(--text-muted)]">Revenue Shock (%):</span>
              <strong className={revShockPct < 0 ? 'text-rose-600' : 'text-emerald-600'}>{revShockPct > 0 ? `+${revShockPct}` : revShockPct}%</strong>
            </div>
            <input type="range" min="-60" max="60" step="5" value={revShockPct} onChange={e => setRevShockPct(Number(e.target.value))} className="w-full accent-teal-600" />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[var(--text-muted)]">OpEx Inflation Hike (%):</span>
              <strong className="text-rose-600">+{opexHikePct}%</strong>
            </div>
            <input type="range" min="0" max="50" step="5" value={opexHikePct} onChange={e => setOpexHikePct(Number(e.target.value))} className="w-full accent-teal-600" />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[var(--text-muted)]">Monthly Student Churn (%):</span>
              <strong className="text-amber-600">{churnRatePct}%</strong>
            </div>
            <input type="range" min="2" max="25" step="1" value={churnRatePct} onChange={e => setChurnRatePct(Number(e.target.value))} className="w-full accent-teal-600" />
          </div>

          <div>
            <div className="flex justify-between mb-1">
              <span className="text-[var(--text-muted)]">GPU Cloud Cost Increase (%):</span>
              <strong className="text-purple-600">+{cloudCostHikePct}%</strong>
            </div>
            <input type="range" min="0" max="60" step="5" value={cloudCostHikePct} onChange={e => setCloudCostHikePct(Number(e.target.value))} className="w-full accent-teal-600" />
          </div>
        </div>

        {/* 12-Month Liquidity Path Chart */}
        <div className="p-5 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xs lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-[var(--dark)]">12-Month Projected Liquidity Trajectory</h3>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              breachMonth ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
            }`}>
              {breachMonth ? `Liquidity Shortfall in Month ${breachMonth}` : 'No Buffer Breach'}
            </span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={simulationRows}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `₹${v/100000}L`} />
                <Tooltip formatter={(v: any) => fmtCur(v)} />
                <Legend />
                <Line type="monotone" dataKey="cash" stroke="#0D9488" strokeWidth={3} name="Cash Balance" />
                <Line type="monotone" dataKey="revenue" stroke="#1D4ED8" strokeWidth={2} name="Monthly Inflows" strokeDasharray="3 3" />
                <Line type="monotone" dataKey="opex" stroke="#DC2626" strokeWidth={2} name="Monthly OpEx" strokeDasharray="3 3" />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center text-xs pt-2 border-t border-[var(--border)]">
            <div>
              <span className="text-[var(--text-muted)] block text-[10px] uppercase font-bold">Effective Monthly Net</span>
              <strong className={`text-base font-black ${netMonthlyCashflow < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                {fmtCur(netMonthlyCashflow)}
              </strong>
            </div>
            <div>
              <span className="text-[var(--text-muted)] block text-[10px] uppercase font-bold">Projected Runway</span>
              <strong className="text-base font-black text-teal-600">{projectedRunway} {typeof projectedRunway === 'number' || !isNaN(Number(projectedRunway)) ? 'Months' : ''}</strong>
            </div>
            <div>
              <span className="text-[var(--text-muted)] block text-[10px] uppercase font-bold">Ending 12M Cash</span>
              <strong className={`text-base font-black ${cumCash < 0 ? 'text-rose-600' : 'text-[var(--dark)]'}`}>
                {fmtCur(cumCash)}
              </strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
