import React from 'react';
import { NavLink } from 'react-router-dom';
import { NAV_CATEGORIES } from '../../config/navigation';
import { useUI } from '../../store/UIContext';
import { useAuth } from '../../features/auth/context/AuthContext';
import { useCanAccessModule } from '../../hooks/usePermissions';
import { X, Layers, LogOut } from 'lucide-react';

export const Sidebar: React.FC = () => {
  const {
    isSidebarMobileOpen,
    setSidebarMobileOpen,
  } = useUI();
  const { currentRole, currentUser, userProfile, logout } = useAuth();
  const canAccessModule = useCanAccessModule;

  // Static enterprise fixed sidebar (280px)
  const isExpanded = true;

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isSidebarMobileOpen && (
        <div
          onClick={() => setSidebarMobileOpen(false)}
          className="fixed inset-0 bg-[#0B1728]/70 backdrop-blur-xs z-999 lg:hidden"
        />
      )}

      {/* Main Sidebar Container - Static 280px Fixed Width */}
      <aside
        className={`app-sidebar text-[#94A3B8] select-none ${isSidebarMobileOpen
          ? 'translate-x-0 !w-[280px] shadow-2xl'
          : '-translate-x-full lg:translate-x-0'
          }`}
      >
        {/* Brand Header - Static at top of sidebar */}
        <div className="h-[68px] min-h-[68px] flex items-center justify-between px-4 border-b border-[#243B53] bg-[#0B1728] shrink-0">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 min-w-10 rounded-xl bg-[#0D9488] flex items-center justify-center text-white shadow-md shadow-[#0D9488]/20 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="flex flex-col whitespace-nowrap overflow-hidden">
              <span className="text-sm font-black tracking-wider text-[#2DD4BF]">ASPERION</span>
              <span className="text-[11px] font-medium text-slate-400">Finance Workbench</span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setSidebarMobileOpen(false)}
              className="lg:hidden w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Dynamic Navigation Categories - Independently Scrollable */}
        <nav className="sidebar-navigation p-2.5 space-y-4 scrollbar-thin">
          {NAV_CATEGORIES.map(category => {
            const allowedItems = category.items.filter(item => canAccessModule(item.path));
            if (!allowedItems.length) return null;

            return (
              <div key={category.name} className="space-y-1">
                <div className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B] whitespace-nowrap">
                  {category.name}
                </div>
                {allowedItems.map(item => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.id}
                      to={item.path}
                      onClick={() => setSidebarMobileOpen(false)}
                      className={({ isActive }) =>
                        `group relative flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-150 ${isActive
                          ? 'bg-[#1E3A5F]/80 text-[#CCFBF1] font-semibold border-l-[3px] border-l-[#0D9488] shadow-xs'
                          : 'text-slate-300 hover:bg-[#1E3A5F]/40 hover:text-white border-l-[3px] border-l-transparent'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <div className={`shrink-0 flex items-center justify-center ${isActive ? 'text-[#2DD4BF]' : 'text-slate-400 group-hover:text-teal-400'}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <span className="truncate whitespace-nowrap flex-1">
                            {item.name}
                          </span>
                          {item.badge && (
                            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full shrink-0 ${isActive ? 'bg-[#0D9488]/30 text-[#CCFBF1] border border-[#0D9488]/40' : 'bg-[#0B1728] text-teal-300 border border-[#1E3A5F]'
                              }`}>
                              {item.badge}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Role & User Footer - Static at bottom of sidebar */}
        <div className="h-[64px] min-h-[64px] p-3 border-t border-[#243B53] bg-[#0B1728] shrink-0 flex items-center justify-between">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-8 h-8 rounded-lg bg-[#1E3A5F] flex items-center justify-center text-[#2DD4BF] font-bold text-xs uppercase shrink-0">
              {currentRole?.slice(0, 2) || 'US'}
            </div>
            <div className="flex flex-col whitespace-nowrap overflow-hidden">
              <span className="text-xs font-bold text-white truncate capitalize">{userProfile?.title || `${currentRole} User`}</span>
              <span className="text-[10px] text-[#2DD4BF] font-mono">{currentUser}</span>
            </div>
          </div>
          <button
            onClick={logout}
            title="Logout session"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>
    </>
  );
};
