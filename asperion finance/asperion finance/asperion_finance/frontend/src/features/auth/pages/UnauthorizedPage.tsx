import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ShieldAlert, ArrowLeft, LogOut } from 'lucide-react';

export const UnauthorizedPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentRole, logout } = useAuth();

  return (
    <div className="min-h-screen bg-[#050e1d] flex items-center justify-center p-6 text-slate-100">
      <div className="max-w-md w-full bg-[#0a182f] border border-rose-500/30 rounded-3xl p-8 text-center shadow-2xl">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto mb-6">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-white mb-2">Access Restricted</h1>
        <p className="text-xs text-slate-400 mb-6 leading-relaxed">
          Your current persona role (<span className="text-rose-400 font-mono font-bold uppercase">{currentRole || 'Guest'}</span>) does not possess statutory authorization to inspect or execute operations on this financial module.
        </p>
        <div className="flex flex-col gap-3">
          <button
            onClick={() => navigate('/dashboard')}
            className="w-full h-11 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Permitted Dashboard</span>
          </button>
          <button
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="w-full h-11 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 font-semibold text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Switch Role or Log Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};

