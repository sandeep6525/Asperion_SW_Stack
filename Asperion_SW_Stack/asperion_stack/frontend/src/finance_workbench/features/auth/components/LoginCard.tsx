import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PersonaSelector } from './PersonaSelector';
import { CredentialInput } from './CredentialInput';
import { PasswordInput } from './PasswordInput';
import { DemoLoginButton } from './DemoLoginButton';
import { LoginFooter } from './LoginFooter';
import { LogIn, AlertCircle, CheckCircle2, Shield } from 'lucide-react';

const ROLE_DASHBOARDS: Record<string, string> = {
  admin: '/dashboard',
  approver: '/cfo-workspace',
  analyst: '/ledger',
  viewer: '/statements',
  founder: '/dashboard',
  investor: '/investors',
  board: '/board-report',
  lender: '/banking',
  tax_officer: '/tax-compliance',
  stakeholder: '/cap-table',
};

const DEFAULT_DEMO_PASSWORDS: Record<string, string> = {
  'DEMO-ADMIN': 'Admin@Asperion2026!',
  'DEMO-CFO': 'Cfo@Asperion2026!',
  'DEMO-ANALYST': 'Analyst@Asperion2026!',
  'DEMO-AUDITOR': 'Auditor@Asperion2026!',
  'DEMO-FOUNDER': 'Founder@Asperion2026!',
  'DEMO-INVESTOR': 'Investor@Asperion2026!',
  'DEMO-ANGEL': 'Angel@Asperion2026!',
  'DEMO-BOARD': 'Board@Asperion2026!',
  'DEMO-BANK': 'Bank@Asperion2026!',
  'DEMO-TAX': 'Tax@Asperion2026!',
  'DEMO-ESOP': 'Esop@Asperion2026!',
};

export const LoginCard: React.FC = () => {
  const navigate = useNavigate();
  const { personas, login, demoLogin } = useAuth();

  const [selectedUsername, setSelectedUsername] = useState<string>('local-admin');
  const [userId, setUserId] = useState<string>('DEMO-ADMIN');
  const [password, setPassword] = useState<string>('Admin@Asperion2026!');
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Sync userId and password hint when selected persona changes
  useEffect(() => {
    const persona = personas[selectedUsername];
    if (persona) {
      const demoId = persona.demo_id || 'DEMO-ADMIN';
      setUserId(demoId);
      setPassword(DEFAULT_DEMO_PASSWORDS[demoId] || 'Admin@Asperion2026!');
      setErrorMsg(null);
    }
  }, [selectedUsername, personas]);

  const handleStandardLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const auth = await login({
        username: selectedUsername,
        user_id: userId,
        password,
      }, rememberMe);

      const targetPath = ROLE_DASHBOARDS[auth.role] || '/dashboard';
      navigate(targetPath, { replace: true });
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message || 'Authentication failed. Please verify credentials.';
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const auth = await demoLogin({
        username: selectedUsername,
        user_id: userId,
      });

      const targetPath = ROLE_DASHBOARDS[auth.role] || '/dashboard';
      navigate(targetPath, { replace: true });
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message || 'Demo login failed.';
      setErrorMsg(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentPersona = personas[selectedUsername];

  return (
    <div className="w-full max-w-md mx-auto p-6 lg:p-8 bg-slate-900/90 rounded-2xl border border-slate-800 shadow-2xl backdrop-blur-md">
      {/* Card Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1.5">
          <Shield className="w-4 h-4 text-blue-400" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
            Secure Institutional Access
          </span>
        </div>
        <h2 className="text-xl font-bold text-white tracking-tight">Enterprise Sign In</h2>
        <p className="text-xs text-slate-400 mt-1">
          Select your statutory persona or provide corporate credentials to access the workbench.
        </p>
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div className="mb-5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="leading-snug">{errorMsg}</div>
        </div>
      )}

      {/* Login Form */}
      <form onSubmit={handleStandardLogin} className="space-y-4">
        {/* Role / Persona Selector */}
        <PersonaSelector
          personas={personas}
          selectedUsername={selectedUsername}
          onSelect={setSelectedUsername}
          disabled={isSubmitting}
        />

        {/* User ID Field */}
        <CredentialInput
          userId={userId}
          onChange={setUserId}
          disabled={isSubmitting}
        />

        {/* Password Field */}
        <PasswordInput
          value={password}
          onChange={setPassword}
          disabled={isSubmitting}
        />

        {/* Remember Me & Help */}
        <div className="flex items-center justify-between text-xs pt-1">
          <label className="flex items-center gap-2 text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={e => setRememberMe(e.target.checked)}
              className="rounded bg-slate-800 border-slate-700 text-blue-500 focus:ring-blue-400"
            />
            <span>Remember session</span>
          </label>
          <span className="text-slate-500 text-[11px]">Development / Sandbox Mode</span>
        </div>

        {/* Buttons Stack */}
        <div className="space-y-2.5 pt-2">
          {/* Demo Login (Primary Action for quick review) */}
          <DemoLoginButton
            onClick={handleDemoLogin}
            isLoading={isSubmitting}
            roleTitle={currentPersona?.title}
          />

          {/* Standard Sign In Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs uppercase tracking-wider border border-slate-700 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
          >
            <LogIn className="w-4 h-4 text-slate-400" />
            <span>Sign In with Password</span>
          </button>
        </div>
      </form>

      {/* Footer */}
      <div className="mt-6">
        <LoginFooter />
      </div>
    </div>
  );
};

