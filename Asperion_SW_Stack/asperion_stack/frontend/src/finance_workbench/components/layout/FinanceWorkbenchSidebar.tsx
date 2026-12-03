import React from 'react';
import { NAV_CATEGORIES } from '../../config/navigation';

interface FinanceWorkbenchSidebarProps {
  activeSubPath: string;
  onSelectPath: (itemPath: string) => void;
}

export const FinanceWorkbenchSidebar: React.FC<FinanceWorkbenchSidebarProps> = ({
  activeSubPath,
  onSelectPath,
}) => {
  return (
    <aside className="w-full xl:w-72 shrink-0 bg-slate-900 text-slate-300 rounded-2xl border border-slate-800 shadow-lg p-3 space-y-4 xl:h-full xl:overflow-y-auto">
      {NAV_CATEGORIES.map((category) => (
        <div key={category.name} className="space-y-1">
          <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {category.name}
          </div>
          {category.items.map((item) => {
            const Icon = item.icon;
            const cleanPath = item.path.replace(/^\/+/, '');
            const isActive = activeSubPath === cleanPath;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPath(item.path)}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left text-xs font-medium transition ${
                  isActive
                    ? 'bg-blue-800 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.name}</span>
                </span>
                {item.badge && (
                  <span
                    className={`ml-2 px-1.5 py-0.5 rounded-full text-[9px] font-bold font-mono border shrink-0 ${
                      isActive
                        ? 'bg-blue-500/30 text-blue-100 border-blue-400/40'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </aside>
  );
};
