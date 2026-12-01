export interface UserProfile {
  role: 'admin' | 'approver' | 'analyst' | 'viewer' | 'founder' | 'investor' | 'board' | 'lender' | 'tax_officer' | 'stakeholder';
  token: string;
  title: string;
  group: string;
  entity: string;
  holdings: string;
  governance: string;
}

export interface AccountDetail {
  code: string;
  name: string;
  kind: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  description: string;
}

export interface JournalLine {
  account: string;
  name: string;
  kind: string;
  debit: number;
  credit: number;
}

export interface Journal {
  id: number;
  reference: string;
  day: string;
  entity: string;
  segment: string;
  memo: string;
  reversal_of: number | null;
  lines: JournalLine[];
}

export interface RegisterRecord {
  id: number;
  module: string;
  payload: Record<string, any>;
  status: 'draft' | 'submitted' | 'approved' | 'rejected' | 'completed';
  version: number;
  creator: string;
  approver: string | null;
}

export interface FinancialStatements {
  trial_balance: Array<{
    account: string;
    name: string;
    kind: string;
    debit: number;
    credit: number;
    balance: number;
  }>;
  pnl: {
    revenue: number;
    expenses: number;
    profit: number;
  };
  balance_sheet: {
    assets: number;
    liabilities: number;
    equity: number;
    current_profit: number;
    difference: number;
  };
  cash_flow: {
    operating?: number;
    investing?: number;
    financing?: number;
    net_change?: number;
    operating_cashflow?: number;
    investing_cashflow?: number;
    financing_cashflow?: number;
    net_cash?: number;
  };
  ratios: {
    current_ratio?: number;
    quick_ratio?: number;
    cash_ratio?: number;
    working_capital?: number;
    debt_to_equity?: number;
    gross_margin_pct?: number;
    net_profit_margin_pct?: number;
    defensive_interval_days?: number;
  };
  basis: string;
}

export interface AppState {
  actor: string;
  role: string;
  user_profile: UserProfile;
  available_users: Record<string, UserProfile>;
  accounts: Record<string, [string, string]>;
  all_accounts: AccountDetail[];
  modules: string[];
  all_modules: Array<{ module: string; label: string; description: string }>;
  records: RegisterRecord[];
  statements: FinancialStatements;
  segments: Record<string, FinancialStatements>;
  all_segments: Array<{ name: string; description: string }>;
  assumptions: {
    context: {
      registered_users?: number;
      development_spend?: number;
      monthly_operating_spend?: number;
      authorized_capital?: number;
      paid_up_capital?: number;
    };
    [key: string]: any;
  };
  cfo_examples: Record<string, any>;
  journals: Journal[];
  closed_periods: string[];
}

