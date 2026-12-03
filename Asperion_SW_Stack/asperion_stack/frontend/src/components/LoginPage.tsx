import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err: any) {
      setError(err?.response?.data?.detail || err?.message || 'Authentication failed. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(14,165,233,0.16),_transparent_55%)] pointer-events-none" />

      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden relative z-10">
        <div className="bg-slate-900 px-6 py-5 text-white border-b border-slate-800 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-slate-950 border border-cyan-500/40 p-1.5 flex items-center justify-center shrink-0 shadow-lg">
            <img src="/static/img/logo.png" alt="Asperion Digital Technologies" className="w-full h-full object-contain" />
          </div>
          <div>
            <h1 className="text-base font-extrabold tracking-wide text-white">ASPERION DIGITAL TECHNOLOGIES</h1>
            <p className="text-[11px] text-cyan-300 font-medium">Enterprise OS 2.0 &bull; Role-Based Secure Sign-In</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <i className="fa-solid fa-circle-exclamation shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="login-email" className="block text-xs font-bold text-slate-700 mb-1.5">
              Corporate Email / User ID
            </label>
            <input
              id="login-email"
              type="text"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@asperion.in"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-bold text-slate-700 mb-1.5">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-600"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-sm rounded-xl shadow-md transition flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <i className="fa-solid fa-spinner fa-spin" /> Authenticating...
              </>
            ) : (
              <>
                <i className="fa-solid fa-right-to-bracket" /> Sign In to Asperion OS
              </>
            )}
          </button>

          <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
            <span><i className="fa-solid fa-shield-halved text-emerald-600 mr-1" /> RBAC &amp; Audit Enforced</span>
            <span className="font-mono text-[10px]">CIN: U85500KA2026OPC222069</span>
          </div>
        </form>
      </div>
    </div>
  );
};

export default LoginPage;
