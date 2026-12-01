import React, { createContext, useContext, useState, useEffect } from 'react';

export type DatePreset = 'All Time' | 'Today' | 'This Week' | 'This Month' | 'This Quarter' | 'This FY' | 'Custom';

interface UIContextType {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  isSidebarPinned: boolean;
  togglePinSidebar: () => void;
  isSidebarHovered: boolean;
  setIsSidebarHovered: (hovered: boolean) => void;
  isSidebarMobileOpen: boolean;
  setSidebarMobileOpen: (open: boolean) => void;
  datePreset: DatePreset;
  setDatePreset: (preset: DatePreset) => void;
  customStartDate: string;
  setCustomStartDate: (d: string) => void;
  customEndDate: string;
  setCustomEndDate: (d: string) => void;
  isSearchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
}

const UIContext = createContext<UIContextType | undefined>(undefined);

export const UIProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('asperion_theme') as 'light' | 'dark') || 'light';
  });

  const [isSidebarPinned, setSidebarPinned] = useState<boolean>(() => {
    return localStorage.getItem('asperion_sidebar_pinned') === 'true';
  });

  const [isSidebarHovered, setIsSidebarHovered] = useState(false);
  const [isSidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [datePreset, setDatePreset] = useState<DatePreset>('All Time');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [isSearchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('asperion_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('asperion_sidebar_pinned', isSidebarPinned ? 'true' : 'false');
  }, [isSidebarPinned]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  const togglePinSidebar = () => {
    setSidebarPinned(prev => !prev);
  };

  // Keyboard shortcut Ctrl + K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(prev => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <UIContext.Provider
      value={{
        theme,
        toggleTheme,
        isSidebarPinned,
        togglePinSidebar,
        isSidebarHovered,
        setIsSidebarHovered,
        isSidebarMobileOpen,
        setSidebarMobileOpen,
        datePreset,
        setDatePreset,
        customStartDate,
        setCustomStartDate,
        customEndDate,
        setCustomEndDate,
        isSearchOpen,
        setSearchOpen,
      }}
    >
      {children}
    </UIContext.Provider>
  );
};

export const useUI = () => {
  const context = useContext(UIContext);
  if (!context) throw new Error('useUI must be used within a UIProvider');
  return context;
};
