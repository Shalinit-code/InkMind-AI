import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { BrainCircuit, Menu, X } from 'lucide-react';

interface PublicLayoutProps {
  children: React.ReactNode;
}

const PUBLIC_NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Recognition Studio', to: '/studio' },
  { label: 'Character Search', to: '/search' },
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Recognition History', to: '/history' },
  { label: 'How to Use', to: '/how-to-use' },
  { label: 'About', to: '/about' },
];

export const PublicLayout: React.FC<PublicLayoutProps> = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-zone Top Bar Contract with active-page indicators */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-[72px] flex items-center justify-between gap-5">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold text-slate-950 whitespace-nowrap shrink-0"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-br from-blue-700 to-indigo-700 text-white shadow-sm">
              <BrainCircuit className="w-5 h-5" />
            </span>
            <span>InkMind <span className="text-blue-700">AI</span></span>
          </Link>

          {/* Primary links move into the menu at tablet widths to preserve a clear header. */}
          <nav
            aria-label="Primary navigation"
            className="hidden xl:flex items-center gap-4 text-sm font-medium text-slate-600"
          >
            {PUBLIC_NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `relative rounded-md px-2.5 py-2.5 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-blue-800 font-semibold bg-blue-50'
                      : 'text-slate-600 hover:text-slate-950 hover:bg-slate-100/80'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/studio"
              className="hidden xl:inline-flex items-center justify-center min-h-11 px-5 rounded-lg text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 hover:shadow-md hover:-translate-y-px transition-all shadow-sm whitespace-nowrap shrink-0"
            >
              Start Recognizing
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="xl:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav
            aria-label="Mobile navigation"
            className="xl:hidden border-t border-slate-200 bg-white px-6 py-3 flex flex-col shadow-lg"
          >
            {[...PUBLIC_NAV_LINKS, { label: 'Settings', to: '/settings' }].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-md px-3 py-3 text-[15px] transition-colors ${
                    isActive ? 'font-semibold text-blue-800 bg-blue-50' : 'font-medium text-slate-700 hover:bg-slate-50'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main key={location.pathname} className="flex-1 animate-fade-up">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-slate-950 text-slate-300">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <Link to="/" className="inline-flex items-center gap-2 font-display text-base font-bold text-white">
              <BrainCircuit className="w-4 h-4 text-blue-300" /> InkMind AI
            </Link>
            <p className="text-xs text-slate-400">
              Every Stroke Has a Story. Let AI Read It.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
            {PUBLIC_NAV_LINKS.map((item) => (
              <Link key={item.to} to={item.to} className="hover:text-white transition-colors">
                {item.label}
              </Link>
            ))}
            <Link to="/settings" className="hover:text-white transition-colors">
              Settings
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
