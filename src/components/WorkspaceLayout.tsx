import React, { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Home as HomeIcon,
  LayoutDashboard,
  ScanText,
  Search,
  History,
  Settings,
  Info,
  BookOpen,
  BrainCircuit,
  Menu,
  X,
} from 'lucide-react';

interface WorkspaceLayoutProps {
  title: string;
  breadcrumb?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

const PRIMARY_NAV = [
  { label: 'Home', to: '/', icon: HomeIcon },
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Recognition Studio', to: '/studio', icon: ScanText },
  { label: 'Find Specific Text', to: '/search', icon: Search },
  { label: 'Recognition History', to: '/history', icon: History },
];

const SECONDARY_NAV = [
  { label: 'How to Use', to: '/how-to-use', icon: BookOpen },
  { label: 'Settings', to: '/settings', icon: Settings },
  { label: 'About', to: '/about', icon: Info },
];

export const WorkspaceLayout: React.FC<WorkspaceLayoutProps> = ({
  title,
  breadcrumb,
  action,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const renderNavItem = (item: (typeof PRIMARY_NAV)[number]) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === '/'}
        onClick={() => setSidebarOpen(false)}
        className={({ isActive }) =>
          `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
            isActive
              ? 'bg-gradient-to-r from-blue-600/25 to-indigo-600/20 text-white ring-1 ring-white/10'
              : 'text-slate-300 hover:text-white hover:bg-white/5'
          }`
        }
      >
        <Icon className="w-4 h-4 shrink-0" />
        <span className="truncate">{item.label}</span>
      </NavLink>
    );
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Responsive Dark Navy Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-950 text-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-[72px] px-5 flex items-center justify-between border-b border-slate-800/80">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold text-white whitespace-nowrap"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white">
              <BrainCircuit className="w-5 h-5" />
            </span>
            <span>InkMind <span className="text-blue-300">AI</span></span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden text-slate-400 hover:text-white p-1.5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          <div className="space-y-1">{PRIMARY_NAV.map(renderNavItem)}</div>

          <div className="border-t border-slate-800/80 pt-5 space-y-1">
            {SECONDARY_NAV.map(renderNavItem)}
          </div>

        </nav>

        <div className="border-t border-slate-800/80 p-4">
          <Link
            to="/studio"
            className="flex items-center justify-center px-3 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 transition-all"
          >
            Start recognizing
          </Link>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-[72px] bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar navigation"
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
                <Link to="/dashboard" className="hover:text-slate-900">
                  Workspace
                </Link>
                <span aria-hidden="true">/</span>
                <span className="truncate">{breadcrumb || title}</span>
              </div>
              <h1 className="font-display text-lg font-semibold text-slate-950 truncate leading-tight">
                {title}
              </h1>
            </div>
          </div>

          {action && <div className="shrink-0">{action}</div>}
        </header>

        <main
          key={location.pathname}
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto animate-fade-up"
        >
          {children}
        </main>
      </div>
    </div>
  );
};
