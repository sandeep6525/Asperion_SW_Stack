import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUI } from '../../store/UIContext';
import { useAuth } from '../../store/AuthContext';
import { NAV_CATEGORIES } from '../../config/navigation';
import { Search, Compass, BookOpen, ClipboardList, Tag, X } from 'lucide-react';

export const SearchCommand: React.FC = () => {
  const { isSearchOpen, setSearchOpen } = useUI();
  const { state } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'views' | 'journals' | 'records' | 'accounts'>('all');

  if (!isSearchOpen) return null;

  const q = query.toLowerCase().trim();
  const items: Array<{
    type: string;
    title: string;
    sub: string;
    badge: string;
    icon: any;
    action: () => void;
  }> = [];

  // 1. Views
  if (activeTab === 'all' || activeTab === 'views') {
    NAV_CATEGORIES.forEach(cat => {
      cat.items.forEach(item => {
        if (!q || item.name.toLowerCase().includes(q) || cat.name.toLowerCase().includes(q)) {
          items.push({
            type: 'View',
            title: item.name,
            sub: `${cat.name} · Direct Route`,
            badge: 'Route',
            icon: Compass,
            action: () => {
              navigate(item.path);
              setSearchOpen(false);
            },
          });
        }
      });
    });
  }

  // 2. Journals
  if ((activeTab === 'all' || activeTab === 'journals') && state?.journals) {
    state.journals.forEach(j => {
      const match = !q ||
        (j.reference && j.reference.toLowerCase().includes(q)) ||
        (j.memo && j.memo.toLowerCase().includes(q)) ||
        (j.day && j.day.includes(q));
      if (match) {
        items.push({
          type: 'Journal',
          title: `Journal #${j.id}: ${j.reference || 'Unreferenced'}`,
          sub: `${j.day} · ${j.memo || 'No memo'} · ${j.segment || 'Asperion'}`,
          badge: 'Ledger',
          icon: BookOpen,
          action: () => {
            navigate('/finance-workbench/ledger');
            setSearchOpen(false);
          },
        });
      }
    });
  }

  // 3. Registers
  if ((activeTab === 'all' || activeTab === 'records') && state?.records) {
    state.records.forEach(r => {
      const p = r.payload || {};
      const title = p.title || p.customer_name || p.owner || `Record #${r.id}`;
      const match = !q ||
        r.module.toLowerCase().includes(q) ||
        (r.status && r.status.toLowerCase().includes(q)) ||
        JSON.stringify(p).toLowerCase().includes(q);
      if (match) {
        items.push({
          type: 'Record',
          title: `[${r.module.toUpperCase()}] ${title}`,
          sub: `Status: ${r.status.toUpperCase()} · Creator: @${r.creator}`,
          badge: r.module,
          icon: ClipboardList,
          action: () => {
            navigate(`/finance-registers?module=${r.module}`);
            setSearchOpen(false);
          },
        });
      }
    });
  }

  // 4. Accounts
  if ((activeTab === 'all' || activeTab === 'accounts') && state?.all_accounts) {
    state.all_accounts.forEach(a => {
      const match = !q ||
        a.code.includes(q) ||
        a.name.toLowerCase().includes(q) ||
        a.kind.toLowerCase().includes(q);
      if (match) {
        items.push({
          type: 'Account',
          title: `${a.code} — ${a.name}`,
          sub: `Type: ${a.kind.toUpperCase()} · ${a.description || ''}`,
          badge: a.kind,
          icon: Tag,
          action: () => {
            navigate('/finance-workbench/ledger');
            setSearchOpen(false);
          },
        });
      }
    });
  }

  return (
    <div
      onClick={() => setSearchOpen(false)}
      className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs z-50 flex items-start justify-center pt-20 p-4"
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-2xl bg-[var(--card-bg)] border border-[var(--border)] rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 p-4 border-b border-[var(--border)]">
          <Search className="w-5 h-5 text-blue-500 shrink-0" />
          <input
            type="text"
            placeholder="Search modules, journals, registers, accounts... (Esc to close)"
            value={query}
            onChange={e => setQuery(e.target.value)}
            autoFocus
            className="w-full bg-transparent text-sm font-medium outline-none text-[var(--text)] placeholder-[var(--text-muted)]"
          />
          <button
            onClick={() => setSearchOpen(false)}
            className="p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="flex gap-2 p-2 px-4 border-b border-[var(--border)] bg-[var(--border-light)] text-xs overflow-x-auto">
          {(['all', 'views', 'journals', 'records', 'accounts'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1 rounded-lg font-semibold capitalize transition-colors cursor-pointer ${
                activeTab === tab
                  ? 'bg-blue-600 text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-slate-500/10'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-2 space-y-1">
          {items.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)]">
              No matching results found for "{query}".
            </div>
          ) : (
            items.slice(0, 30).map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={idx}
                  onClick={item.action}
                  className="flex items-center gap-3 p-2.5 px-3 rounded-xl hover:bg-blue-500/10 cursor-pointer transition-colors group"
                >
                  <div className="w-8 h-8 rounded-lg bg-[var(--border-light)] flex items-center justify-center shrink-0 text-blue-500 group-hover:scale-105 transition-transform">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-[var(--text)] truncate">{item.title}</div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">{item.sub}</div>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--border-light)] text-[var(--text-muted)] border border-[var(--border)] shrink-0">
                    {item.badge}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-2.5 px-4 bg-[var(--border-light)] border-t border-[var(--border)] text-[11px] text-[var(--text-muted)] flex items-center justify-between">
          <span>Search across 25 primary engines and 27 registers</span>
          <span>Press ESC to dismiss</span>
        </div>
      </div>
    </div>
  );
};

