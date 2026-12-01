import React from 'react';
import { useHasPermission } from '../../hooks/usePermissions';
import { PermissionKey } from '../../config/permissions';

interface PermissionGuardProps {
  permission: PermissionKey;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export const PermissionGuard: React.FC<PermissionGuardProps> = ({
  permission,
  children,
  fallback = null,
}) => {
  const hasPermission = useHasPermission(permission);
  if (!hasPermission) return <>{fallback}</>;
  return <>{children}</>;
};

