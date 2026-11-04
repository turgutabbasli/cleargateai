import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Trash2, Inbox, Loader2, ClipboardList, ShieldAlert, Send, Timer } from 'lucide-react';
import { listChecks, deleteCheck } from '../lib/storage.js';
import { StatusPill, DecisionPill, EmptyState, Modal, PageHeader } from '../components/ui.jsx';
import { useToast } from '../components/Toast.jsx';
import { fmtDate, fmtSec } from '../lib/format.js';

const DECISIONS = ['Pending', 'Approved', 'Fix requested', 'Held'];

export default function History() {
  const navigate = useNavigate();
  const toast = useToast();
  const [checks, setChecks] = useState(null);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [decision, setDecision] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = () => listChecks().then(setChecks).catch((e) => { setError(e.message); setChecks([]); });
  useEffect(() => { load(); }, []);

  const stats = useMemo(() => {
    const all = checks || [];
    return {
      total: all.length,
      high: all.filter((c) => c.risk.level === 'RED').length,
      fixes: all.reduce((s, c) => s + (c.activity || []).filter((a) => a.action === 'Fix request sent to importer').length, 0),
      avg: all.length ? all.reduce((s, c) => s + (c.processingMs || 0), 0) / all.length : null,
    };
  }, [checks]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (checks || []).filter((c) =>
      (!term || c.reference.toLowerCase().includes(term) || (c.importer || '').toLowerCase().includes(term)) &&
      (!status || c.risk.level === status) &&
      (!decision || c.decision === decision));
  }, [checks, q, status, decision]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteCheck(toDelete.id);
      setChecks((cs) => cs.filter((c) => c.id !== toDelete.id));
      toast(`Deleted ${toDelete.reference}`);
      setToDelete(null);
    } catch (e) {
      toast(`Delete failed: ${e.message}`, 'bad');
    } finally {
      setDeleting(false);
    }
  };

  const CARDS = [
    { icon: ClipboardList, label: 'Total checks', value: stats.total, color: 'text-ai' },
    { icon: ShieldAlert, label: 'High risk', value: stats.high, color: 'text-bad' },
    { icon: Send, label: 'Fix requests sent', value: stats.fixes, color: 'text-warn' },
    { icon: Timer, label: 'Avg processing time', value: stats.avg == null ? '—' : fmtSec(stats.avg), color: 'text-ok' },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      <PageHeader title="History" subtitle="Every saved check. Click a row to open its results." />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {CARDS.map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="card p-5">
            <Icon className={`h-5 w-5 ${color}`} />
            <p className="mt-3 text-2xl font-bold tabular-nums text-white">{checks ? value : '…'}</p>
            <p className="text-xs text-slate-500">{label}</p>
          </div>
        ))}
      </div>

      {error && <p className="mb-4 text-sm text-red-300">{error}</p>}

      {checks === null ? (
        <div className="flex justify-center py-20"><Loader2 className="h-7 w-7 animate-spin text-ai" /></div>
      ) : checks.length === 0 ? (
        <EmptyState icon={Inbox} title="No checks yet" text="Checks you run are saved here automatically." action={<Link to="/check" className="btn-primary">Run your first check</Link>} />
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input className="input pl-9" placeholder="Search by reference or importer" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <select className="input sm:w-44" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
              <option value="">All statuses</option>
              <option value="GREEN">Green · Low risk</option>
              <option value="AMBER">Amber · Needs fix</option>
              <option value="RED">Red · High risk</option>
            </select>
            <select className="input sm:w-44" value={decision} onChange={(e) => setDecision(e.target.value)} aria-label="Filter by decision">
              <option value="">All decisions</option>
              {DECISIONS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>

          <div className="card overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Importer</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 text-right font-semibold">Risk</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Decision</th>
                  <th className="px-4 py-3 text-right font-semibold">Time</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} onClick={() => navigate(`/results/${c.id}`)} className="cursor-pointer border-b border-line/60 transition last:border-0 hover:bg-white/[0.03]">
                    <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold text-white">{c.reference}</td>
                    <td className="px-4 py-3 text-slate-300">{c.importer || '—'}</td>
                    <td className="px-4 py-3 text-slate-400">{fmtDate(c.createdAt)}</td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-200">{c.risk.score}</td>
                    <td className="px-4 py-3"><StatusPill level={c.risk.level} /></td>
                    <td className="px-4 py-3"><DecisionPill decision={c.decision} /></td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-400">{fmtSec(c.processingMs)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        className="rounded-lg p-2 text-slate-500 hover:bg-bad/10 hover:text-bad"
                        aria-label={`Delete ${c.reference}`}
                        onClick={(e) => { e.stopPropagation(); setToDelete(c); }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-500">No checks match these filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      <Modal
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title="Delete check?"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setToDelete(null)}>Cancel</button>
            <button className="btn-bad" onClick={confirmDelete} disabled={deleting}><Trash2 className="h-4 w-4" /> Delete</button>
          </>
        }
      >
        <p className="text-sm text-slate-300">
          This permanently removes <strong className="font-mono text-white">{toDelete?.reference}</strong>, its documents and its activity log.
        </p>
      </Modal>
    </div>
  );
}
