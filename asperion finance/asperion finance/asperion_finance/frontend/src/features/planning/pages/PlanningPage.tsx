import React, { useState, useEffect } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { financeService } from '../../../services/financeService';
import { fmtCur, exportToCsv } from '../../../utils/formatters';
import {
  Calculator,
  TrendingUp,
  DollarSign,
  Percent,
  RefreshCw,
  BarChart2,
  Download,
  Calendar,
  Layers,
  HelpCircle,
  Clock,
  PieChart as PieIcon,
  CheckCircle2,
  Database,
  Info,
  ShieldCheck,
  Save,
  Trash2,
  Printer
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
  Line,
  AreaChart,
  Area
} from 'recharts';

export const PlanningPage: React.FC = () => {
  const { currentRole, state, refetchState } = useAuth();
  const [activeCalc, setActiveCalc] = useState<
    'dcf_wacc' | 'breakeven' | 'runway' | 'loan_emi' | 'compound' | 'depreciation' | 'tax'
  >('dcf_wacc');

  // Backend Engine Results State
  const [engineResults, setEngineResults] = useState<Record<string, any>>({});
  const [isCalculating, setIsCalculating] = useState(false);
  const [calcNotice, setCalcNotice] = useState<string | null>(null);

  // DCF & WACC State
  const [discountRate, setDiscountRate] = useState<number>(11.5);
  const [terminalGrowth, setTerminalGrowth] = useState<number>(4.5);
  const [cashFlowY1, setCashFlowY1] = useState<number>(2400000);
  const [growthRate, setGrowthRate] = useState<number>(30);
  const [forecastYears, setForecastYears] = useState<number>(5);

  const [rfRate, setRfRate] = useState<number>(7.1);
  const [equityRiskPremium, setEquityRiskPremium] = useState<number>(6.5);
  const [beta, setBeta] = useState<number>(1.15);
  const [costOfDebt, setCostOfDebt] = useState<number>(9.5);
  const [taxRate, setTaxRate] = useState<number>(25.0);
  const [debtRatio, setDebtRatio] = useState<number>(15.0);

  // Break-Even State
  const [fixedCosts, setFixedCosts] = useState<number>(350000);
  const [unitSellingPrice, setUnitSellingPrice] = useState<number>(4999);
  const [unitVariableCost, setUnitVariableCost] = useState<number>(850);

  // Cash Runway State
  const [currentCash, setCurrentCash] = useState<number>(3245000);
  const [monthlyInflows, setMonthlyInflows] = useState<number>(450000);
  const [monthlyOutflows, setMonthlyOutflows] = useState<number>(680000);

  // Loan EMI State
  const [loanPrincipal, setLoanPrincipal] = useState<number>(1000000);
  const [loanRateAnnual, setLoanRateAnnual] = useState<number>(10.5);
  const [loanTenureMonths, setLoanTenureMonths] = useState<number>(36);

  // Compound Interest State
  const [ciPrincipal, setCiPrincipal] = useState<number>(500000);
  const [ciRate, setCiRate] = useState<number>(8.0);
  const [ciYears, setCiYears] = useState<number>(5);

  // Depreciation State
  const [assetCost, setAssetCost] = useState<number>(500000);
  const [salvageVal, setSalvageVal] = useState<number>(50000);
  const [usefulLifeYears, setUsefulLifeYears] = useState<number>(5);
  const [deprMethod, setDeprMethod] = useState<'SLM' | 'WDV'>('SLM');

  // Tax Estimation State
  const [annualRevenue, setAnnualRevenue] = useState<number>(12000000);
  const [allowableExpenses, setAllowableExpenses] = useState<number>(7500000);
  const [taxRegime, setTaxRegime] = useState<string>('115BAA_CONCESSIONAL');

  // Calculation History State
  const [history, setHistory] = useState<any[]>(() => {
    try {
      const stored = localStorage.getItem('asperion_calc_history');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Execute Backend Engine on Demand
  const executeActiveEngine = async () => {
    setIsCalculating(true);
    setCalcNotice(null);
    try {
      let engineKey = '';
      let payload: any = {};

      if (activeCalc === 'dcf_wacc') {
        engineKey = 'dcf';
        const flows = [];
        let cur = cashFlowY1;
        for (let y = 1; y <= forecastYears; y++) {
          if (y > 1) cur = cur * (1 + growthRate / 100);
          flows.push(Math.round(cur));
        }
        payload = {
          annual_fcf: flows,
          discount_rate: discountRate / 100,
          terminal_growth: terminalGrowth / 100,
          debt: (cashFlowY1 * 0.4),
          cash: currentCash
        };
      } else if (activeCalc === 'breakeven') {
        engineKey = 'breakeven';
        payload = {
          fixed_costs: fixedCosts,
          unit_selling_price: unitSellingPrice,
          unit_variable_cost: unitVariableCost
        };
      } else if (activeCalc === 'runway') {
        engineKey = 'runway';
        payload = {
          current_cash: currentCash,
          monthly_inflows: monthlyInflows,
          monthly_outflows: monthlyOutflows
        };
      } else if (activeCalc === 'loan_emi') {
        engineKey = 'loan-emi';
        payload = {
          principal: loanPrincipal,
          annual_rate: loanRateAnnual,
          tenure_months: loanTenureMonths
        };
      } else if (activeCalc === 'compound') {
        engineKey = 'compound-growth';
        payload = {
          principal: ciPrincipal,
          annual_rate: ciRate,
          years: ciYears,
          compounding_frequency: 1
        };
      } else if (activeCalc === 'depreciation') {
        engineKey = 'schedule2-depreciation';
        payload = {
          asset_cost: assetCost,
          salvage_value: salvageVal,
          useful_life_years: usefulLifeYears,
          method: deprMethod
        };
      } else if (activeCalc === 'tax') {
        engineKey = 'tax-estimation';
        payload = {
          annual_revenue: annualRevenue,
          allowable_expenses: allowableExpenses,
          tax_regime: taxRegime
        };
      }

      const res = await financeService.calculateEngine(engineKey, payload);
      setEngineResults(prev => ({ ...prev, [activeCalc]: res }));
      setCalcNotice(`Engine "${engineKey}" recalculated successfully with server.`);

      // Persist in history
      const entry = {
        id: 'calc-' + Date.now(),
        calcType: activeCalc,
        engineKey,
        timestamp: new Date().toISOString(),
        summary: activeCalc === 'dcf_wacc' ? `EV: ${fmtCur(res.enterprise_value)}`
          : activeCalc === 'breakeven' ? `BE: ${res.breakeven_units} units`
          : activeCalc === 'runway' ? `Runway: ${res.runway_months}m`
          : activeCalc === 'loan_emi' ? `EMI: ${fmtCur(res.monthly_emi)}`
          : activeCalc === 'compound' ? `Corpus: ${fmtCur(res.future_value)}`
          : activeCalc === 'depreciation' ? `Annual: ${fmtCur(res.annual_slm_depreciation)}`
          : `Tax: ${fmtCur(res.total_estimated_tax)}`
      };
      const newHist = [entry, ...history.slice(0, 19)];
      setHistory(newHist);
      localStorage.setItem('asperion_calc_history', JSON.stringify(newHist));

      // Attempt DB record persistence
      try {
        await financeService.createRecord('planning_calc', {
          title: `${activeCalc.toUpperCase()} Valuation Computation`,
          owner: currentRole,
          calc_type: activeCalc,
          engine_key: engineKey,
          payload_inputs: payload,
          results: res,
          created_at: new Date().toISOString()
        });
        if (refetchState) refetchState();
      } catch {
        // Safe fallback if planning_calc is not registered
      }
    } catch (err: any) {
      setCalcNotice(`Error: ${err.message}`);
    } finally {
      setIsCalculating(false);
      setTimeout(() => setCalcNotice(null), 4000);
    }
  };

  // Instant local recalculations
  const costOfEquity = rfRate + beta * equityRiskPremium;
  const afterTaxCostOfDebt = costOfDebt * (1 - taxRate / 100);
  const computedWacc = ((100 - debtRatio) / 100) * costOfEquity + (debtRatio / 100) * afterTaxCostOfDebt;

  const dcfFlows: { year: number; fcf: number; pv: number }[] = [];
  let cf = cashFlowY1;
  let pvSum = 0;
  for (let i = 1; i <= forecastYears; i++) {
    if (i > 1) cf = cf * (1 + growthRate / 100);
    const pv = cf / Math.pow(1 + discountRate / 100, i);
    dcfFlows.push({ year: i, fcf: Math.round(cf), pv: Math.round(pv) });
    pvSum += pv;
  }
  const terminalVal = (cf * (1 + terminalGrowth / 100)) / (discountRate / 100 - terminalGrowth / 100);
  const pvTerminal = terminalVal / Math.pow(1 + discountRate / 100, forecastYears);
  const enterpriseVal = pvSum + pvTerminal;

  // Break-even
  const contributionMargin = unitSellingPrice - unitVariableCost;
  const breakevenUnits = contributionMargin > 0 ? Math.ceil(fixedCosts / contributionMargin) : 0;
  const breakevenRevenue = breakevenUnits * unitSellingPrice;

  // Runway
  const netMonthlyBurn = monthlyOutflows - monthlyInflows;
  const runwayMonths = netMonthlyBurn > 0 ? (currentCash / netMonthlyBurn).toFixed(1) : 'Infinite (Profitable)';

  // Loan EMI
  const monthlyR = loanRateAnnual / (12 * 100);
  const emiNumerator = loanPrincipal * monthlyR * Math.pow(1 + monthlyR, loanTenureMonths);
  const emiDenominator = Math.pow(1 + monthlyR, loanTenureMonths) - 1;
  const monthlyEmi = emiDenominator > 0 ? Math.round(emiNumerator / emiDenominator) : 0;
  const totalLoanRepayment = monthlyEmi * loanTenureMonths;
  const totalInterest = totalLoanRepayment - loanPrincipal;

  // Compound Interest
  const compoundFinalAmount = ciPrincipal * Math.pow(1 + ciRate / 100, ciYears);
  const compoundInterestGained = compoundFinalAmount - ciPrincipal;

  // Depreciation
  const annualDepr = usefulLifeYears > 0 ? (assetCost - salvageVal) / usefulLifeYears : 0;

  // Tax Estimation
  const taxableProfit = Math.max(0, annualRevenue - allowableExpenses);
  const estimatedTax = taxableProfit * (taxRate / 100);
  const netProfitAfterTax = taxableProfit - estimatedTax;

  const handleExportCsv = () => {
    let rows: any[] = [];
    if (activeCalc === 'dcf_wacc') rows = dcfFlows;
    else if (activeCalc === 'breakeven') {
      rows = [{ 'Fixed Costs': fixedCosts, 'Selling Price': unitSellingPrice, 'Break-Even Units': breakevenUnits, 'Break-Even Revenue': breakevenRevenue }];
    } else if (activeCalc === 'runway') {
      rows = [{ 'Opening Cash': currentCash, 'Net Monthly Burn': netMonthlyBurn, 'Runway Months': runwayMonths }];
    } else if (activeCalc === 'loan_emi') {
      rows = [{ 'Principal': loanPrincipal, 'Tenure': loanTenureMonths, 'Monthly EMI': monthlyEmi, 'Total Interest': totalInterest }];
    } else if (activeCalc === 'compound') {
      rows = [{ 'Principal': ciPrincipal, 'Rate': ciRate, 'Years': ciYears, 'Final Amount': compoundFinalAmount, 'Interest Gained': compoundInterestGained }];
    } else if (activeCalc === 'depreciation') {
      rows = [{ 'Cost': assetCost, 'Salvage': salvageVal, 'Life': usefulLifeYears, 'Annual Depreciation': annualDepr }];
    } else if (activeCalc === 'tax') {
      rows = [{ 'Revenue': annualRevenue, 'Expenses': allowableExpenses, 'Taxable Profit': taxableProfit, 'Estimated Tax': estimatedTax, 'Net Profit': netProfitAfterTax }];
    }
    exportToCsv(`${activeCalc}_calculation.csv`, rows);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-lg bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
              <Calculator className="w-5 h-5" />
            </span>
            <h1 className="text-2xl font-black tracking-tight text-[#172B4D]">
              Planning Calculators &amp; Valuation Suite
            </h1>
          </div>
          <p className="text-sm text-[#475569] mt-1">
            Dynamic DCF valuation, CAPM WACC, break-even analysis, runway burn, EMI, Schedule II depreciation &amp; corporate tax modeling.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] text-[#172B4D] hover:bg-[#F8FAFC] flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <button
            onClick={executeActiveEngine}
            disabled={isCalculating}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isCalculating ? 'animate-spin' : ''}`} />
            Recalculate Engine
          </button>
          <button
            onClick={handleExportCsv}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-[#CBD5E1] bg-[#FFFFFF] text-[#172B4D] hover:bg-[#F8FAFC] flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {calcNotice && (
        <div className="p-4 rounded-xl bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D] text-xs flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
          <span>{calcNotice}</span>
        </div>
      )}

      {/* Distinction Badge */}
      <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-xs flex items-center gap-2">
        <Info className="w-4 h-4 shrink-0 text-[#2563EB]" />
        <span>
          <strong>Audit Notice:</strong> All figures computed in this suite are forward-looking decision estimates and pro-forma projections. They are clearly segregated from actual posted General Ledger balances and Ind AS statutory accounts.
        </span>
      </div>

      {/* Nav Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2 overflow-x-auto">
        {[
          { id: 'dcf_wacc', name: '1. DCF & WACC' },
          { id: 'breakeven', name: '2. Break-Even' },
          { id: 'runway', name: '3. Cash Runway' },
          { id: 'loan_emi', name: '4. Loan EMI' },
          { id: 'compound', name: '5. Compound Growth' },
          { id: 'depreciation', name: '6. Schedule II Depreciation' },
          { id: 'tax', name: '7. Corporate Tax Estimation' }
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setActiveCalc(t.id as any)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              activeCalc === t.id
                ? 'bg-[#0D9488] text-white font-bold shadow-xs'
                : 'text-[#475569] hover:bg-[#F1F5F9]'
            }`}
          >
            {t.name}
          </button>
        ))}
      </div>

      {/* Tab 1: DCF & WACC */}
      {activeCalc === 'dcf_wacc' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs">
              <span className="text-xs font-bold uppercase text-[#475569]">Enterprise Value</span>
              <div className="text-2xl font-black text-[#0D9488] mt-1">{fmtCur(enterpriseVal)}</div>
              <span className="text-[11px] text-[#64748B] mt-1 block">PV Explicit + Terminal Value</span>
            </div>
            <div className="p-4 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs">
              <span className="text-xs font-bold uppercase text-[#475569]">Calculated WACC</span>
              <div className="text-2xl font-black text-[#2563EB] mt-1">{computedWacc.toFixed(2)}%</div>
              <span className="text-[11px] text-[#64748B] mt-1 block">Cost of Capital Discount Floor</span>
            </div>
            <div className="p-4 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs">
              <span className="text-xs font-bold uppercase text-[#475569]">Cost of Equity (Ke)</span>
              <div className="text-2xl font-black text-[#15803D] mt-1">{costOfEquity.toFixed(2)}%</div>
              <span className="text-[11px] text-[#64748B] mt-1 block">CAPM Risk Adjusted</span>
            </div>
            <div className="p-4 rounded-xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs">
              <span className="text-xs font-bold uppercase text-[#475569]">Terminal Value</span>
              <div className="text-2xl font-black text-[#7C3AED] mt-1">{fmtCur(pvTerminal)}</div>
              <span className="text-[11px] text-[#64748B] mt-1 block">Present Value at Gordon Horizon</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="p-5 rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs space-y-3 text-xs lg:col-span-1">
              <h3 className="text-sm font-bold text-[#172B4D]">Model Parameters</h3>
              <div>
                <label className="text-[#475569] block mb-1">Discount Rate (%): <strong>{discountRate}%</strong></label>
                <input type="range" min="8" max="25" step="0.5" value={discountRate} onChange={e => setDiscountRate(Number(e.target.value))} className="w-full accent-[#0D9488]" />
              </div>
              <div>
                <label className="text-[#475569] block mb-1">Terminal Growth (%): <strong>{terminalGrowth}%</strong></label>
                <input type="range" min="1" max="7" step="0.5" value={terminalGrowth} onChange={e => setTerminalGrowth(Number(e.target.value))} className="w-full accent-[#0D9488]" />
              </div>
              <div>
                <label className="text-[#475569] block mb-1">Year 1 Cash Flow (₹)</label>
                <input type="number" value={cashFlowY1} onChange={e => setCashFlowY1(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
              </div>
              <div>
                <label className="text-[#475569] block mb-1">Annual FCF Growth (%): <strong>{growthRate}%</strong></label>
                <input type="range" min="5" max="80" step="5" value={growthRate} onChange={e => setGrowthRate(Number(e.target.value))} className="w-full accent-[#0D9488]" />
              </div>
              <div className="pt-2 border-t border-[#E2E8F0]">
                <div className="text-[11px] font-semibold text-[#64748B]">WACC Formula:</div>
                <div className="font-mono text-[10px] text-[#0D9488] bg-[#F1F5F9] p-2 rounded mt-1">
                  WACC = (E/V × Ke) + (D/V × Kd × (1 - T))
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs lg:col-span-2">
              <h3 className="text-sm font-bold text-[#172B4D] mb-4">Projected Cash Flows &amp; Discounted PV (₹)</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dcfFlows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="year" tickFormatter={v => `Year ${v}`} tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `₹${v/100000}L`} />
                    <Tooltip formatter={(v: any) => fmtCur(v)} />
                    <Legend />
                    <Bar dataKey="fcf" fill="#2563EB" name="Nominal FCF" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="pv" fill="#0D9488" name="Discounted PV" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Break-Even */}
      {activeCalc === 'breakeven' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="p-5 rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs space-y-4 text-xs">
            <h3 className="text-sm font-bold text-[#172B4D]">Break-Even Parameters</h3>
            <div>
              <label className="text-[#475569] block mb-1">Total Monthly Fixed Costs (₹)</label>
              <input type="number" value={fixedCosts} onChange={e => setFixedCosts(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
            <div>
              <label className="text-[#475569] block mb-1">Selling Price per Unit (₹)</label>
              <input type="number" value={unitSellingPrice} onChange={e => setUnitSellingPrice(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
            <div>
              <label className="text-[#475569] block mb-1">Variable Cost per Unit (₹)</label>
              <input type="number" value={unitVariableCost} onChange={e => setUnitVariableCost(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
              <span className="text-[11px] font-bold text-[#475569] uppercase">Contribution Margin / Unit</span>
              <div className="text-lg font-black text-[#0D9488]">{fmtCur(contributionMargin)}</div>
              <span className="text-[10px] text-[#64748B]">Ratio: {((contributionMargin / unitSellingPrice) * 100).toFixed(1)}%</span>
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs lg:col-span-2 space-y-4">
            <h3 className="text-sm font-bold text-[#172B4D]">Break-Even Metrics</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
                <span className="text-xs font-bold uppercase text-[#475569]">Break-Even Units</span>
                <div className="text-3xl font-black text-[#0D9488] mt-1">{breakevenUnits.toLocaleString()}</div>
                <span className="text-[11px] text-[#64748B] mt-1 block">Course enrollments to cover OpEx</span>
              </div>
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
                <span className="text-xs font-bold uppercase text-[#475569]">Break-Even Revenue</span>
                <div className="text-3xl font-black text-[#2563EB] mt-1">{fmtCur(breakevenRevenue)}</div>
                <span className="text-[11px] text-[#64748B] mt-1 block">Zero-profit baseline sales</span>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-xs text-[#1E40AF]">
              <strong>Break-Even Formula:</strong> Units = Fixed Costs ÷ (Selling Price - Variable Cost).
              At {breakevenUnits} units, Operating Income (EBIT) equals exactly ₹0.00.
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Runway */}
      {activeCalc === 'runway' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="p-5 rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs space-y-4 text-xs">
            <h3 className="text-sm font-bold text-[#172B4D]">Runway Inputs</h3>
            <div>
              <label className="text-[#475569] block mb-1">Liquid Cash Balance (₹)</label>
              <input type="number" value={currentCash} onChange={e => setCurrentCash(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
            <div>
              <label className="text-[#475569] block mb-1">Monthly Cash Receipts (₹)</label>
              <input type="number" value={monthlyInflows} onChange={e => setMonthlyInflows(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
            <div>
              <label className="text-[#475569] block mb-1">Monthly Cash Outflows (₹)</label>
              <input type="number" value={monthlyOutflows} onChange={e => setMonthlyOutflows(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs lg:col-span-2 space-y-4">
            <h3 className="text-sm font-bold text-[#172B4D]">Cash Runway Position</h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
                <span className="text-xs font-bold uppercase text-[#475569]">Net Monthly Burn</span>
                <div className={`text-2xl font-black mt-1 ${netMonthlyBurn > 0 ? 'text-[#DC2626]' : 'text-[#15803D]'}`}>
                  {fmtCur(Math.abs(netMonthlyBurn))}
                </div>
                <span className="text-[11px] text-[#64748B] mt-1 block">
                  {netMonthlyBurn > 0 ? 'Net Cash Outflow' : 'Net Cash Generation'}
                </span>
              </div>
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
                <span className="text-xs font-bold uppercase text-[#475569]">Months Remaining</span>
                <div className="text-2xl font-black text-[#0D9488] mt-1">{runwayMonths}</div>
                <span className="text-[11px] text-[#64748B] mt-1 block">Zero Cash Threshold Date</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Loan EMI */}
      {activeCalc === 'loan_emi' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="p-5 rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs space-y-4 text-xs">
            <h3 className="text-sm font-bold text-[#172B4D]">Loan Parameters</h3>
            <div>
              <label className="text-[#475569] block mb-1">Principal Amount (₹)</label>
              <input type="number" value={loanPrincipal} onChange={e => setLoanPrincipal(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
            <div>
              <label className="text-[#475569] block mb-1">Annual Interest Rate (%): <strong>{loanRateAnnual}%</strong></label>
              <input type="range" min="5" max="20" step="0.25" value={loanRateAnnual} onChange={e => setLoanRateAnnual(Number(e.target.value))} className="w-full accent-[#0D9488]" />
            </div>
            <div>
              <label className="text-[#475569] block mb-1">Tenure (Months): <strong>{loanTenureMonths}</strong></label>
              <input type="range" min="6" max="120" step="6" value={loanTenureMonths} onChange={e => setLoanTenureMonths(Number(e.target.value))} className="w-full accent-[#0D9488]" />
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs lg:col-span-2 space-y-4">
            <h3 className="text-sm font-bold text-[#172B4D]">EMI Repayment Schedule</h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
                <span className="text-xs font-bold uppercase text-[#475569]">Monthly EMI</span>
                <div className="text-2xl font-black text-[#0D9488] mt-1">{fmtCur(monthlyEmi)}</div>
              </div>
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
                <span className="text-xs font-bold uppercase text-[#475569]">Total Interest</span>
                <div className="text-2xl font-black text-[#DC2626] mt-1">{fmtCur(totalInterest)}</div>
              </div>
              <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
                <span className="text-xs font-bold uppercase text-[#475569]">Total Repayment</span>
                <div className="text-2xl font-black text-[#172B4D] mt-1">{fmtCur(totalLoanRepayment)}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Compound Interest */}
      {activeCalc === 'compound' && (
        <div className="p-5 rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-[#172B4D]">Compound Growth Calculator</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="text-[#475569] block mb-1">Principal Investment (₹)</label>
              <input type="number" value={ciPrincipal} onChange={e => setCiPrincipal(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
            <div>
              <label className="text-[#475569] block mb-1">Annual Interest Rate (%)</label>
              <input type="number" step="0.5" value={ciRate} onChange={e => setCiRate(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
            <div>
              <label className="text-[#475569] block mb-1">Compounding Horizon (Years)</label>
              <input type="number" value={ciYears} onChange={e => setCiYears(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1] flex justify-between items-center">
            <div>
              <div className="text-xs font-bold text-[#475569] uppercase">Final Accumulated Corpus</div>
              <div className="text-2xl font-black text-[#15803D] mt-1">{fmtCur(compoundFinalAmount)}</div>
            </div>
            <div className="text-right">
              <div className="text-xs font-bold text-[#475569] uppercase">Interest Return Generated</div>
              <div className="text-xl font-black text-[#0D9488] mt-1">{fmtCur(compoundInterestGained)}</div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 6: Depreciation */}
      {activeCalc === 'depreciation' && (
        <div className="p-5 rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-[#172B4D]">Schedule II Statutory Depreciation (Companies Act 2013)</h3>
            <div className="flex gap-2">
              <button
                onClick={() => setDeprMethod('SLM')}
                className={`px-3 py-1 rounded text-xs font-semibold ${deprMethod === 'SLM' ? 'bg-[#0D9488] text-white' : 'bg-[#F1F5F9] text-[#475569]'}`}
              >
                Straight Line (SLM)
              </button>
              <button
                onClick={() => setDeprMethod('WDV')}
                className={`px-3 py-1 rounded text-xs font-semibold ${deprMethod === 'WDV' ? 'bg-[#0D9488] text-white' : 'bg-[#F1F5F9] text-[#475569]'}`}
              >
                Written Down Value (WDV)
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="text-[#475569] block mb-1">Asset Gross Value (₹)</label>
              <input type="number" value={assetCost} onChange={e => setAssetCost(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
            <div>
              <label className="text-[#475569] block mb-1">Residual / Salvage Value (₹)</label>
              <input type="number" value={salvageVal} onChange={e => setSalvageVal(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
            <div>
              <label className="text-[#475569] block mb-1">Useful Life (Years)</label>
              <input type="number" value={usefulLifeYears} onChange={e => setUsefulLifeYears(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
            <span className="text-xs font-bold uppercase text-[#475569]">Annual Depreciation Charge</span>
            <div className="text-2xl font-black text-[#0D9488] mt-1">{fmtCur(annualDepr)}</div>
            <span className="text-[11px] text-[#64748B] mt-1 block">Account #5500 Depreciation / #1590 Accumulated Depreciation</span>
          </div>
        </div>
      )}

      {/* Tab 7: Tax Estimation */}
      {activeCalc === 'tax' && (
        <div className="p-5 rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-[#172B4D]">Corporate Income Tax Estimator (Income Tax Act 1961)</h3>
            <select
              value={taxRegime}
              onChange={e => setTaxRegime(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold bg-[#F8FAFC] text-[#172B4D]"
            >
              <option value="115BAA_CONCESSIONAL">Section 115BAA Concessional (22% + 10% Surcharge)</option>
              <option value="NORMAL_REGIME">Normal Corporate Rate (25% + Cess)</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="text-[#475569] block mb-1">Annual Recognized Revenue (₹)</label>
              <input type="number" value={annualRevenue} onChange={e => setAnnualRevenue(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
            <div>
              <label className="text-[#475569] block mb-1">Allowable Deductions &amp; Expenses (₹)</label>
              <input type="number" value={allowableExpenses} onChange={e => setAllowableExpenses(Number(e.target.value))} className="w-full p-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#172B4D]" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
              <span className="text-xs font-bold uppercase text-[#475569]">Taxable Profit (EBT)</span>
              <div className="text-2xl font-black text-[#172B4D] mt-1">{fmtCur(taxableProfit)}</div>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
              <span className="text-xs font-bold uppercase text-[#475569]">Estimated Tax Provision</span>
              <div className="text-2xl font-black text-[#DC2626] mt-1">{fmtCur(estimatedTax)}</div>
              <span className="text-[10px] text-[#64748B]">Effective rate: {taxRate}%</span>
            </div>
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#CBD5E1]">
              <span className="text-xs font-bold uppercase text-[#475569]">Net Profit After Tax</span>
              <div className="text-2xl font-black text-[#15803D] mt-1">{fmtCur(netProfitAfterTax)}</div>
            </div>
          </div>
        </div>
      )}

      {/* History Table */}
      {history.length > 0 && (
        <div className="rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] shadow-xs overflow-hidden">
          <div className="p-4 border-b border-[#E2E8F0] flex justify-between items-center">
            <h3 className="text-sm font-bold text-[#172B4D] flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#0D9488]" />
              Calculation History &amp; Audit Trail
            </h3>
            <button
              onClick={() => {
                setHistory([]);
                localStorage.removeItem('asperion_calc_history');
              }}
              className="text-xs text-[#DC2626] hover:underline cursor-pointer"
            >
              Clear History
            </button>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F1F5F9] border-b border-[#CBD5E1] text-[#475569] font-bold">
              <tr>
                <th className="p-3">Calculation Model</th>
                <th className="p-3">Engine Key</th>
                <th className="p-3">Primary Result</th>
                <th className="p-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {history.map(h => (
                <tr key={h.id} className="hover:bg-[#F8FAFC]">
                  <td className="p-3 font-semibold text-[#172B4D] uppercase">{h.calcType}</td>
                  <td className="p-3 font-mono text-[11px] text-[#0D9488]">{h.engineKey}</td>
                  <td className="p-3 font-bold text-[#172B4D]">{h.summary}</td>
                  <td className="p-3 text-[#64748B]">{new Date(h.timestamp).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
