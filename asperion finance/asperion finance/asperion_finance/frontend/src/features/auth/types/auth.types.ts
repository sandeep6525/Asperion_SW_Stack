export interface UserPersona {
  username: string;
  role: string;
  demo_id: string;
  title: string;
  group: string;
  entity: string;
  holdings: string;
  governance: string;
}

export interface AuthSession {
  token: string;
  username: string;
  role: string;
  demo_id: string;
  title: string;
  group: string;
  entity: string;
  holdings: string;
  governance: string;
  authenticatedAt: number;
}

export interface LoginCredentials {
  username?: string;
  user_id: string;
  password?: string;
}

export interface DemoLoginCredentials {
  username?: string;
  user_id: string;
}

export interface AuthResponse {
  token: string;
  username: string;
  role: string;
  demo_id: string;
  title: string;
  group: string;
  entity: string;
  holdings: string;
  governance: string;
}

