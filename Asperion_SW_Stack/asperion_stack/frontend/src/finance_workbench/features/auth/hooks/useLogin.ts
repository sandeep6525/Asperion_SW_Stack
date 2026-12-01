import { useAuth } from '../context/AuthContext';

export const useLogin = () => {
  const { login, demoLogin, isLoading } = useAuth();
  return {
    login,
    demoLogin,
    isLoading,
  };
};

