import { useAuth } from '../context/AuthContext';

export const useSession = () => {
  const { session, isAuthenticated, currentRole, currentUser, logout } = useAuth();
  return {
    session,
    isAuthenticated,
    role: currentRole,
    user: currentUser,
    logout,
  };
};

