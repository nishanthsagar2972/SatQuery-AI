import { useState } from 'react';
import { Menu, X, Satellite, Home, LayoutDashboard, Compass, History, Info } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'history', label: 'History', icon: History },
  { id: 'about', label: 'About', icon: Info },
];

export default function Navbar({ activePage, onNavigate, backendStatus }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (id) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  const statusOnline = backendStatus?.online;
  const vlmStatus = backendStatus?.vlm?.status;
  let statusText = 'Backend Offline';
  let statusDot = 'bg-rose-400';

  if (statusOnline) {
    if (vlmStatus === 'ready') {
      statusText = 'AI Ready';
      statusDot = 'bg-emerald-400';
    } else if (vlmStatus === 'loading') {
      statusText = 'Loading VLM';
      statusDot = 'bg-amber-400 animate-pulse';
    } else if (vlmStatus === 'error') {
      statusText = 'Model Error';
      statusDot = 'bg-rose-400';
    } else {
      statusText = 'API Online';
      statusDot = 'bg-sky-400';
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-sky-400/15 bg-[#04091a]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="group flex items-center gap-3 text-left focus:outline-none"
        >
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/30 bg-gradient-to-br from-sky-500/25 via-blue-600/25 to-indigo-900/40 shadow-lg shadow-sky-500/10 transition group-hover:border-sky-300/60">
            <Satellite className="h-5 w-5 text-sky-300 transition-transform duration-300 group-hover:rotate-12" />
            <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-sky-400 ring-2 ring-[#04091a]" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 font-display text-lg font-bold tracking-tight text-white">
              SatQuery <span className="text-sky-400">AI</span>
            </div>
            <p className="hidden text-[10px] font-medium uppercase tracking-[0.18em] text-sky-300/70 sm:block">
              Earth Intelligence
            </p>
          </div>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 rounded-full border border-sky-400/15 bg-slate-900/60 p-1 md:flex">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activePage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNav(id)}
                className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-all ${
                  active
                    ? 'bg-gradient-to-r from-sky-500/90 to-blue-600/90 text-white shadow-md shadow-sky-500/25'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
        </nav>

        {/* Right side: Live Backend Status Pill + Mobile Toggle */}
        <div className="flex items-center gap-3">
          <div
            title={
              statusOnline
                ? `Model: ${backendStatus?.vlm?.model_id || 'Configured'} (${vlmStatus || 'standby'})`
                : 'FastAPI server not detected at http://127.0.0.1:8000'
            }
            className="hidden items-center gap-2 rounded-full border border-sky-400/20 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-200 sm:flex"
          >
            <span className={`h-2 w-2 rounded-full ${statusDot}`} />
            <span>{statusText}</span>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg border border-sky-400/20 bg-slate-900/70 p-2 text-slate-200 hover:bg-slate-800 md:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-sky-400/15 bg-[#050d24]/95 px-4 pb-4 pt-2 md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activePage === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleNav(id)}
                  className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-400/30'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-sky-400/15 bg-slate-900/60 px-3 py-2 text-xs text-slate-300">
            <span className={`h-2 w-2 rounded-full ${statusDot}`} />
            <span>{statusText}</span>
            {backendStatus?.vlm?.model_id && (
              <span className="ml-auto truncate font-mono text-[10px] text-sky-300/80">
                {backendStatus.vlm.model_id.split('/').pop()}
              </span>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
