import React from 'react';
import { LoginBranding } from '../components/LoginBranding';
import { LoginCard } from '../components/LoginCard';

export const LoginPage: React.FC = () => {
  return (
    <div className="min-h-screen w-full bg-[#030914] text-slate-100 flex flex-col justify-center items-center p-4 lg:p-8">
      {/* Container Card */}
      <div className="w-full max-w-5xl rounded-3xl bg-[#0F172A] border border-slate-800 shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px]">
        {/* Left Section: Institutional Branding & Overview */}
        <div className="lg:col-span-5 flex flex-col">
          <LoginBranding />
        </div>

        {/* Right Section: Interactive Auth Card */}
        <div className="lg:col-span-7 flex flex-col justify-center p-6 lg:p-12 bg-gradient-to-b from-[#091629] to-[#071120]">
          <LoginCard />
        </div>
      </div>

      {/* Global Bottom Security Tag */}
      <div className="mt-6 text-center text-xs text-slate-500 font-mono">
        ASPERION DIGITAL TECHNOLOGIES WORKBENCH Â· ENTERPRISE AUTH v2.4 Â· SECURED BY HARDENED TOKEN ENCLAVE
      </div>
    </div>
  );
};

