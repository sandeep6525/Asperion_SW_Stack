import { useAuth } from '../features/auth/context/AuthContext';
import { ROLE_PERMISSIONS, RoleName } from '../config/rolePermissions';
import { PermissionKey } from '../config/permissions';

export const useRole = (): RoleName => {
  const { currentRole } = useAuth();
  return (currentRole as RoleName) || 'viewer';
};

export const usePermissions = (): PermissionKey[] => {
  const role = useRole();
  return ROLE_PERMISSIONS[role] || [];
};

export const useHasPermission = (permission: PermissionKey): boolean => {
  const permissions = usePermissions();
  return permissions.includes(permission);
};

export const useCanAccessModule = (modulePath: string): boolean => {
  const role = useRole();
  const permissions = usePermissions();

  const pathToPermission: Record<string, PermissionKey> = {
    '/dashboard': 'dashboard.view',
    '/banking': 'banking.view',
    '/banking-cash': 'banking.view',
    '/statements': 'statements.view',
    '/ledger': 'ledger.view',
    '/finance-registers': 'registers.view',
    '/cfo-workspace': 'cfo_workspace.view',
    '/investors': 'investors.view',
    '/investors-stakeholders': 'investors.view',
    '/cap-table': 'cap_table.view',
    '/cap-table-waterfall': 'cap_table.view',
    '/board-report': 'board_report.view',
    '/tax-compliance': 'tax_compliance.view',
    '/controls-close': 'controls_close.view',
    '/ai-economics': 'ai_economics.view',
    '/batch-operations': 'batch_operations.view',
    '/planning': 'planning.view',
    '/financial-health': 'financial_health.view',
    '/security-guardrails': 'security_guardrails.view',
    '/reports': 'reports.view',
    '/connectors': 'connectors.view',
    '/scenarios': 'scenarios.view',
  };

  const required = pathToPermission[modulePath];
  if (!required) return true;
  return permissions.includes(required);
};

