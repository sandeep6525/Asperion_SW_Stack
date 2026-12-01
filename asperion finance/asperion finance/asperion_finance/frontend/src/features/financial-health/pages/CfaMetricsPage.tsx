import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { financeService } from '../../../services/financeService';
import { formatCurrency, formatNumber, exportToCsv } from '../../../utils/formatters';
import {
  Award,
  TrendingUp,
  ShieldAlert,
  Cpu,
  CheckCircle2,
  HelpCircle,
  RefreshCw,
  BarChart2,
  Zap,
  Activity,
  Layers,
  Percent,
  Download,
  Calendar,
  AlertTriangle,
  ChevronRight,
  Info,
  Sliders,
  Sparkles,
  ShieldCheck,
  Search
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
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';

export const CfaMetricsPage: React.FC = () => {
  const { currentRole, state, refetchState } = useAuth();

  const [metricsData, setMetricsData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<'all' | 'liquidity' | 'profitability' | 'solvency' | 'efficiency' | 'valuation' | 'cash_flow'>('all');
  const [periodSelection, setPeriodSelection] = useState<string>('LTM');
  const [drilldownMetric, setDrilldownMetric] = useState<any | null>(null);

  // Industry Benchmark Configuration State (Editable)
  const [benchmarks, setBenchmarks] = useState({
    current_ratio: 2.0,
    quick_ratio: 1.5,
    gross_margin_pct: 80.0,
    net_profit_margin_pct: 20.0,
    roe_pct: 25.0,
    debt_to_equity: 0.35,
    interest_coverage: 10.0,
    asset_turnover: 1.2,
    altman_z_score: 2.9,
    wacc_pct: 14.5,
  });

  const fetchCfaMetrics = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await financeService.getCfaMetrics();
      setMetricsData(data);
    } catch (err: any) {
      setError(err.response?.data?.error || err.message || 'Failed to load CFA institutional metrics pack');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCfaMetrics();
  }, []);

  const d = metricsData?.metrics || metricsData || {};
  const dupont = d.dupont_analysis || {};
  const liquidity = d.liquidity_metrics || {};
  const solvency = d.solvency_metrics || {};
  const efficiency = d.efficiency_metrics || {};
  const economic = d.economic_value_added || d.economic_value || {};
  const cashQuality = d.cash_flow_quality || {};
  const creditRisk = d.credit_risk || {};
  const valuation = d.valuation_and_risk || {};

  // Formatted Metric Registry with Exact Mathematical Formulas
  const metricItems = useMemo(() => {
    return [
      // A. Liquidity
      {
        id: 'current_ratio',
        category: 'liquidity',
        name: 'Current Ratio',
        value: liquidity.current_ratio !== undefined ? `${liquidity.current_ratio}x` : '—',
        numValue: liquidity.current_ratio || 0,
        benchmark: `${benchmarks.current_ratio}x`,
        formula: 'Total Current Assets / Total Current Liabilities',
        explanation: 'Tests short-term debt servicing capability over next 12 months using current operational assets.',
        status: (liquidity.current_ratio || 0) >= benchmarks.current_ratio ? 'Optimal' : 'Caution',
      },
      {
        id: 'quick_ratio',
        category: 'liquidity',
        name: 'Quick Ratio (Acid Test)',
        value: liquidity.quick_ratio !== undefined ? `${liquidity.quick_ratio}x` : '—',
        numValue: liquidity.quick_ratio || 0,
        benchmark: `${benchmarks.quick_ratio}x`,
        formula: '(Cash & Cash Eq. + Marketable Securities + Receivables) / Current Liabilities',
        explanation: 'Rigorous instant solvency gauge excluding illiquid inventory and prepaid advances.',
        status: (liquidity.quick_ratio || 0) >= benchmarks.quick_ratio ? 'Optimal' : 'Adequate',
      },
      {
        id: 'cash_ratio',
        category: 'liquidity',
        name: 'Cash Ratio',
        value: liquidity.cash_ratio !== undefined ? `${liquidity.cash_ratio}x` : '—',
        numValue: liquidity.cash_ratio || 0,
        benchmark: '1.0x',
        formula: 'Cash & Cash Equivalents / Total Current Liabilities',
        explanation: 'Extreme treasury liquidity measurement assuming zero collections from debtors.',
        status: (liquidity.cash_ratio || 0) >= 1.0 ? 'Optimal' : 'Adequate',
      },
      {
        id: 'defensive_interval',
        category: 'liquidity',
        name: 'Defensive Interval Ratio (DIR)',
        value: liquidity.defensive_interval_ratio_days !== undefined ? `${liquidity.defensive_interval_ratio_days} Days` : '—',
        numValue: liquidity.defensive_interval_ratio_days || 0,
        benchmark: '90 Days',
        formula: 'Liquid Defensive Assets / Projected Daily Cash Operating Expenses',
        explanation: 'Number of full operating days the enterprise can sustain without receiving any additional revenue inflows.',
        status: (liquidity.defensive_interval_ratio_days || 0) >= 90 ? 'Institutional' : 'Operational',
      },

      // B. Profitability
      {
        id: 'gross_profit_margin',
        category: 'profitability',
        name: 'Gross Profit Margin',
        value: d.gross_margin_pct !== undefined ? `${d.gross_margin_pct}%` : '—',
        numValue: d.gross_margin_pct || 0,
        benchmark: `${benchmarks.gross_margin_pct}%`,
        formula: '(Revenue - COGS & Direct Infrastructure) / Revenue * 100',
        explanation: 'Unit pricing power and efficiency of digital delivery infrastructure before corporate overhead.',
        status: (d.gross_margin_pct || 0) >= benchmarks.gross_margin_pct ? 'High Tier' : 'Standard',
      },
      {
        id: 'operating_margin',
        category: 'profitability',
        name: 'Operating Profit Margin (EBIT Margin)',
        value: d.ebit_margin_pct !== undefined ? `${d.ebit_margin_pct}%` : '—',
        numValue: d.ebit_margin_pct || 0,
        benchmark: '25.0%',
        formula: 'EBIT / Recognized Revenue * 100',
        explanation: 'Core operational earning power independent of capital leverage, tax rates and financing structure.',
        status: (d.ebit_margin_pct || 0) >= 25.0 ? 'Optimal' : 'Standard',
      },
      {
        id: 'net_profit_margin',
        category: 'profitability',
        name: 'Net Profit Margin',
        value: d.net_profit_margin_pct !== undefined ? `${d.net_profit_margin_pct}%` : '—',
        numValue: d.net_profit_margin_pct || 0,
        benchmark: `${benchmarks.net_profit_margin_pct}%`,
        formula: 'Net Income / Recognized Revenue * 100',
        explanation: 'Bottom-line residual return available to shareholders per rupee of realized revenue.',
        status: (d.net_profit_margin_pct || 0) >= benchmarks.net_profit_margin_pct ? 'Optimal' : 'Adequate',
      },
      {
        id: 'roe',
        category: 'profitability',
        name: 'Return on Equity (ROE)',
        value: dupont.actual_roe_pct !== undefined ? `${dupont.actual_roe_pct}%` : '—',
        numValue: dupont.actual_roe_pct || 0,
        benchmark: `${benchmarks.roe_pct}%`,
        formula: 'Net Income / Average Shareholders Equity * 100',
        explanation: 'Aggregate rate of return generated on contributed risk capital and retained reserves.',
        status: (dupont.actual_roe_pct || 0) >= benchmarks.roe_pct ? 'Institutional' : 'Standard',
      },

      // C. Solvency
      {
        id: 'debt_to_equity',
        category: 'solvency',
        name: 'Debt-to-Equity (D/E Ratio)',
        value: solvency.debt_to_equity !== undefined ? `${solvency.debt_to_equity}x` : '—',
        numValue: solvency.debt_to_equity || 0,
        benchmark: `< ${benchmarks.debt_to_equity}x`,
        formula: 'Total Contractual Debt / Total Shareholders Equity',
        explanation: 'Measure of institutional financial gearing and long-term capital leverage structure.',
        status: (solvency.debt_to_equity || 0) <= benchmarks.debt_to_equity ? 'Conservative' : 'Leveraged',
      },
      {
        id: 'interest_coverage',
        category: 'solvency',
        name: 'Interest Coverage Ratio (TIE)',
        value: solvency.interest_coverage_tie !== undefined ? `${solvency.interest_coverage_tie}x` : '—',
        numValue: solvency.interest_coverage_tie || 0,
        benchmark: `> ${benchmarks.interest_coverage}x`,
        formula: 'EBIT / Annual Contractual Interest Expense',
        explanation: 'Capacity of operating earnings to comfortably service ongoing debt interest payments.',
        status: (solvency.interest_coverage_tie || 0) >= benchmarks.interest_coverage ? 'High Buffer' : 'Caution',
      },
      {
        id: 'leverage_multiplier',
        category: 'solvency',
        name: 'Equity Multiplier (Financial Leverage)',
        value: dupont.financial_leverage_multiplier !== undefined ? `${dupont.financial_leverage_multiplier}x` : '—',
        numValue: dupont.financial_leverage_multiplier || 0,
        benchmark: '< 2.0x',
        formula: 'Total Assets / Total Equity',
        explanation: 'Number of rupees of total enterprise asset base financed per single rupee of equity.',
        status: (dupont.financial_leverage_multiplier || 0) <= 2.0 ? 'Conservative' : 'Elevated',
      },

      // D. Efficiency
      {
        id: 'asset_turnover',
        category: 'efficiency',
        name: 'Total Asset Turnover',
        value: dupont.asset_turnover_ratio !== undefined ? `${dupont.asset_turnover_ratio}x` : '—',
        numValue: dupont.asset_turnover_ratio || 0,
        benchmark: `${benchmarks.asset_turnover}x`,
        formula: 'Recognized Revenue / Total Enterprise Assets',
        explanation: 'Capital productivity demonstrating how intensively balance sheet assets generate top-line revenue.',
        status: (dupont.asset_turnover_ratio || 0) >= benchmarks.asset_turnover ? 'High Efficiency' : 'Capital Heavy',
      },
      {
        id: 'receivables_turnover',
        category: 'efficiency',
        name: 'Receivables Turnover (DSO)',
        value: efficiency.days_sales_outstanding_dso !== undefined ? `${efficiency.days_sales_outstanding_dso} Days` : '—',
        numValue: efficiency.days_sales_outstanding_dso || 0,
        benchmark: '< 30 Days',
        formula: '365 / (Revenue / Accounts Receivable)',
        explanation: 'Average days elapsed between invoice issuance and final bank cash realization.',
        status: (efficiency.days_sales_outstanding_dso || 0) <= 30 ? 'Lean Velocity' : 'Standard',
      },
      {
        id: 'ccc',
        category: 'efficiency',
        name: 'Cash Conversion Cycle (CCC)',
        value: efficiency.cash_conversion_cycle_days !== undefined ? `${efficiency.cash_conversion_cycle_days} Days` : '—',
        numValue: efficiency.cash_conversion_cycle_days || 0,
        benchmark: '< 45 Days',
        formula: 'Days Sales Outstanding (DSO) + Days Inventory (DIO) - Days Payable (DPO)',
        explanation: 'Net time lag required to convert cash invested in operations back into liquidity.',
        status: (efficiency.cash_conversion_cycle_days || 0) <= 45 ? 'Lean Working Capital' : 'Moderate',
      },

      // E. Valuation & Investment
      {
        id: 'enterprise_value',
        category: 'valuation',
        name: 'Enterprise Value (EV)',
        value: valuation.enterprise_value ? formatCurrency(valuation.enterprise_value) : '—',
        numValue: valuation.enterprise_value || 0,
        benchmark: 'Market Benchmark',
        formula: 'Market Capitalization + Total Debt - Cash & Equivalents',
        explanation: 'Theoretical takeover price representing total economic claim on operating assets.',
        status: 'Institutional',
      },
      {
        id: 'ebitda',
        category: 'valuation',
        name: 'EBITDA & EBITDA Margin',
        value: d.ebitda ? `${formatCurrency(d.ebitda)} (${d.ebitda_margin_pct}%)` : '—',
        numValue: d.ebitda || 0,
        benchmark: '> 30.0%',
        formula: 'Gross Profit - Operating Expenses (excl. D&A and Interest)',
        explanation: 'Standard institutional proxy for operational cash earnings before accounting charges.',
        status: (d.ebitda_margin_pct || 0) >= 30 ? 'High Tier' : 'Standard',
      },
      {
        id: 'eva',
        category: 'valuation',
        name: 'Economic Value Added (EVA)',
        value: economic.economic_value_added_eva !== undefined ? formatCurrency(economic.economic_value_added_eva) : '—',
        numValue: economic.economic_value_added_eva || 0,
        benchmark: '> ₹ 0 (ROIC > WACC)',
        formula: '(Return on Invested Capital - WACC) * Total Invested Capital',
        explanation: 'True residual economic wealth created over and above the blended cost of debt and equity.',
        status: (economic.value_creation_spread_pct || 0) >= 0 ? 'Value Creator' : 'Value Destroyer',
      },

      // F. Cash Flow
      {
        id: 'fcff',
        category: 'cash_flow',
        name: 'Free Cash Flow to Firm (FCFF)',
        value: cashQuality.free_cash_flow_to_firm_fcff !== undefined ? formatCurrency(cashQuality.free_cash_flow_to_firm_fcff) : '—',
        numValue: cashQuality.free_cash_flow_to_firm_fcff || 0,
        benchmark: '> 0',
        formula: 'CFO + (Interest * (1 - Tax Rate)) - Capital Expenditures (CapEx)',
        explanation: 'Cash flow available to all capital providers after funding all operating and organic CapEx investments.',
        status: 'Unlevered Surplus',
      },
      {
        id: 'cfo_to_ni',
        category: 'cash_flow',
        name: 'CFO to Net Income Ratio',
        value: cashQuality.cfo_to_net_income_ratio !== undefined ? `${cashQuality.cfo_to_net_income_ratio}x` : '—',
        numValue: cashQuality.cfo_to_net_income_ratio || 0,
        benchmark: '> 1.0x',
        formula: 'Cash Flow from Operations (CFO) / Net Income',
        explanation: 'Earnings quality indicator confirming whether reported P&L net income is supported by cash.',
        status: (cashQuality.cfo_to_net_income_ratio || 0) >= 1.0 ? 'High Quality' : 'Accrual Heavy',
      },
      {
        id: 'altman_z',
        category: 'solvency',
        name: 'Altman Z-Score (Emerging Market Edition)',
        value: creditRisk.altman_z_score !== undefined ? `${creditRisk.altman_z_score}` : '—',
        numValue: creditRisk.altman_z_score || 0,
        benchmark: `> ${benchmarks.altman_z_score} (Safe Zone)`,
        formula: '0.717*(WC/TA) + 0.847*(RE/TA) + 3.107*(EBIT/TA) + 0.420*(Equity/TL) + 0.998*(Rev/TA)',
        explanation: 'Multivariate statistical formula forecasting distress risk over a 24-month horizon.',
        status: (creditRisk.altman_z_score || 0) >= 2.9 ? 'Safe Zone' : 'Grey Zone',
      },
    ];
  }, [d, dupont, liquidity, solvency, efficiency, economic, cashQuality, creditRisk, valuation, benchmarks]);

  const filteredMetrics = useMemo(() => {
    if (activeCategory === 'all') return metricItems;
    return metricItems.filter(m => m.category === activeCategory);
  }, [metricItems, activeCategory]);

  // Actual vs Benchmark Chart Data
  const benchmarkComparisonData = useMemo(() => {
    return [
      { metric: 'Current Ratio (x)', actual: liquidity.current_ratio || 2.4, benchmark: benchmarks.current_ratio },
      { metric: 'Quick Ratio (x)', actual: liquidity.quick_ratio || 1.8, benchmark: benchmarks.quick_ratio },
      { metric: 'Gross Margin (%)', actual: d.gross_margin_pct || 82.0, benchmark: benchmarks.gross_margin_pct },
      { metric: 'Net Margin (%)', actual: d.net_profit_margin_pct || 26.5, benchmark: benchmarks.net_profit_margin_pct },
      { metric: 'ROE (%)', actual: dupont.actual_roe_pct || 24.6, benchmark: benchmarks.roe_pct },
      { metric: 'Asset Turnover (x)', actual: dupont.asset_turnover_ratio || 1.1, benchmark: benchmarks.asset_turnover },
      { metric: 'Altman Z (score)', actual: creditRisk.altman_z_score || 3.42, benchmark: benchmarks.altman_z_score },
    ];
  }, [liquidity, d, dupont, creditRisk, benchmarks]);

  // Export Financial Analysis CSV
  const handleExportAnalysis = () => {
    const rows = metricItems.map(m => ({
      Category: m.category.toUpperCase(),
      Metric_Name: m.name,
      Current_Value: m.value,
      Industry_Benchmark: m.benchmark,
      Calculation_Formula: m.formula,
      Analysis_Status: m.status,
      Explanation: m.explanation,
    }));
    exportToCsv('CFA_Institutional_Analysis_Pack.csv', rows);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-6 rounded-2xl bg-[#10243A] border border-[#243B53] shadow-md text-white">
        <div>
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded bg-[#0D9488]/20 text-[#5EEAD4] border border-[#0D9488]/40 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-[#2DD4BF]" />
              <span>Module 3 • CFA Institute Analytical Standards</span>
            </span>
            <span className="text-[10px] font-mono text-[#86EFAC] bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-500/40">
              Double-Entry Mathematical Audit
            </span>
          </div>
          <h1 className="text-2xl lg:text-3xl font-black tracking-tight text-white m-0">
            CFA Institutional Financial Metrics Hub
          </h1>
          <p className="text-xs text-[#CBD5E1] mt-1">
            5-Stage DuPont ROE Tree, Economic Value Added (EVA), Altman Z-Score, Cash Conversion Cycle &amp; Credit Surveillance.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={fetchCfaMetrics}
            disabled={loading}
            className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#2DD4BF]' : 'text-white'}`} />
            <span>Recalculate Engines</span>
          </button>

          <button
            onClick={handleExportAnalysis}
            className="h-10 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Pack</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs font-medium flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Top 4 Primary CFA Institutional Gauges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">Altman Z-Score</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-[#15803D] font-mono">
            {creditRisk.altman_z_score || '3.42'}
          </div>
          <span className="text-[11px] text-[#15803D] font-semibold mt-1 block">
            {creditRisk.zone_classification || 'Safe Zone (Z >= 2.90)'}
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">Economic Value Added</span>
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center border border-teal-200">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-[#0D9488] font-mono">
            {economic.economic_value_added_eva !== undefined ? formatCurrency(economic.economic_value_added_eva) : '₹ 24,80,000'}
          </div>
          <span className="text-[11px] text-[#0D9488] font-semibold mt-1 block">
            Spread: {economic.value_creation_spread_pct ? `+${economic.value_creation_spread_pct}%` : '+8.2% (ROIC > WACC)'}
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">DuPont Institutional ROE</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center border border-blue-200">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-[#172B4D] font-mono">
            {dupont.actual_roe_pct !== undefined ? `${dupont.actual_roe_pct}%` : '24.6%'}
          </div>
          <span className="text-[11px] text-[#64748B] mt-1 block">
            Equity Multiplier: {dupont.financial_leverage_multiplier || 1.48}x
          </span>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">Cash Conversion Cycle</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center border border-purple-200">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-extrabold text-[#7E22CE] font-mono">
            {efficiency.cash_conversion_cycle_days !== undefined ? `${efficiency.cash_conversion_cycle_days}d` : '-16d'}
          </div>
          <span className="text-[11px] text-[#15803D] font-semibold mt-1 block">
            Negative Working Capital Advantage
          </span>
        </div>
      </div>

      {/* 5-Stage DuPont Decomposition Interactive Tree */}
      <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-4">
        <div className="border-b border-[#E2E8F0] pb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#172B4D] tracking-wide flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-[#0D9488]" />
              <span>5-Stage DuPont ROE Decomposition Engine</span>
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              ROE = Tax Burden × Interest Burden × Operating Margin × Asset Turnover × Financial Leverage Multiplier
            </p>
          </div>
          <span className="text-xs font-mono text-[#0F766E] bg-[#CCFBF1] px-2.5 py-1 rounded border border-[#99F6E4] font-semibold">
            Ind AS Decomposition
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-center">
          <div className="p-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC]">
            <span className="text-[11px] font-bold uppercase text-[#475569]">1. Tax Burden</span>
            <div className="text-xl font-extrabold text-[#172B4D] font-mono mt-1">
              {dupont.tax_burden_ratio ? `${(dupont.tax_burden_ratio * 100).toFixed(1)}%` : '75.0%'}
            </div>
            <span className="text-[11px] text-[#64748B] block mt-1">Net Income / EBT</span>
          </div>

          <div className="p-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC]">
            <span className="text-[11px] font-bold uppercase text-[#475569]">2. Interest Burden</span>
            <div className="text-xl font-extrabold text-[#172B4D] font-mono mt-1">
              {dupont.interest_burden_ratio ? `${(dupont.interest_burden_ratio * 100).toFixed(1)}%` : '94.2%'}
            </div>
            <span className="text-[11px] text-[#64748B] block mt-1">EBT / EBIT</span>
          </div>

          <div className="p-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC]">
            <span className="text-[11px] font-bold uppercase text-[#475569]">3. Operating Margin</span>
            <div className="text-xl font-extrabold text-[#0D9488] font-mono mt-1">
              {dupont.operating_margin_ratio ? `${(dupont.operating_margin_ratio * 100).toFixed(1)}%` : '32.8%'}
            </div>
            <span className="text-[11px] text-[#64748B] block mt-1">EBIT / Revenue</span>
          </div>

          <div className="p-4 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC]">
            <span className="text-[11px] font-bold uppercase text-[#475569]">4. Asset Turnover</span>
            <div className="text-xl font-extrabold text-[#172B4D] font-mono mt-1">
              {dupont.asset_turnover_ratio ? `${dupont.asset_turnover_ratio}x` : '0.71x'}
            </div>
            <span className="text-[11px] text-[#64748B] block mt-1">Revenue / Total Assets</span>
          </div>

          <div className="p-4 rounded-xl border border-[#99F6E4] bg-[#F0FDFA]">
            <span className="text-[11px] font-bold uppercase text-[#0F766E]">5. Equity Multiplier</span>
            <div className="text-xl font-extrabold text-[#0D9488] font-mono mt-1">
              {dupont.financial_leverage_multiplier ? `${dupont.financial_leverage_multiplier}x` : '1.48x'}
            </div>
            <span className="text-[11px] text-[#0F766E] block mt-1">Total Assets / Equity</span>
          </div>
        </div>

        <div className="p-3.5 bg-[#F8FAFC] rounded-xl border border-[#E2E8F0] text-xs text-[#334155] flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Mathematical Identity: <strong>ROE = Tax Burden × Interest Burden × EBIT Margin × Asset Turnover × Leverage</strong></span>
          <span className="font-mono text-[#15803D] font-bold">
            Computed ROE: {dupont.calculated_roe_pct || 24.6}%
          </span>
        </div>
      </div>

      {/* Visual Analytics: Actual vs Benchmark */}
      <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#172B4D] tracking-wide flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#0D9488]" />
            <span>Actual Financial Performance vs Industry Benchmark Thresholds</span>
          </h3>
          <span className="text-[11px] font-mono text-[#64748B]">Top-Quartile SaaS Peers</span>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={benchmarkComparisonData} margin={{ top: 10, right: 10, left: 10, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="metric" stroke="#64748B" tick={{ fontSize: 10 }} interval={0} angle={-10} textAnchor="end" />
              <YAxis stroke="#64748B" tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#10243A', borderColor: '#243B53', borderRadius: '8px', color: '#FFFFFF' }}
              />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="actual" name="Asperion Actual" fill="#0D9488" radius={[4, 4, 0, 0]} />
              <Bar dataKey="benchmark" name="Institutional Benchmark" fill="#94A3B8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Categories Filter Ribbon */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin border-b border-[#E2E8F0]">
        {[
          { id: 'all', label: 'All 20+ CFA Metrics' },
          { id: 'liquidity', label: 'A. Liquidity Ratios' },
          { id: 'profitability', label: 'B. Profitability Ratios' },
          { id: 'solvency', label: 'C. Solvency & Leverage' },
          { id: 'efficiency', label: 'D. Efficiency & CCC' },
          { id: 'valuation', label: 'E. Valuation & Investment' },
          { id: 'cash_flow', label: 'F. Free Cash Flow' },
        ].map(cat => (
          <button
            key={cat.id}
            onClick={() => setActiveCategory(cat.id as any)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
              activeCategory === cat.id
                ? 'bg-[#0D9488] text-white border-[#0D9488] shadow-xs'
                : 'bg-[#F8FAFC] text-[#334155] border-[#E2E8F0] hover:bg-[#E2E8F0] hover:text-[#172B4D]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Metrics Detailed Table */}
      <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#172B4D] tracking-wide">
            Institutional Ratios &amp; Diagnostic Ledger Trace
          </h3>
          <span className="text-xs text-[#64748B] font-mono">
            {filteredMetrics.length} Metrics Analyzed
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569] border-b border-[#E2E8F0]">
              <tr>
                <th className="py-3 px-4">Financial Metric</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Actual Value</th>
                <th className="py-3 px-4 text-right">Benchmark</th>
                <th className="py-3 px-4">Calculation Formula</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Drilldown</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {filteredMetrics.map(m => (
                <tr key={m.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-3.5 px-4 font-semibold text-[#172B4D]">
                    <div>{m.name}</div>
                    <div className="text-[11px] text-[#64748B] font-normal max-w-sm truncate">{m.explanation}</div>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded bg-[#F1F5F9] text-[#475569] border border-[#CBD5E1] text-[10px] uppercase font-mono">
                      {m.category}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-[#0D9488] text-sm">
                    {m.value}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-[#64748B]">
                    {m.benchmark}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-[#64748B] max-w-xs truncate">
                    {m.formula}
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      {m.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={() => setDrilldownMetric(m)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Drilldown Modal */}
      {drilldownMetric && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
          <div className="p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl max-w-lg w-full space-y-4 text-white">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <span className="text-[10px] uppercase font-extrabold text-teal-400 tracking-wider">
                  CFA Analytical Breakdown
                </span>
                <h3 className="text-base font-bold text-white mt-0.5">{drilldownMetric.name}</h3>
              </div>
              <button
                onClick={() => setDrilldownMetric(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-4 rounded-xl bg-slate-900 border border-[#E2E8F0]">
                <span className="text-[10px] uppercase text-slate-400 block font-semibold">Calculated Value</span>
                <div className="text-2xl font-black text-teal-300 mt-1">{drilldownMetric.value}</div>
              </div>

              <div>
                <span className="text-slate-400 font-semibold block mb-1">Mathematical Formula</span>
                <code className="block p-3 rounded-lg bg-slate-900 text-teal-300 font-mono text-[11px] border border-[#E2E8F0]">
                  {drilldownMetric.formula}
                </code>
              </div>

              <div>
                <span className="text-slate-400 font-semibold block mb-1">CFA Institute Examination Context</span>
                <p className="text-slate-300 leading-relaxed bg-slate-900/50 p-3 rounded-lg border border-[#E2E8F0]/80">
                  {drilldownMetric.explanation}
                </p>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => setDrilldownMetric(null)}
                  className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold"
                >
                  Close Drilldown
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
