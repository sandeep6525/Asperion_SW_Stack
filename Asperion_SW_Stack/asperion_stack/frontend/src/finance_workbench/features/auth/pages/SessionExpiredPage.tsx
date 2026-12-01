import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Clock, LogIn } from 'lucide-react';

export const SessionExpiredPage: React.FC = () => {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const handleReLogin = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#0F172A] flex items-center justify-center p-6 text-slate-100">
      <div className="max-w-md w-full bg-[#0a182f] border border-amber-500/30 rounded-3xl p-8 text-center shadow-2xl">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto mb-6">
          <Clock className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-white mb-2">Session Expired</h1>
        <p className="text-xs text-slate-400 mb-6 leading-relaxed">
          For corporate security and compliance under Ind AS statutory standards, your session token has expired or been revoked. Please re-authenticate.
        </p>
        <button
          onClick={handleReLogin}
          className="w-full h-11 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 cursor-pointer hover:opacity-95"
        >
          <LogIn className="w-4 h-4 text-slate-950" />
          <span>Authenticate Again</span>
        </button>
      </div>
    </div>
  );
};

