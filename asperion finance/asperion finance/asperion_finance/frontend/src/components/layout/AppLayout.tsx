import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { SearchCommand } from '../common/SearchCommand';
import { useUI } from '../../store/UIContext';

export const AppLayout: React.FC = () => {
  return (
    <div
      className="app-shell"
      style={{
        '--sidebar-width': '280px',
        '--header-height': '68px',
      } as React.CSSProperties}
    >
      {/* Fixed Sidebar Navigation */}
      <Sidebar />

      {/* Global Command Palette */}
      <SearchCommand />

      {/* Main Right Content - Independent Vertical Scroll */}
      <div className="app-main">
        {/* Sticky Header at top of Right Content Area */}
        <Topbar />

        {/* Page Content Viewport - Only this area scrolls vertically */}
        <main className="page-content">
          <div className="max-w-[1600px] w-full mx-auto space-y-6">
            <Outlet />
          </div>
        </main>

        {/* Global Institutional Footer */}
        <footer className="p-3.5 px-6 bg-white text-[#64748B] text-xs border-t border-[#E2E8F0] flex flex-wrap justify-between items-center gap-4 shrink-0 shadow-2xs">
          <div>
            <strong className="text-[#10243A]">Asperion Digital Technologies Pvt Ltd</strong> · CIN: U72900MH2026PTC123456 · Currency: INR (₹)
          </div>
          <div className="text-[11px] text-[#64748B]">
            Dual Maker-Checker SoD · HMAC-SHA256 Merkle-Chained Ledger · Companies Act Sec 134(5)(e) ICFR Compliant
          </div>
        </footer>
      </div>
    </div>
  );
};
