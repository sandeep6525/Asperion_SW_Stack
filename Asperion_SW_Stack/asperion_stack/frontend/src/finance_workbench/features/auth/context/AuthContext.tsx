import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiClient, setFinanceWorkbenchPersona } from '../../../services/apiClient';
import { financeService } from '../../../services/financeService';
import { AuthResponse, UserPersona, LoginCredentials, DemoLoginCredentials } from '../types/auth.types';
import { AppState } from '../../../types/finance';

interface AuthContextType {
  session: AuthResponse | null;
  token: string;
  currentUser: string;
  currentRole: string;
  userProfile: UserPersona | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  personas: Record<string, UserPersona>;
  state: AppState | null;
  login: (credentials: LoginCredentials, rememberMe?: boolean) => Promise<AuthResponse>;
  demoLogin: (credentials: DemoLoginCredentials) => Promise<AuthResponse>;
  logout: () => void;
  switchUser: (username: string) => Promise<void>;
  refetchState: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ persona?: string; children: React.ReactNode }> = ({
  persona = 'director@asperion.in',
  children,
}) => {
  const [actorInfo, setActorInfo] = useState<any>(null);
  const [state, setState] = useState<AppState | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [personas, setPersonas] = useState<Record<string, UserPersona>>({});

  const loadAll = useCallback(async () => {
    setFinanceWorkbenchPersona(persona);
    setIsLoading(true);
    setError(null);
    try {
      const [actorRes, stateRes] = await Promise.allSettled([
        apiClient.get('/actor'),
        financeService.getState(),
      ]);
      if (actorRes.status === 'fulfilled') {
        setActorInfo(actorRes.value.data);
      }
      if (stateRes.status === 'fulfilled') {
        setState(stateRes.value);
        if (stateRes.value?.available_users) {
          setPersonas(stateRes.value.available_users as unknown as Record<string, UserPersona>);
        }
      } else {
        const msg =
          stateRes.reason instanceof Error
            ? stateRes.reason.message
            : 'Unable to load Finance Workbench ledger state.';
        setError(msg);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to hydrate Finance Workbench state');
    } finally {
      setIsLoading(false);
    }
  }, [persona]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const currentRole = actorInfo?.finance_role || state?.role || 'viewer';
  const currentUser = actorInfo?.name || state?.actor || persona;
  const userProfile: UserPersona | null = (state?.user_profile as unknown as UserPersona) || (actorInfo
    ? {
        username: currentUser,
        role: currentRole,
        demo_id: actorInfo.user_id,
        title: actorInfo.title || currentUser,
        group: 'Asperion Enterprise OS',
        entity: 'Asperion Digital Technologies (OPC) Pvt Ltd',
        holdings: '',
        governance: `Mapped from Asperion role ${actorInfo.asperion_role}`,
      }
    : null);

  const session: AuthResponse | null = actorInfo
    ? {
        token: 'server-proxied',
        username: currentUser,
        role: currentRole,
        demo_id: actorInfo.user_id || '',
        title: actorInfo.title || '',
        group: 'Asperion Enterprise OS',
        entity: 'Asperion Digital Technologies (OPC) Pvt Ltd',
        holdings: '',
        governance: '',
      }
    : null;

  const noopAsync = async (): Promise<AuthResponse> => {
    await loadAll();
    return session as AuthResponse;
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        token: 'server-proxied',
        currentUser,
        currentRole,
        userProfile,
        isAuthenticated: Boolean(actorInfo || state),
        isLoading,
        error,
        personas,
        state,
        login: noopAsync,
        demoLogin: noopAsync,
        logout: () => {},
        switchUser: async () => {
          await loadAll();
        },
        refetchState: () => {
          loadAll();
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
