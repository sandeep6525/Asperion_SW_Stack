import React from 'react';
import { useAuth } from '../../features/auth/context/AuthContext';
import { UserPersona } from '../../features/auth/types/auth.types';
import { useUI } from '../../store/UIContext';
import { financeService } from '../../services/financeService';
import {
  Menu,
  Search,
  Printer,
  LogOut,
  Sprout,
} from 'lucide-react';

export const Topbar: React.FC = () => {
  const { personas, currentUser, currentRole, switchUser, refetchState, logout } = useAuth();
  const { setSidebarMobileOpen, setSearchOpen } = useUI();

  const handleSeed = async () => {
    try {
      await financeService.seedDemoData();
      refetchState();
      alert('Sample business data seeded successfully!');
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handlePrintPdf = () => {
    window.print();
  };

  // Group personas for the topbar selector
  const groupedPersonas = React.useMemo(() => {
    const groups: Record<string, { username: string; title: string; role: string }[]> = {};
    for (const [uname, p] of Object.entries(personas as Record<string, UserPersona>)) {
      const g = p.group || 'Other Stakeholders';
      if (!groups[g]) groups[g] = [];
      groups[g].push({ username: uname, title: p.title, role: p.role });
    }
    return groups;
  }, [personas]);

  return (
    <header className="app-header px-6 flex items-center justify-between border-b border-[#E2E8F0] shadow-2xs">
      {/* Left: Mobile Toggle & Statutory Badge Strip */}
      <div className="flex items-center gap-3.5 min-w-0">
        <button
          onClick={() => setSidebarMobileOpen(true)}
          className="lg:hidden p-2 rounded-lg bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#172B4D] transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <span className="text-[10px] font-extrabold tracking-wider text-[#0D9488] uppercase bg-[#CCFBF1] px-2 py-0.5 rounded border border-[#99F6E4] shrink-0">
              ASPERION DIGITAL TECHNOLOGIES PVT LTD
            </span>
            <span className="hidden sm:inline-block text-[10px] font-mono text-[#64748B] bg-[#F8FAFC] px-2 py-0.5 rounded border border-[#E2E8F0]">
              CIN: U72900MH2026PTC123456
            </span>
            <span className="text-[10px] font-semibold text-[#059669] bg-[#DCFCE7] px-2 py-0.5 rounded-full border border-[#86EFAC] flex items-center gap-1 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#059669] animate-pulse" />
              <span>Live System</span>
            </span>
          </div>
          <h1 className="text-sm font-bold text-[#10243A] m-0 tracking-tight truncate">
            Institutional Finance &amp; ERP Workbench
          </h1>
        </div>
      </div>

      {/* Right: Actions, Persona Switcher & Global Search */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Global Quick Search Button */}
        <button
          onClick={() => setSearchOpen(true)}
          className="hidden md:flex items-center gap-2 text-xs font-medium px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-[#475569] hover:border-[#0D9488] hover:text-[#0D9488] transition-all cursor-pointer shadow-2xs"
        >
          <Search className="w-3.5 h-3.5 text-[#0D9488]" />
          <span>Quick Search</span>
          <kbd className="text-[10px] bg-[#F1F5F9] border border-[#CBD5E1] px-1.5 py-0.5 rounded text-[#64748B] font-mono">
            Ctrl K
          </kbd>
        </button>

        {/* PDF Export Action */}
        <button
          onClick={handlePrintPdf}
          title="Export Screen / Statement to PDF"
          className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-[#334155] hover:text-[#0D9488] hover:border-[#0D9488] transition-all cursor-pointer shadow-2xs"
        >
          <Printer className="w-3.5 h-3.5 text-[#0D9488]" />
          <span className="hidden xl:inline">Export PDF</span>
        </button>

        {/* Seed Demo Data Button (Admin Only) */}
        {['admin'].includes(currentRole) && (
          <button
            onClick={handleSeed}
            title="Seed Initial Demo Records & Statements"
            className="hidden sm:flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-[#CCFBF1] border border-[#99F6E4] text-[#0F766E] hover:bg-[#99F6E4] transition-all cursor-pointer"
          >
            <Sprout className="w-3.5 h-3.5 text-[#0D9488]" />
            <span>Seed Records</span>
          </button>
        )}

        {/* Persona Role Switcher */}
        {Object.keys(personas).length > 0 && (
          <div className="relative">
            <select
              value={currentUser}
              onChange={e => switchUser(e.target.value)}
              className="bg-white text-[#10243A] border border-[#CBD5E1] p-1.5 px-2.5 rounded-lg text-xs font-semibold outline-none focus:border-[#0D9488] focus:ring-2 focus:ring-[#0D9488]/20 cursor-pointer max-w-[180px] sm:max-w-[220px] truncate shadow-2xs"
            >
              {Object.entries(groupedPersonas).map(([groupName, items]) => (
                <optgroup key={groupName} label={groupName} className="bg-white text-[#0D9488] font-bold">
                  {items.map(item => (
                    <option key={item.username} value={item.username} className="bg-white text-[#172B4D] font-normal">
                      {item.title} ({item.role.toUpperCase()})
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        )}

        {/* Logout Button */}
        <button
          onClick={logout}
          title="Sign out session"
          className="p-1.5 rounded-lg bg-white border border-[#CBD5E1] text-[#64748B] hover:text-[#DC2626] hover:border-[#FECACA] hover:bg-[#FEF2F2] transition-all cursor-pointer shadow-2xs"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
