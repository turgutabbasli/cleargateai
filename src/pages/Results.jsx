import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle2, Send, ShieldAlert, FileDown, FileJson, RotateCcw, Plus, ArrowLeft,
  Copy, Loader2, Clock, CalendarDays, AlertTriangle, History as HistoryIcon, Sparkles,
} from 'lucide-react';
import { getCheck, saveCheck } from '../lib/storage.js';
import { api } from '../lib/api.js';
import { DOCS } from '../lib/compare.js';
import { fmtDate, fmtSec, fmtVal } from '../lib/format.js';
import { exportJson, exportPdf } from '../lib/report.js';
import RiskGauge from '../components/RiskGauge.jsx';
import ProcessingView from '../components/ProcessingView.jsx';
import { StatusPill, DecisionPill, MatchBadge, Modal, LEVEL_STYLE } from '../components/ui.jsx';
import { useToast } from '../components/Toast.jsx';
import { useConfig } from '../components/ConfigContext.jsx';

const VIEW_FIELDS = [
  { key: 'item', src: 'item_description', label: 'Item' },
  { key: 'quantity', src: 'quantity_units', label: 'Quantity (units)' },
  { key: 'weight', src: 'gross_weight_kg', label: 'Gross weight (kg)' },
  { key: 'value', src: 'total_value', label: 'Total value' },
  { key: 'origin', src: 'country_of_origin', label: 'Country of origin' },
  { key: 'stamp', src: 'has_stamp_or_signature', label: 'Stamp / signature' },
];

const EXPECTED_TYPE = { invoice: /invoice/i, packing: /packing/i, origin: /origin/i };

// Is this field flagged on this particular document?
function flaggedOn(row, docKey) {
  if (row?.status !== 'MISMATCH') return false;
  if (row.field === 'stamp') return docKey === 'origin';
  if (row.field === 'origin') return docKey !== 'packing';
  return row.values[docKey] !== null && row.values[docKey] !== undefined;
}

