import React from 'react';
import {
  LayoutDashboard,
  Layers,
  Award,
  Building,
  FileSpreadsheet,
  FileText,
  Network,
  BookOpen,
  ClipboardList,
  Clock,
  Landmark,
  CreditCard,
  PieChart,
  Users,
  Briefcase,
  Cpu,
  Layers2,
  Calculator,
  Activity,
  ShieldCheck,
  Printer,
  Scale,
  Lock,
  Plug,
  TrendingUp,
  LucideIcon
} from 'lucide-react';

export interface NavItem {
  id: string;
  name: string;
  path: string;
  icon: LucideIcon;
  badge?: string;
}

export interface NavCategory {
  name: string;
  icon?: LucideIcon;
  items: NavItem[];
}

export const NAV_CATEGORIES: NavCategory[] = [
  {
    name: 'Executive & Strategy',
    items: [
      { id: 'overview', name: 'Overview', path: '/dashboard', icon: LayoutDashboard },
      { id: 'business-tech', name: 'Business & Tech Integration', path: '/business-tech', icon: Layers },
      { id: 'cfa-metrics', name: 'CFA Institutional Metrics Hub', path: '/cfa-metrics', icon: Award },
      { id: 'architectures', name: 'Architectures & Strategies', path: '/architectures', icon: Building },
      { id: 'board-report', name: 'Board Report', path: '/board-report', icon: FileSpreadsheet },
    ],
  },
  {
    name: 'Core Accounting & Financials',
    items: [
      { id: 'statements', name: '3-Statement Financials', path: '/statements', icon: FileText },
      { id: 'enterprise-structure', name: 'Enterprise Structure & Verticals', path: '/enterprise-structure', icon: Network },
      { id: 'ledger', name: 'Ledger & Journals', path: '/ledger', icon: BookOpen },
      { id: 'finance-registers', name: 'Finance Registers', path: '/finance-registers', icon: ClipboardList, badge: '27' },
      { id: 'ar-ap-aging', name: 'AR & AP Aging Schedule', path: '/ar-ap-aging', icon: Clock },
    ],
  },
  {
    name: 'Treasury & Capital',
    items: [
      { id: 'banking', name: 'Banking & Cash Hub', path: '/banking', icon: Landmark },
      { id: 'gateway-settlement', name: 'Gateway Settlement', path: '/gateway-settlement', icon: CreditCard },
      { id: 'cap-table', name: 'Cap Table & Waterfall', path: '/cap-table', icon: PieChart },
      { id: 'investors', name: 'Investors & Stakeholders', path: '/investors', icon: Users },
    ],
  },
  {
    name: 'Operations & CFO Tools',
    items: [
      { id: 'cfo-workspace', name: 'CFO Workspace', path: '/cfo-workspace', icon: Briefcase, badge: '8 Models' },
      { id: 'ai-economics', name: 'AI & Compute Economics', path: '/ai-economics', icon: Cpu },
      { id: 'batch-operations', name: 'Batch Operations', path: '/batch-operations', icon: Layers2 },
      { id: 'planning', name: 'Planning Calculators', path: '/planning', icon: Calculator },
      { id: 'financial-health', name: 'Financial Health & Ratios', path: '/financial-health', icon: Activity },
    ],
  },
  {
    name: 'Governance, Risk & Tax',
    items: [
      { id: 'security-guardrails', name: 'Security & Guardrails Hub', path: '/security-guardrails', icon: ShieldCheck },
      { id: 'reports', name: 'Financial Reports & PDF', path: '/reports', icon: Printer },
      { id: 'tax-compliance', name: 'Tax & Compliance Hub', path: '/tax-compliance', icon: Scale },
      { id: 'controls-close', name: 'Controls & Close', path: '/controls-close', icon: Lock },
      { id: 'connectors', name: 'Connectors, APIs & MCP', path: '/connectors', icon: Plug },
      { id: 'scenarios', name: 'Scenario Stress-Testing', path: '/scenarios', icon: TrendingUp },
    ],
  },
];

