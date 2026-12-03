import axios from 'axios';

let activePersonaEmail = 'director@asperion.in';

export function setFinanceWorkbenchPersona(email: string) {
  if (email) {
    activePersonaEmail = email;
    try {
      localStorage.setItem('asperion_active_persona', email);
    } catch {
      // Ignore storage errors
    }
  }
}

export function getFinanceWorkbenchPersona(): string {
  try {
    return localStorage.getItem('asperion_active_persona') || activePersonaEmail;
  } catch {
    return activePersonaEmail;
  }
}

export const apiClient = axios.create({
  baseURL: '/api/v1/finance-workbench',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach verified Asperion Enterprise OS Bearer token
apiClient.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem('asperion_access_token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Ignore storage errors
  }
  return config;
});

// Intercept responses for consistent error message extraction
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const message =
      error.response?.data?.detail ||
      error.response?.data?.error ||
      error.message ||
      'An error occurred';
    return Promise.reject(new Error(message));
  }
);
