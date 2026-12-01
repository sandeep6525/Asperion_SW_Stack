export const PERMISSIONS = {
  // Navigation & Views
  DASHBOARD_VIEW: 'dashboard.view',
  BANKING_VIEW: 'banking.view',
  STATEMENTS_VIEW: 'statements.view',
  LEDGER_VIEW: 'ledger.view',
  REGISTERS_VIEW: 'registers.view',
  CFO_WORKSPACE_VIEW: 'cfo_workspace.view',
  INVESTORS_VIEW: 'investors.view',
  CAP_TABLE_VIEW: 'cap_table.view',
  BOARD_REPORT_VIEW: 'board_report.view',
  TAX_COMPLIANCE_VIEW: 'tax_compliance.view',
  CONTROLS_CLOSE_VIEW: 'controls_close.view',
  AI_ECONOMICS_VIEW: 'ai_economics.view',
  BATCH_OPERATIONS_VIEW: 'batch_operations.view',
  PLANNING_VIEW: 'planning.view',
  FINANCIAL_HEALTH_VIEW: 'financial_health.view',
  SECURITY_GUARDRAILS_VIEW: 'security_guardrails.view',
  REPORTS_VIEW: 'reports.view',
  CONNECTORS_VIEW: 'connectors.view',
  SCENARIOS_VIEW: 'scenarios.view',

  // Banking Operations
  BANKING_CREATE: 'banking.create',
  BANKING_EDIT: 'banking.edit',
  BANKING_TRANSFER: 'banking.transfer',

  // General Ledger & Journals
  JOURNAL_VIEW: 'journal.view',
  JOURNAL_CREATE: 'journal.create',
  JOURNAL_POST: 'journal.post',
  JOURNAL_BATCH_POST: 'journal.batch_post',

  // Enterprise Registers & Workflows
  REGISTER_VIEW: 'register.view',
  REGISTER_CREATE: 'register.create',
  REGISTER_EDIT: 'register.edit',
  REGISTER_DELETE: 'register.delete',
  REGISTER_SUBMIT: 'register.submit',
  REGISTER_APPROVE: 'register.approve',

  // Reporting & Exporting
  REPORT_VIEW: 'report.view',
  REPORT_EXPORT: 'report.export',

  // Audit Trails
  AUDIT_VIEW: 'audit.view',
  AUDIT_VERIFY: 'audit.verify',

  // System & Financial Administration
  SETTINGS_MANAGE: 'settings.manage',
  ACCOUNTS_MANAGE: 'accounts.manage',
  SEGMENTS_MANAGE: 'segments.manage',
  USERS_MANAGE: 'users.manage',
  PERIOD_CLOSE: 'period.close',
  DEMO_SEED: 'demo.seed',
  ASSUMPTIONS_MANAGE: 'assumptions.manage',
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

