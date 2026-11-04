import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, Plus, X, Sparkles } from 'lucide-react';
import Logo from './Logo.jsx';
import { useConfig } from './ConfigContext.jsx';

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/check', label: 'New Check' },
  { to: '/history', label: 'History' },
  { to: '/tests', label: 'Test Results' },
  { to: '/about', label: 'About' },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { config } = useConfig();
  const builtWith = config?.provider ? `Built with ${config.provider}` : 'AI powered';
  const linkCls = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-white/[0.07] text-white' : 'text-slate-400 hover:text-white'}`;
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link to="/" className="shrink-0" onClick={() => setOpen(false)}>
          <Logo />
        </Link>
        <nav className="hidden flex-1 items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={linkCls}>{l.label}</NavLink>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-3 md:flex">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ai/30 bg-ai/10 px-3 py-1 text-xs font-semibold text-blue-300">
            <Sparkles className="h-3.5 w-3.5" /> {builtWith}
          </span>
          <Link to="/check" className="btn-primary py-2"><Plus className="h-4 w-4" /> New Check</Link>
        </div>
        <button className="btn-ghost ml-auto p-2 md:hidden" aria-label="Toggle menu" onClick={() => setOpen((o) => !o)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <nav className="flex flex-col gap-1 border-t border-line px-4 py-3 md:hidden">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={linkCls} onClick={() => setOpen(false)}>{l.label}</NavLink>
          ))}
          <span className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full border border-ai/30 bg-ai/10 px-3 py-1 text-xs font-semibold text-blue-300">
            <Sparkles className="h-3.5 w-3.5" /> {builtWith}
          </span>
        </nav>
      )}
    </header>
  );
}
