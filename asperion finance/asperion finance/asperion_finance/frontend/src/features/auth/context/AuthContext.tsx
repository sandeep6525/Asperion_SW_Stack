import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { authService } from '../services/authService';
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
  personas: Record<string, UserPersona>;
  state: AppState | null;
  login: (credentials: LoginCredentials, rememberMe?: boolean) => Promise<AuthResponse>;
  demoLogin: (credentials: DemoLoginCredentials) => Promise<AuthResponse>;
  logout: () => void;
  switchUser: (username: string) => Promise<void>;
  refetchState: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<AuthResponse | null>(() => authService.getSession());
  const [token, setTokenState] = useState<string>(() => {
    return session?.token || localStorage.getItem('asperion_token') || '';
  });

  // Query all available personas from public backend API
  const { data: personas = {} } = useQuery({
    queryKey: ['personas'],
    queryFn: authService.getPersonas,
    staleTime: 5 * 60 * 1000,
  });

  // Query app state with current token
  const { data: state = null, isLoading: isStateLoading, error: stateError, refetch } = useQuery({
    queryKey: ['appState', token],
    queryFn: financeService.getState,
    enabled: Boolean(token),
    retry: false,
  });

  // If token is invalid or 403 Forbidden, invalidate session
  useEffect(() => {
    if (stateError && token) {
      console.warn('Authentication token invalid or rejected by backend, clearing session.');
      authService.clearSession();
      setSession(null);
      setTokenState('');
    }
  }, [stateError, token]);

  const login = useCallback(async (credentials: LoginCredentials, rememberMe: boolean = false): Promise<AuthResponse> => {
    const authData = await authService.login(credentials);
    authService.saveSession(authData, rememberMe);
    setSession(authData);
    setTokenState(authData.token);
    queryClient.invalidateQueries({ queryKey: ['appState'] });
    return authData;
  }, [queryClient]);

  const demoLogin = useCallback(async (credentials: DemoLoginCredentials): Promise<AuthResponse> => {
    const authData = await authService.demoLogin(credentials);
    authService.saveSession(authData, false);
    setSession(authData);
    setTokenState(authData.token);
    queryClient.invalidateQueries({ queryKey: ['appState'] });
    return authData;
  }, [queryClient]);

  const logout = useCallback(() => {
    authService.clearSession();
    setSession(null);
    setTokenState('');
    queryClient.clear();
  }, [queryClient]);

  const switchUser = useCallback(async (username: string) => {
    const target = personas[username];
    if (target) {
      await demoLogin({ username, user_id: target.demo_id });
    }
  }, [personas, demoLogin]);

  const currentUser = session?.username || state?.actor || '';
  const currentRole = session?.role || state?.role || '';
  const userProfile = session ? (session as unknown as UserPersona) : (state?.user_profile ? (state.user_profile as unknown as UserPersona) : null);
  const isAuthenticated = Boolean(token && session);

  return (
    <AuthContext.Provider
      value={{
        session,
        token,
        currentUser,
        currentRole,
        userProfile,
        isAuthenticated,
        isLoading: isStateLoading,
        personas,
        state,
        login,
        demoLogin,
        logout,
        switchUser,
        refetchState: () => refetch(),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

