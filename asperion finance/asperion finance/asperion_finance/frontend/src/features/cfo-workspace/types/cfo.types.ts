export interface CfoModelMeta {
  id: string;
  name: string;
  shortName: string;
  category: 'treasury' | 'strategic' | 'equity' | 'debt';
  description: string;
  basis: string;
}

export const CFO_MODELS_REGISTRY: CfoModelMeta[] = [
  {
    id: 'cfo-three-statement',
    name: 'Integrated Three-Statement Planning',
    shortName: '3-Statement Model',
    category: 'strategic',
    description: 'Dynamic monthly forecasting linking Revenue, P&L, Working Capital, Capex, and Balance Sheet.',
    basis: 'Ind AS dynamic integration. Billings release into collections & deferred revenue.',
  },
  {
    id: 'cfo-treasury',
    name: '13-Week Treasury Direct Cash Flow',
    shortName: '13-Week Cash',
    category: 'treasury',
    description: 'Weekly direct receipts & disbursements tracking with explicit safety buffer analysis.',
    basis: 'Only committed inflows entered. Headroom calculated against statutory minimum buffer.',
  },
  {
    id: 'cfo-workforce',
    name: 'Workforce & Founder Cost Planning',
    shortName: 'Workforce & Payroll',
    category: 'strategic',
    description: 'Headcount schedule with employer loading, hiring start/end horizons, and recruitment cash costs.',
    basis: 'Founder, engineering, and contractor roles. Non-statutory loading factor.',
  },
  {
    id: 'cfo-cohorts',
    name: 'Subscriber Cohorts & LTV Matrix',
    shortName: 'LTV & Cohorts',
    category: 'equity',
    description: 'Cohort decay curves, monthly churn modeling, ARPU contribution, and CAC payback timeline.',
    basis: 'Constant monthly churn decay per acquisition cohort. Direct margin payback.',
  },
  {
    id: 'cfo-fundraise',
    name: 'Fundraising Requirements & Timing',
    shortName: 'Fundraising Runway',
    category: 'equity',
    description: 'Capital buffer forecast, gross vs net funding requirements, and recommended campaign start month.',
    basis: 'Lead time offset against projected cash breaches. Gross funding incorporates raise costs.',
  },
  {
    id: 'cfo-covenants',
    name: 'Debt Capacity & Banking Covenants',
    shortName: 'Debt & Covenants',
    category: 'debt',
    description: 'DSCR coverage, Net Leverage ratios, minimum cash covenants, and contract compliance checks.',
    basis: 'Lender threshold compliance against annualized cash flows and current bank debt.',
  },
  {
    id: 'cfo-allocation',
    name: 'Capital Allocation & Project NPV',
    shortName: 'Capital Allocation',
    category: 'strategic',
    description: 'Knapsack project subset optimization maximizing aggregate NPV under an investment budget constraint.',
    basis: 'Discrete capital rationing under discounted future cashflow streams.',
  },
  {
    id: 'cfo-board',
    name: 'Board Decision Scorecard & MIS',
    shortName: 'Board Scorecard',
    category: 'strategic',
    description: 'Executive KPI target variance tracking, milestone status evaluation, and board packs.',
    basis: 'Directional variance evaluation against board targets.',
  },
];

