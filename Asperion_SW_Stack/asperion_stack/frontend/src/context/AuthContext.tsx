import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';

export interface ModulePermissionConfig {
  level: string;
  actions: string[];
  scope: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  title: string;
  department?: string | null;
  department_id?: number | null;
  department_ids?: number[];
  managed_department_ids?: number[];
  designation?: string | null;
  reporting_manager?: string | null;
  employee_id?: string | null;
  is_active?: boolean;
  team?: string | null;
  data_scope?: string;
  avatar_url?: string | null;
  tenant_scope?: string | null;
  modules: string[];
  module_permissions?: Record<string, ModulePermissionConfig>;
  default_module: string;
  impersonated_by?: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  isSuperAdmin: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  impersonate: (targetEmail: string, reason?: string) => Promise<AuthUser>;
  canAccessModule: (target: string) => boolean;
  hasPermission: (target: string, action?: string) => boolean;
  getModuleScope: (target: string) => string;
  refreshProfile: () => Promise<void>;
}

const TOKEN_STORAGE_KEY = 'asperion_access_token';
const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(getStoredToken()));
  const hasLoadedRef = useRef(false);

  const clearSession = useCallback(() => {
    setStoredToken(null);
    try {
      localStorage.removeItem('asperion_active_persona');
      sessionStorage.removeItem('alert_banner_dismissed');
    } catch {
      // Ignore storage errors
    }
    setToken(null);
    setUser(null);
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.replaceState(null, '', '/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  }, []);

  // Global Axios request & 401 expiry interceptors
  useEffect(() => {
    const reqId = axios.interceptors.request.use((config) => {
      const activeToken = getStoredToken();
      if (activeToken && config.headers) {
        config.headers.Authorization = `Bearer ${activeToken}`;
      }
      return config;
    });

    const resId = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error?.response?.status === 401 && !String(error?.config?.url || '').includes('/auth/login')) {
          clearSession();
        }
        return Promise.reject(error);
      }
    );

    const origFetch = window.fetch.bind(window);
    window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      const activeToken = getStoredToken();
      let nextInit = init;
      if (activeToken && urlStr.includes('/api/v1/') && !urlStr.includes('/auth/login')) {
        const headers = new Headers(init?.headers || (typeof input !== 'string' && !(input instanceof URL) ? input.headers : undefined));
        if (!headers.has('Authorization')) {
          headers.set('Authorization', `Bearer ${activeToken}`);
        }
        nextInit = { ...init, headers };
      }
      const resp = await origFetch(input, nextInit);
      if (resp.status === 401 && urlStr.includes('/api/v1/') && !urlStr.includes('/auth/login')) {
        clearSession();
      }
      return resp;
    };

    return () => {
      axios.interceptors.request.eject(reqId);
      axios.interceptors.response.eject(resId);
      window.fetch = origFetch;
    };
  }, [clearSession]);

  const refreshProfile = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setUser(null);
      setLoading(false);
      hasLoadedRef.current = false;
      return;
    }
    if (!hasLoadedRef.current) {
      setLoading(true);
    }
    try {
      const res = await axios.get<AuthUser>('/api/v1/auth/me', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      setUser(res.data);
      setToken(activeToken);
    } catch {
      clearSession();
    } finally {
      hasLoadedRef.current = true;
      setLoading(false);
    }
  }, [clearSession]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const res = await axios.post('/api/v1/auth/login', { email, password });
    const data = res.data;
    const nextToken: string = data.access_token;
    setStoredToken(nextToken);
    setToken(nextToken);
    const nextUser: AuthUser = {
      id: data.user_id,
      name: data.name,
      email: data.email,
      role: data.role,
      title: data.title,
      department: data.department,
      department_id: data.department_id ?? null,
      department_ids: Array.isArray(data.department_ids) ? data.department_ids : [],
      managed_department_ids: Array.isArray(data.managed_department_ids) ? data.managed_department_ids : [],
      designation: data.designation ?? data.title,
      reporting_manager: data.reporting_manager ?? null,
      employee_id: data.employee_id ?? data.user_id,
      is_active: data.is_active ?? true,
      team: data.team,
      data_scope: data.data_scope,
      avatar_url: data.avatar_url,
      tenant_scope: data.tenant_scope,
      modules: Array.isArray(data.authorized_modules) ? data.authorized_modules : [],
      module_permissions: data.module_permissions || {},
      default_module: data.default_module || 'dashboard',
      impersonated_by: data.impersonated_by || null,
    };
    setUser(nextUser);
    return nextUser;
  }, []);

  const logout = useCallback(async () => {
    const activeToken = getStoredToken();
    if (activeToken) {
      try {
        await axios.post(
          '/api/v1/auth/logout',
          {},
          { headers: { Authorization: `Bearer ${activeToken}` } }
        );
      } catch {
        // Proceed with local session clear even if server unreachable
      }
    }
    clearSession();
  }, [clearSession]);

  const impersonate = useCallback(async (targetEmail: string, reason?: string): Promise<AuthUser> => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      throw new Error('SuperAdmin authentication required.');
    }
    const res = await axios.post(
      '/api/v1/auth/impersonate',
      { target_email: targetEmail, reason },
      { headers: { Authorization: `Bearer ${activeToken}` } }
    );
    const data = res.data;
    const nextToken: string = data.access_token;
    setStoredToken(nextToken);
    setToken(nextToken);
    const nextUser: AuthUser = {
      id: data.user_id,
      name: data.name,
      email: data.email,
      role: data.role,
      title: data.title,
      department: data.department,
      department_id: data.department_id ?? null,
      department_ids: Array.isArray(data.department_ids) ? data.department_ids : [],
      managed_department_ids: Array.isArray(data.managed_department_ids) ? data.managed_department_ids : [],
      designation: data.designation ?? data.title,
      reporting_manager: data.reporting_manager ?? null,
      employee_id: data.employee_id ?? data.user_id,
      is_active: data.is_active ?? true,
      team: data.team,
      data_scope: data.data_scope,
      avatar_url: data.avatar_url,
      tenant_scope: data.tenant_scope,
      modules: Array.isArray(data.authorized_modules) ? data.authorized_modules : [],
      module_permissions: data.module_permissions || {},
      default_module: data.default_module || 'dashboard',
      impersonated_by: data.impersonated_by || null,
    };
    setUser(nextUser);
    return nextUser;
  }, []);

  const canAccessModule = useCallback(
    (target: string): boolean => {
      if (!user) return false;
      const perm = user.module_permissions?.[target];
      if (perm) {
        return perm.level !== 'NO_ACCESS';
      }
      const mods = user.modules || [];
      if (mods.includes('all')) return true;
      return mods.includes(target);
    },
    [user]
  );

  const hasPermission = useCallback(
    (target: string, action = 'view'): boolean => {
      if (!user) return false;
      if (user.role === 'DIRECTOR') return true;
      const perm = user.module_permissions?.[target];
      if (!perm || perm.level === 'NO_ACCESS') return false;
      if (perm.level === 'SUPER_ADMIN') return true;
      return Array.isArray(perm.actions) ? perm.actions.includes(action) : false;
    },
    [user]
  );

  const getModuleScope = useCallback(
    (target: string): string => {
      if (!user) return 'OWN';
      return user.module_permissions?.[target]?.scope || user.data_scope || 'ORGANIZATION';
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      isSuperAdmin: user?.role === 'DIRECTOR',
      login,
      logout,
      impersonate,
      canAccessModule,
      hasPermission,
      getModuleScope,
      refreshProfile,
    }),
    [user, token, loading, login, logout, impersonate, canAccessModule, hasPermission, getModuleScope, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export function useModuleAccess(moduleId: string) {
  const { user, isSuperAdmin, canAccessModule, hasPermission, getModuleScope } = useAuth();
  const perm = user?.module_permissions?.[moduleId];
  return {
    isSuperAdmin,
    level: isSuperAdmin ? 'SUPER_ADMIN' : perm?.level || 'NO_ACCESS',
    scope: isSuperAdmin ? 'GLOBAL' : getModuleScope(moduleId),
    canView: canAccessModule(moduleId) && hasPermission(moduleId, 'view'),
    canCreate: hasPermission(moduleId, 'create'),
    canEdit: hasPermission(moduleId, 'edit'),
    canApprove: hasPermission(moduleId, 'approve'),
    canManage: hasPermission(moduleId, 'manage'),
    canDelete: hasPermission(moduleId, 'delete'),
  };
}
