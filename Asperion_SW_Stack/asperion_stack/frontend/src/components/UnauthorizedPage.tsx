import React from 'react';

interface UnauthorizedPageProps {
  requestedModule: string;
  userRole: string;
  defaultModule: string;
  onReturnToDashboard: (target: string) => void;
}

export const UnauthorizedPage: React.FC<UnauthorizedPageProps> = ({
  requestedModule,
  userRole,
  defaultModule,
  onReturnToDashboard,
}) => {
  return (
    <div className="bg-white border border-rose-200 rounded-2xl shadow-sm p-8 max-w-xl mx-auto mt-10 text-center space-y-4">
      <div className="w-14 h-14 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto text-2xl">
        <i className="fa-solid fa-ban" />
      </div>
      <div>
        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-100 text-rose-800">
          HTTP 403 &bull; Access Restricted
        </span>
        <h2 className="text-xl font-extrabold text-slate-900 mt-2">Unauthorized Module Access</h2>
        <p className="text-xs text-slate-600 mt-1">
          Your assigned role (<strong className="font-mono text-slate-800">{userRole}</strong>) does not have permission to access{' '}
          <strong className="font-mono text-rose-700">/{requestedModule}</strong>.
        </p>
      </div>
      <div className="pt-2">
        <button
          type="button"
          onClick={() => onReturnToDashboard(defaultModule)}
          className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow transition"
        >
          <i className="fa-solid fa-arrow-left mr-1.5" /> Return to Permitted Workspace
        </button>
      </div>
    </div>
  );
};

export default UnauthorizedPage;