function Section({ id, letter, title, children, right }) {
  return (
    <section id={id} className="card p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2.5 text-lg font-bold text-white">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-white/5 text-xs font-bold text-slate-400">{letter}</span>
          {title}
        </h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export default function Results() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { config } = useConfig();
  const [check, setCheck] = useState(null);
  const [error, setError] = useState(null);
  const [highlight, setHighlight] = useState(null);
  const [tab, setTab] = useState('invoice');
  const [rerun, setRerun] = useState(false);
  const [fixOpen, setFixOpen] = useState(false);
  const [holdOpen, setHoldOpen] = useState(false);

  useEffect(() => {
    setCheck(null);
    setError(null);
    getCheck(id).then(setCheck).catch((e) => setError(e.message));
  }, [id]);

  const rowsByField = useMemo(() => Object.fromEntries((check?.comparison.rows || []).map((r) => [r.field, r])), [check]);

  const record = async (patch, action, note) => {
    const at = new Date().toISOString();
    const next = { ...check, ...patch, updatedAt: at, activity: [...check.activity, { at, action, note }] };
    await saveCheck(next, { withPages: false });
    setCheck(next);
    return next;
  };

  if (error) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-bad" />
        <h1 className="mt-4 text-2xl font-bold text-white">Could not load this check</h1>
        <p className="mt-2 text-slate-400">{error}</p>
        <Link to="/history" className="btn-primary mt-6">Back to history</Link>
      </div>
    );
  }
  if (!check) {
    return <div className="mx-auto flex max-w-7xl justify-center px-4 py-32"><Loader2 className="h-8 w-8 animate-spin text-ai" /></div>;
  }
  if (rerun) {
    return (
      <ProcessingView
        id={check.id}
        reference={check.reference}
        importer={check.importer}
        docs={check.documents}
        previous={check}
        onCancel={() => setRerun(false)}
        onDone={(c) => { setCheck(c); setRerun(false); toast('Check re-run and saved'); }}
      />
    );
  }

  const canRerun = DOCS.every((d) => check.documents[d.key]?.pages?.length);
  const style = LEVEL_STYLE[check.risk.level];
  const mismatches = check.comparison.mismatches;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Top bar */}
      <div className={`card mb-6 flex flex-col gap-4 border-l-4 p-5 sm:flex-row sm:items-center sm:justify-between`} style={{ borderLeftColor: style.hex }}>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Shipment</p>
          <h1 className="font-mono text-2xl font-bold text-white">{check.reference}</h1>
          {check.importer && <p className="text-sm text-slate-400">{check.importer}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <span className="flex items-center gap-1.5 text-slate-400"><CalendarDays className="h-4 w-4" /> {fmtDate(check.updatedAt || check.createdAt)}</span>
          <span className="flex items-center gap-1.5 text-slate-400"><Clock className="h-4 w-4" /> {fmtSec(check.processingMs)}</span>
          <StatusPill level={check.risk.level} />
          <DecisionPill decision={check.decision} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* A — Risk score */}
        <Section letter="A" title="Risk score">
          <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
            <RiskGauge score={check.risk.score} level={check.risk.level} />
            <div className="w-full">
              <p className={`text-lg font-bold ${style.text}`}>{check.risk.level} · {check.risk.label}</p>
              <ul className="mt-3 space-y-1.5">
                {check.risk.breakdown.length === 0 && <li className="text-sm text-slate-400">No rules triggered (0 points).</li>}
                {check.risk.breakdown.map((b) => (
                  <li key={b.rule} className="flex justify-between rounded-lg bg-white/[0.03] px-3 py-1.5 text-sm">
                    <span className="text-slate-300">{b.label}</span>
                    <span className="font-mono font-semibold text-bad">+{b.points}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-slate-500">0–24 Low · 25–59 Needs fix · 60–100 High (capped at 100)</p>
            </div>
          </div>
        </Section>

        {/* D — AI copilot */}
        <div className="lg:col-span-2">
          <Section
            letter="D"
            title="AI copilot"
            right={<span className="inline-flex items-center gap-1.5 rounded-full border border-ai/30 bg-ai/10 px-2.5 py-0.5 text-xs font-semibold text-blue-300"><Sparkles className="h-3 w-3" /> {check.ai.model}</span>}
          >
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-line bg-bg/50 p-4">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">🔍 Detect</p>
                {check.ai.detect.length === 0 ? (
                  <p className="mt-3 text-sm text-ok">No mismatches found across the three documents.</p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {check.ai.detect.map((d) => (
                      <li key={d.field} className="text-sm">
                        <button className="text-left font-semibold text-red-300 hover:underline" onClick={() => setHighlight(d.field)}>{d.label}</button>
                        <p className="text-slate-300">{d.summary}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{d.documents.join(' · ')}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-xl border border-line bg-bg/50 p-4">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">🧠 Explain</p>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">{check.ai.explain}</p>
              </div>
              <div className="rounded-xl border border-line bg-bg/50 p-4">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">⚡ Recommend</p>
                <p className={`mt-3 text-lg font-bold ${check.ai.recommend === 'Clear' ? 'text-ok' : check.ai.recommend === 'Hold for inspection' ? 'text-bad' : 'text-warn'}`}>
                  {check.ai.recommend}
                </p>
                <p className="mt-2 text-xs text-slate-500">AI only recommends. The officer decides below.</p>
              </div>
            </div>
          </Section>
        </div>
      </div>

      {/* B — Comparison table */}
      <div className="mt-6">
        <Section letter="B" title="Comparison" right={<span className="text-xs text-slate-500">Click a row to highlight that field in the documents</span>}>
          <div className="-mx-5 overflow-x-auto sm:mx-0">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-3 py-2.5 font-semibold">Field</th>
                  {DOCS.map((d) => <th key={d.key} className="px-3 py-2.5 font-semibold">{d.label}</th>)}
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {check.comparison.rows.map((r) => (
                  <tr
                    key={r.field}
                    onClick={() => setHighlight((h) => (h === r.field ? null : r.field))}
                    className={`cursor-pointer border-b border-line/60 transition last:border-0 ${highlight === r.field ? 'bg-ai/10' : 'hover:bg-white/[0.03]'}`}
                  >
                    <td className="px-3 py-3 font-medium text-slate-200">
                      {r.label}
                      <p className="text-[11px] font-normal text-slate-500">{r.note}</p>
                    </td>
                    {DOCS.map((d) => (
                      <td key={d.key} className={`px-3 py-3 ${flaggedOn(r, d.key) ? 'font-semibold text-red-300' : 'text-slate-300'}`}>
                        {fmtVal(r.values[d.key], r.field, r.currencies?.[d.key])}
                      </td>
                    ))}
                    <td className="px-3 py-3"><MatchBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      </div>

      {/* C — Document viewer */}
      <div className="mt-6">
        <Section letter="C" title="Documents">
          <div className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-bg p-1">
            {DOCS.map((d) => {
              const flagged = check.comparison.rows.some((r) => flaggedOn(r, d.key));
              return (
                <button
                  key={d.key}
                  onClick={() => setTab(d.key)}
                  className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition ${tab === d.key ? 'bg-card text-white shadow' : 'text-slate-400 hover:text-white'}`}
                >
                  {d.short}
                  {flagged && <span className="h-2 w-2 rounded-full bg-bad" />}
                </button>
              );
            })}
          </div>
          <DocumentPane
            docKey={tab}
            doc={check.documents[tab]}
            data={check.extracted[tab]}
            meta={check.extractMeta?.[tab]}
            rowsByField={rowsByField}
            highlight={highlight}
          />
        </Section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* E — Officer decision */}
        <div className="lg:col-span-2">
          <Section letter="E" title="Officer decision">
            <p className="mb-4 text-sm text-slate-400">The AI recommends <strong className="text-slate-200">{check.ai.recommend}</strong>. You make the decision.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <button
                className="btn-ok py-3"
                onClick={async () => {
                  await record({ decision: 'Approved' }, 'Approved', 'Shipment documents approved by officer');
                  toast('Shipment approved and saved');
                }}
              >
                <CheckCircle2 className="h-4 w-4" /> Approve
              </button>
              <button
                className="btn-warn py-3"
                disabled={!mismatches.length}
                title={mismatches.length ? '' : 'No mismatches to fix'}
                onClick={() => setFixOpen(true)}
              >
                <Send className="h-4 w-4" /> Send fix request to importer
              </button>
              <button className="btn-bad py-3" onClick={() => setHoldOpen(true)}>
                <ShieldAlert className="h-4 w-4" /> Hold for inspection
              </button>
            </div>
            {!mismatches.length && <p className="mt-2 text-xs text-slate-500">Fix request is unavailable because no mismatches were found.</p>}
            {check.holdReason && check.decision === 'Held' && (
              <p className="mt-4 rounded-lg border border-bad/30 bg-bad/5 px-3 py-2 text-sm text-red-200"><strong>Hold reason:</strong> {check.holdReason}</p>
            )}

            <h3 className="mt-6 flex items-center gap-2 text-sm font-semibold text-slate-300"><HistoryIcon className="h-4 w-4" /> Activity log</h3>
            <ol className="mt-3 space-y-2">
              {[...check.activity].reverse().map((a, i) => (
                <li key={`${a.at}-${i}`} className="flex flex-col gap-0.5 rounded-lg bg-white/[0.03] px-3 py-2 text-sm sm:flex-row sm:gap-3">
                  <span className="shrink-0 font-mono text-xs text-slate-500 sm:pt-0.5">{fmtDate(a.at)}</span>
                  <span className="font-semibold text-slate-200">{a.action}</span>
                  {a.note && <span className="min-w-0 break-words text-slate-400">{a.note}</span>}
                </li>
              ))}
            </ol>
          </Section>
        </div>

        {/* F — Export */}
        <Section letter="F" title="Export">
          <div className="grid gap-3">
            <button className="btn-ghost justify-start py-3" onClick={() => { exportPdf(check, config?.model); toast('PDF report downloaded'); }}>
              <FileDown className="h-4 w-4 text-ai" /> Download report (PDF)
            </button>
            <button className="btn-ghost justify-start py-3" onClick={() => { exportJson(check); toast('JSON downloaded'); }}>
              <FileJson className="h-4 w-4 text-ai" /> Download JSON
            </button>
          </div>
          <div className="mt-6 grid gap-3 border-t border-line pt-6">
            <button className="btn-ghost justify-start" disabled={!canRerun} title={canRerun ? '' : 'Document images are not stored for this check'} onClick={() => setRerun(true)}>
              <RotateCcw className="h-4 w-4" /> Re-run check
            </button>
            <button className="btn-ghost justify-start" onClick={() => navigate('/check')}><Plus className="h-4 w-4" /> New check</button>
            <button className="btn-ghost justify-start" onClick={() => navigate('/history')}><ArrowLeft className="h-4 w-4" /> Back to history</button>
          </div>
        </Section>
      </div>

      <FixRequestModal
        open={fixOpen}
        onClose={() => setFixOpen(false)}
        check={check}
        onSent={async (text) => {
          const subject = text.split('\n').find((l) => l.trim()) || 'Fix request';
          await record({ decision: 'Fix requested', fixMessage: { text, sentAt: new Date().toISOString() } }, 'Fix request sent to importer', subject.slice(0, 140));
          setFixOpen(false);
          toast('Fix request marked as sent');
        }}
        onDraft={(text) => setCheck((c) => ({ ...c, fixDraft: text }))}
      />
      <HoldModal
        open={holdOpen}
        onClose={() => setHoldOpen(false)}
        onConfirm={async (reason) => {
          await record({ decision: 'Held', holdReason: reason }, 'Held for inspection', reason);
          setHoldOpen(false);
          toast('Shipment held for inspection', 'bad');
        }}
      />
    </div>
  );
}

function DocumentPane({ docKey, doc, data, meta, rowsByField, highlight }) {
  const provider = useConfig().config?.provider || 'AI';
  const [page, setPage] = useState(0);
  useEffect(() => {
    setPage(0);
  }, [docKey]);
  const typeMismatch = data?.document_type && !EXPECTED_TYPE[docKey].test(data.document_type);
  const conf = data?.confidence;
  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="lg:col-span-3">
        {doc?.pages?.length ? (
          <>
            <div className="max-h-[720px] overflow-auto rounded-xl border border-line bg-white">
              <img src={doc.pages[page]} alt={`${doc.name} page ${page + 1}`} className="w-full" />
            </div>
            {doc.pages.length > 1 && (
              <div className="mt-2 flex gap-1">
                {doc.pages.map((_, i) => (
                  <button key={i} onClick={() => setPage(i)} className={`rounded-md px-2.5 py-1 text-xs font-semibold ${i === page ? 'bg-ai text-white' : 'bg-white/5 text-slate-400'}`}>Page {i + 1}</button>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="grid h-64 place-items-center rounded-xl border border-dashed border-line text-sm text-slate-500">Preview not stored for this check</div>
        )}
        <p className="mt-2 truncate text-xs text-slate-500">{doc?.name}</p>
      </div>
      <div className="lg:col-span-2">
        <div className="rounded-xl border border-line bg-bg/50 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Extracted by {provider}</p>
            {meta?.attempts > 1 && <span className="text-[11px] text-warn">retried ×{meta.attempts - 1}</span>}
          </div>
          <p className="mt-2 text-sm text-slate-300">Detected type: <strong className="text-white">{data?.document_type || '—'}</strong></p>
          {typeMismatch && (
            <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-warn/10 px-2.5 py-1.5 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> This doesn’t look like the expected document type — check the upload slot.
            </p>
          )}
          <div className="mt-4">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">AI confidence</span>
              <span className="font-mono text-slate-200">{conf != null ? `${Math.round(conf * 100)}%` : '—'}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/5">
              <div className={`h-full rounded-full ${conf >= 0.8 ? 'bg-ok' : conf >= 0.5 ? 'bg-warn' : 'bg-bad'}`} style={{ width: `${Math.round((conf || 0) * 100)}%` }} />
            </div>
          </div>
          <ul className="mt-4 space-y-2">
            {VIEW_FIELDS.map((f) => {
              const row = rowsByField[f.key];
              const bad = flaggedOn(row, docKey);
              const hl = highlight === f.key;
              return (
                <li
                  key={f.key}
                  className={`rounded-lg border px-3 py-2 transition ${bad ? 'border-bad bg-bad/5' : 'border-line'} ${hl ? 'ring-2 ring-ai ring-offset-2 ring-offset-card' : ''}`}
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{f.label}</p>
                  <p className={`text-sm font-medium ${bad ? 'text-red-300' : 'text-slate-100'}`}>
                    {fmtVal(data?.[f.src], f.key, data?.currency)}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

function FixRequestModal({ open, onClose, check, onSent, onDraft }) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const draft = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await api.fixMessage({
        reference: check.reference,
        importer: check.importer,
        mismatches: check.comparison.mismatches.map(({ field, label, detail }) => ({ field, label, detail })),
      });
      setText(r.text);
      onDraft(r.text);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setCopied(false);
    const existing = check.fixDraft || check.fixMessage?.text;
    if (existing) setText(existing);
    else draft();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Fix request to importer"
      footer={
        <>
          <button className="btn-ghost" onClick={draft} disabled={loading}><RotateCcw className="h-4 w-4" /> Redraft</button>
          <button className="btn-ghost" onClick={copy} disabled={!text || loading}><Copy className="h-4 w-4" /> {copied ? 'Copied!' : 'Copy'}</button>
          <button
            className="btn-warn"
            disabled={!text.trim() || loading || saving}
            onClick={async () => { setSaving(true); try { await onSent(text); } finally { setSaving(false); } }}
          >
            <Send className="h-4 w-4" /> Mark as sent
          </button>
        </>
      }
    >
      <p className="mb-3 text-sm text-slate-400">Drafted by the AI model from the mismatches found. Edit freely before copying it into your email or portal.</p>
      {loading ? (
        <div className="flex h-64 items-center justify-center gap-2 rounded-xl border border-line text-sm text-slate-400"><Loader2 className="h-4 w-4 animate-spin text-ai" /> Drafting message…</div>
      ) : (
        <textarea className="input h-72 resize-y font-mono text-[13px] leading-relaxed" value={text} onChange={(e) => setText(e.target.value)} />
      )}
      {error && <p className="mt-2 text-sm text-red-300">Could not draft the message: {error}</p>}
    </Modal>
  );
}

function HoldModal({ open, onClose, onConfirm }) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) setReason(''); }, [open]);
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Hold for inspection"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-bad" disabled={!reason.trim() || saving} onClick={async () => { setSaving(true); try { await onConfirm(reason.trim()); } finally { setSaving(false); } }}>
            <ShieldAlert className="h-4 w-4" /> Hold shipment
          </button>
        </>
      }
    >
      <label className="label" htmlFor="reason">Reason (short)</label>
      <textarea id="reason" autoFocus className="input h-28" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Quantity on packing list exceeds invoice by 70 units — physical count required." />
      <p className="mt-1 text-right text-xs text-slate-500">{reason.length}/300</p>
    </Modal>
  );
}
