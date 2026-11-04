import { useEffect, useRef, useState } from 'react';
import { Play, Square, CheckCircle2, XCircle, Loader2, FlaskConical, AlertTriangle, Eye } from 'lucide-react';
import { PageHeader, Modal } from '../components/ui.jsx';
import { useConfig } from '../components/ConfigContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { TEST_SET, ERROR_LABELS } from '../lib/samples.js';
import { renderShipmentDocs } from '../lib/sampleDocs.js';
import { processFile } from '../lib/fileProcessing.js';
import { DOCS, RULES } from '../lib/compare.js';
import { createRunState, runPipeline, totalMs } from '../lib/pipeline.js';
import { getLatestTestRun, saveTestRun } from '../lib/storage.js';
import { fmtDate, fmtSec } from '../lib/format.js';

function summarize(results) {
  const planted = results.filter((r) => r.planted);
  const clean = results.filter((r) => !r.planted);
  const ok = results.filter((r) => !r.error);
  return {
    found: planted.filter((r) => r.detected).length,
    plantedTotal: planted.length,
    falseAlarms: ok.reduce((s, r) => s + r.falseAlarms.length, 0),
    cleanPassed: clean.filter((r) => !r.error && r.flags.length === 0).length,
    cleanTotal: clean.length,
    failed: results.filter((r) => r.error).length,
    avgMs: ok.length ? ok.reduce((s, r) => s + r.ms, 0) / ok.length : null,
  };
}

