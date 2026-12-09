import React from 'react';
import { useAuth, useModuleAccess } from '../context/AuthContext';

export const PermissionGate: React.FC<{
  module: string;
  action?: string;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}> = ({ module, action = 'view', fallback = null, children }) => {
  const { hasPermission } = useAuth();
  if (!hasPermission(module, action)) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
};

export const ScopeContextBar: React.FC<{
  module: string;
  title?: string;
}> = ({ module, title }) => {
  const { user } = useAuth();
  const access = useModuleAccess(module);
  if (!user) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-2">
        {title && <span className="font-bold text-slate-900">{title}</span>}
        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">
          {user.role}
        </span>
        {user.department && (
          <span className="px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 font-medium">
            {user.department}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span>
          Access: <strong className="text-slate-900">{access.level}</strong>
        </span>
        <span>
          Scope: <strong className="text-indigo-700">{access.scope}</strong>
        </span>
      </div>
    </div>
  );
};
