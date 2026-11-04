import { useEffect } from 'react';
import { X } from 'lucide-react';

export const LEVEL_STYLE = {
  GREEN: { text: 'text-ok', bg: 'bg-ok/10', border: 'border-ok/30', hex: '#10B981', label: 'Low risk' },
  AMBER: { text: 'text-warn', bg: 'bg-warn/10', border: 'border-warn/30', hex: '#F59E0B', label: 'Needs fix' },
  RED: { text: 'text-bad', bg: 'bg-bad/10', border: 'border-bad/30', hex: '#EF4444', label: 'High risk' },
};

export function StatusPill({ level, withLabel = true }) {
  const s = LEVEL_STYLE[level] || LEVEL_STYLE.GREEN;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-bold ${s.text} ${s.bg} ${s.border}`}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.hex }} />
      {level}{withLabel ? ` · ${s.label}` : ''}
    </span>
  );
}

const DECISION_STYLE = {
  Pending: 'text-slate-300 bg-white/5 border-white/10',
  Approved: 'text-ok bg-ok/10 border-ok/30',
  'Fix requested': 'text-warn bg-warn/10 border-warn/30',
  Held: 'text-bad bg-bad/10 border-bad/30',
};

export function DecisionPill({ decision }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${DECISION_STYLE[decision] || DECISION_STYLE.Pending}`}>
      {decision || 'Pending'}
    </span>
  );
}

export function MatchBadge({ status }) {
  const map = {
    MATCH: 'text-ok bg-ok/10 border-ok/30',
    MISMATCH: 'text-bad bg-bad/10 border-bad/30',
    NA: 'text-slate-400 bg-white/5 border-white/10',
  };
  return (
    <span className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-wide ${map[status]}`}>
      {status === 'NA' ? 'N/A' : status}
    </span>
  );
}

export function Modal({ open, onClose, title, children, footer, wide = false }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className={`card max-h-[92vh] w-full overflow-y-auto rounded-b-none sm:rounded-2xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-md'}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h3 className="text-base font-bold text-white">{title}</h3>
          <button className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white" onClick={onClose} aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="card flex flex-col items-center px-6 py-14 text-center">
      {Icon && <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-white/5"><Icon className="h-6 w-6 text-slate-400" /></div>}
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-400">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="section-title">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-slate-400">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
