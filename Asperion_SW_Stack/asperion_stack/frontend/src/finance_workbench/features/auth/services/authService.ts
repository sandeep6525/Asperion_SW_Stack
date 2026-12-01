import axios from 'axios';
import { AuthResponse, LoginCredentials, DemoLoginCredentials, UserPersona } from '../types/auth.types';

const API_BASE = '/api';

export const authService = {
  // Fetch all personas configured on the backend
  async getPersonas(): Promise<Record<string, UserPersona>> {
    const response = await axios.get(`${API_BASE}/users`);
    return response.data;
  },

  // Standard password login
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const response = await axios.post(`${API_BASE}/auth/login`, credentials);
    return response.data;
  },

  // One-click demo login
  async demoLogin(credentials: DemoLoginCredentials): Promise<AuthResponse> {
    const response = await axios.post(`${API_BASE}/auth/demo-login`, credentials);
    return response.data;
  },

  // Save session securely to storage
  saveSession(session: AuthResponse, rememberMe: boolean = false): void {
    const sessionData = {
      ...session,
      authenticatedAt: Date.now(),
    };
    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem('asperion_session', JSON.stringify(sessionData));
    localStorage.setItem('asperion_token', session.token);
  },

  // Retrieve current active session
  getSession(): AuthResponse | null {
    const raw = sessionStorage.getItem('asperion_session') || localStorage.getItem('asperion_session');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthResponse;
    } catch {
      return null;
    }
  },

  // Clear active session
  clearSession(): void {
    sessionStorage.removeItem('asperion_session');
    localStorage.removeItem('asperion_session');
    localStorage.removeItem('asperion_token');
  },
};

