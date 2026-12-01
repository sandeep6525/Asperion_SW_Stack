export type DateFilterRange =
  | 'all'
  | 'today'
  | 'this_week'
  | 'this_month'
  | 'this_quarter'
  | 'this_fy'
  | 'prev_fy'
  | 'custom';

export interface DashboardFilterState {
  range: DateFilterRange;
  startDate?: string;
  endDate?: string;
  segment?: string;
}

export interface MetricDetailModalData {
  title: string;
  value: string;
  subtitle: string;
  calculationBasis: string;
  underlyingAccounts: string[];
  recordsCount: number;
}

