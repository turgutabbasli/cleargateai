import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, FlaskConical, Clock, Anchor, Scale, Upload, ScanText, GitCompare, Gauge, Inbox, ChevronRight,
} from 'lucide-react';
import { listChecks } from '../lib/storage.js';
import { StatusPill, DecisionPill, EmptyState } from '../components/ui.jsx';
import { fmtDate } from '../lib/format.js';

const PROBLEMS = [
  { icon: Clock, title: 'Manual checking is slow and error-prone', text: 'Officers and brokers compare invoices, packing lists and certificates line by line, by eye.' },
  { icon: Anchor, title: 'Small mistakes hold cargo at the border', text: 'A single typo can stop a container, and importers pay storage and demurrage fees while it waits.' },
  { icon: Scale, title: 'Mismatches can hide under-declaration', text: 'Quantities or values that differ between documents are a classic sign of under-declared goods.' },
];

const STEPS = [
  { icon: Upload, title: 'Upload', text: 'Invoice, packing list and certificate of origin — PDF or photo.' },
  { icon: ScanText, title: 'AI reads documents', text: 'An AI vision model extracts quantity, weight, value, origin and stamps.' },
  { icon: GitCompare, title: 'Cross-check', text: 'Plain, auditable rules compare every field across the three documents.' },
  { icon: Gauge, title: 'Risk score & recommendation', text: 'A 0–100 score, a plain-language explanation and a suggested action.' },
];

export default function Home() {
  const [recent, setRecent] = useState(null);
  useEffect(() => {
    listChecks().then((c) => setRecent(c.slice(0, 3))).catch(() => setRecent([]));
  }, []);

  return (
    <div>
      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(59,130,246,0.18),transparent_60%)]" />
        <div className="relative mx-auto max-w-5xl px-4 py-20 text-center sm:px-6 sm:py-28">
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Catch customs paperwork mistakes <span className="bg-gradient-to-r from-ok to-ai bg-clip-text text-transparent">before cargo arrives.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-400">
            Upload an invoice, packing list and certificate of origin. ClearGateAI reads them with AI, cross-checks every field, and tells you what to fix.
          </p>
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Link to="/check" className="btn-primary px-6 py-3 text-base">Check a shipment <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/check?sample=1" className="btn-ghost px-6 py-3 text-base"><FlaskConical className="h-4 w-4" /> Try a sample</Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 className="section-title">The problem</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {PROBLEMS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-6">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-bad/10"><Icon className="h-5 w-5 text-bad" /></div>
              <h3 className="mt-4 font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <h2 className="section-title">How it works</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <div key={title} className="card relative p-6">
              <span className="absolute right-5 top-5 font-mono text-xs text-slate-600">0{i + 1}</span>
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-ai/10"><Icon className="h-5 w-5 text-ai" /></div>
              <h3 className="mt-4 font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="flex items-end justify-between">
          <h2 className="section-title">Recent checks</h2>
          {recent?.length > 0 && <Link to="/history" className="text-sm font-semibold text-ai hover:text-blue-400">View all</Link>}
        </div>
        <div className="mt-6">
          {recent === null ? (
            <div className="card h-32 animate-pulse" />
          ) : recent.length === 0 ? (
            <EmptyState icon={Inbox} title="No checks yet" text="Run your first shipment check — or try one of the sample shipments." action={<Link to="/check" className="btn-primary">Run your first check</Link>} />
          ) : (
            <div className="grid gap-3">
              {recent.map((c) => (
                <Link key={c.id} to={`/results/${c.id}`} className="card flex flex-wrap items-center gap-x-6 gap-y-2 p-4 transition hover:border-slate-500">
                  <span className="font-mono text-sm font-semibold text-white">{c.reference}</span>
                  <span className="text-sm text-slate-400">{c.importer || '—'}</span>
                  <span className="text-sm text-slate-500">{fmtDate(c.createdAt)}</span>
                  <span className="ml-auto flex items-center gap-2">
                    <span className="font-mono text-sm text-slate-300">{c.risk.score}</span>
                    <StatusPill level={c.risk.level} />
                    <DecisionPill decision={c.decision} />
                    <ChevronRight className="h-4 w-4 text-slate-500" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