export default function Tests() {
  const { config } = useConfig();
  const toast = useToast();
  const [latest, setLatest] = useState(undefined);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ done: 0, current: null, results: [] });
  const [preview, setPreview] = useState(null);
  const stop = useRef(false);

  useEffect(() => {
    getLatestTestRun().then(setLatest).catch(() => setLatest(null));
  }, []);

  const runAll = async () => {
    stop.current = false;
    setRunning(true);
    const results = [];
    setProgress({ done: 0, current: TEST_SET[0].name, results: [] });
    for (let i = 0; i < TEST_SET.length; i++) {
      if (stop.current) break;
      const s = TEST_SET[i];
      setProgress({ done: i, current: s.name, results: [...results] });
      const t0 = performance.now();
      try {
        const files = await renderShipmentDocs(s);
        const processed = await Promise.all(DOCS.map((d) => processFile(files[d.key])));
        const docs = Object.fromEntries(DOCS.map((d, j) => [d.key, processed[j]]));
        const state = await runPipeline({ docs, reference: `TEST-${s.key}`, state: createRunState() });
        const flags = state.comparison.mismatches.map((m) => m.rule);
        results.push({
          key: s.key,
          name: s.name,
          planted: s.planted,
          plantedNote: s.plantedNote,
          flags,
          detected: s.planted ? flags.includes(s.planted) : null,
          falseAlarms: flags.filter((f) => f !== s.planted),
          score: state.comparison.risk.score,
          recommend: state.ai.recommend,
          ms: Math.round(totalMs(state)),
          error: null,
        });
      } catch (e) {
        results.push({
          key: s.key, name: s.name, planted: s.planted, plantedNote: s.plantedNote, flags: [], detected: s.planted ? false : null,
          falseAlarms: [], score: null, recommend: null, ms: Math.round(performance.now() - t0), error: e.message,
        });
      }
    }
    setProgress({ done: results.length, current: null, results: [...results] });
    setRunning(false);
    if (stop.current) {
      toast('Test run stopped — partial results were not saved', 'info');
      return;
    }
    const run = { id: `run_${Date.now()}`, runAt: new Date().toISOString(), model: config?.model || null, results, summary: summarize(results) };
    try {
      await saveTestRun(run);
      setLatest(run);
      toast('Test run saved');
    } catch (e) {
      toast(`Could not save test run: ${e.message}`, 'bad');
      setLatest(run);
    }
  };

  const shown = running || (progress.results.length && !latest) ? { results: progress.results, summary: summarize(progress.results) } : latest;
  const pct = Math.round((progress.done / TEST_SET.length) * 100);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      <PageHeader
        title="Test results"
        subtitle="We test ClearGateAI on synthetic shipments with known, deliberately planted errors."
      >
        {running ? (
          <button className="btn-ghost" onClick={() => { stop.current = true; }}><Square className="h-4 w-4" /> Stop after current</button>
        ) : (
          <button className="btn-primary" onClick={runAll}><Play className="h-4 w-4" /> Run test set</button>
        )}
      </PageHeader>

      {config && !config.configured && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warn/40 bg-warn/10 p-4 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> AI_API_KEY is not set on the server, so every test shipment will fail at the reading step.
        </div>
      )}

      <div className="card mb-6 p-5">
        <h2 className="font-semibold text-white">The test set — {TEST_SET.length} shipments</h2>
        <p className="mt-1 text-sm text-slate-400">
          {TEST_SET.filter((t) => t.planted).length} shipments with exactly one planted error each (quantity, weight, value, origin, missing stamp — two of each) and {TEST_SET.filter((t) => !t.planted).length} clean shipments.
          Every shipment is rendered into three document images and run through the real pipeline: AI vision extraction → rules → AI explanation.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {TEST_SET.map((t) => (
            <button key={t.key} onClick={() => setPreview(t)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-xs text-slate-300 hover:border-slate-500">
              <Eye className="h-3 w-3" /> {t.name} · <span className={t.planted ? 'text-warn' : 'text-ok'}>{t.planted ? ERROR_LABELS[t.planted] : 'clean'}</span>
            </button>
          ))}
        </div>
      </div>

      {running && (
        <div className="card mb-6 p-5">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-slate-200"><Loader2 className="h-4 w-4 animate-spin text-ai" /> Running {progress.current}…</span>
            <span className="font-mono text-slate-400">{progress.done}/{TEST_SET.length}</span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/5">
            <div className="h-full rounded-full bg-ai transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {latest === undefined ? (
        <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-ai" /></div>
      ) : !shown ? (
        <div className="card flex flex-col items-center px-6 py-14 text-center">
          <FlaskConical className="h-8 w-8 text-slate-500" />
          <h3 className="mt-3 text-lg font-semibold text-white">No test run yet</h3>
          <p className="mt-1 max-w-sm text-sm text-slate-400">Press “Run test set” to measure detection on all {TEST_SET.length} shipments. Results are saved with the date.</p>
        </div>
      ) : (
        <>
          {!running && latest && (
            <p className="mb-3 text-sm text-slate-500">Latest run: {fmtDate(latest.runAt)}{latest.model ? ` · ${latest.model}` : ''}</p>
          )}
          {shown.results.length > 0 && (
            <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Planted errors found" value={`${shown.summary.found}/${shown.summary.plantedTotal}`} tone="text-ok" />
              <Stat label="False alarms" value={shown.summary.falseAlarms} tone={shown.summary.falseAlarms ? 'text-warn' : 'text-ok'} />
              <Stat label="Clean shipments passed" value={`${shown.summary.cleanPassed}/${shown.summary.cleanTotal}`} tone="text-ai" />
              <Stat label="Avg time per shipment" value={shown.summary.avgMs == null ? '—' : fmtSec(shown.summary.avgMs)} tone="text-slate-200" />
            </div>
          )}
          {shown.summary.failed > 0 && (
            <p className="mb-4 text-sm text-red-300">{shown.summary.failed} shipment(s) failed to run and are counted as not detected.</p>
          )}
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3 font-semibold">Shipment</th>
                  <th className="px-4 py-3 font-semibold">Planted error</th>
                  <th className="px-4 py-3 font-semibold">Detected?</th>
                  <th className="px-4 py-3 font-semibold">False alarms</th>
                  <th className="px-4 py-3 text-right font-semibold">Risk</th>
                  <th className="px-4 py-3 text-right font-semibold">Time</th>
                </tr>
              </thead>
              <tbody>
                {shown.results.map((r) => (
                  <tr key={r.key} className="border-b border-line/60 last:border-0">
                    <td className="px-4 py-3 font-medium text-white">{r.name}</td>
                    <td className="px-4 py-3">
                      <span className="text-slate-200">{r.planted ? ERROR_LABELS[r.planted] : 'None (clean)'}</span>
                      <p className="text-xs text-slate-500">{r.plantedNote}</p>
                    </td>
                    <td className="px-4 py-3">
                      {r.error ? (
                        <span className="text-xs text-red-300" title={r.error}>Run failed: {r.error.slice(0, 60)}</span>
                      ) : r.planted ? (
                        r.detected ? <CheckCircle2 className="h-5 w-5 text-ok" aria-label="detected" /> : <XCircle className="h-5 w-5 text-bad" aria-label="missed" />
                      ) : (
                        <span className="text-slate-500">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {r.error ? '—' : r.falseAlarms.length === 0 ? <span className="text-slate-400">0</span> : (
                        <span className="text-warn">{r.falseAlarms.length} · {r.falseAlarms.map((f) => RULES[f].label).join(', ')}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-300">{r.score ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-400">{fmtSec(r.ms)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <TestPreview shipment={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

function Stat({ label, value, tone }) {
  return (
    <div className="card p-5">
      <p className={`text-2xl font-bold tabular-nums ${tone}`}>{value}</p>
      <p className="mt-1 text-xs text-slate-500">{label}</p>
    </div>
  );
}

function TestPreview({ shipment, onClose }) {
  const [urls, setUrls] = useState(null);
  useEffect(() => {
    if (!shipment) return undefined;
    let made = [];
    setUrls(null);
    renderShipmentDocs(shipment).then((files) => {
      made = DOCS.map((d) => URL.createObjectURL(files[d.key]));
      setUrls(made);
    });
    return () => made.forEach((u) => URL.revokeObjectURL(u));
  }, [shipment]);
  return (
    <Modal open={Boolean(shipment)} onClose={onClose} wide title={shipment ? `${shipment.name} — ${shipment.plantedNote}` : ''}>
      {!urls ? (
        <div className="flex h-48 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-ai" /></div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {DOCS.map((d, i) => (
            <a key={d.key} href={urls[i]} target="_blank" rel="noreferrer" className="block">
              <img src={urls[i]} alt={d.label} className="rounded-lg border border-line bg-white" />
              <p className="mt-1 text-center text-[11px] text-slate-400">{d.short}</p>
            </a>
          ))}
        </div>
      )}
    </Modal>
  );
}
