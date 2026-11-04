import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Circle, Loader2, XCircle, RotateCcw, ArrowLeft } from 'lucide-react';
import { STEPS, createRunState, runPipeline, buildCheck } from '../lib/pipeline.js';
import { saveCheck } from '../lib/storage.js';
import { fmtSec } from '../lib/format.js';

const LABELS = {
  invoice: '① Reading Commercial Invoice…',
  packing: '② Reading Packing List…',
  origin: '③ Reading Certificate of Origin…',
  compare: '④ Comparing documents…',
  explain: '⑤ Writing explanation…',
};

function useNow(active) {
  const [now, setNow] = useState(performance.now());
  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(t);
  }, [active]);
  return now;
}

/** Runs the pipeline with a live step tracker, saves the check, then calls onDone(check). */
export default function ProcessingView({ id, docs, reference, importer, previous, onDone, onCancel }) {
  const [run, setRun] = useState(createRunState);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const startedAt = useRef({});
  const started = useRef(false);
  const now = useNow(busy);

  const go = async (from) => {
    setBusy(true);
    setError(null);
    let final;
    try {
      final = await runPipeline({
        docs,
        reference,
        state: from,
        onUpdate: (s) => {
          for (const st of STEPS) if (s.status[st.key] === 'running' && !startedAt.current[st.key]) startedAt.current[st.key] = performance.now();
          setRun(s);
        },
      });
    } catch (e) {
      if (e.state) setRun(e.state);
      for (const st of STEPS) if (e.state?.status[st.key] === 'failed') delete startedAt.current[st.key];
      setError({ step: e.state?.error?.step, message: e.message });
      setBusy(false);
      return;
    }
    try {
      const check = buildCheck({ id, reference, importer, docs, state: final, previous });
      await saveCheck(check);
      setBusy(false);
      onDone(check);
    } catch (e) {
      setError({ step: 'save', message: `Saving the check failed: ${e.message}` });
      setBusy(false);
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    go(createRunState());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const failedLabel = error?.step === 'save' ? 'Saving results' : LABELS[error?.step]?.replace(/^.\s|…$/g, '');

  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:py-16">
      <div className="card p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-ai">Processing {reference}</p>
        <h2 className="mt-1 text-2xl font-bold text-white">{error ? 'Check stopped' : busy ? 'Checking your documents' : 'Done'}</h2>
        <ol className="mt-6 space-y-2">
          {STEPS.map((st) => {
            const status = run.status[st.key];
            const ms = status === 'running' ? Math.max(0, now - (startedAt.current[st.key] || now)) : run.times[st.key];
            return (
              <li
                key={st.key}
                className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition ${
                  status === 'done' ? 'border-ok/30 bg-ok/5' : status === 'failed' ? 'border-bad/40 bg-bad/10' : status === 'running' ? 'border-ai/40 bg-ai/5' : 'border-line'
                }`}
              >
                {status === 'done' ? <CheckCircle2 className="h-5 w-5 shrink-0 text-ok" />
                  : status === 'failed' ? <XCircle className="h-5 w-5 shrink-0 text-bad" />
                  : status === 'running' ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-ai" />
                  : <Circle className="h-5 w-5 shrink-0 text-slate-600" />}
                <span className={`flex-1 text-sm font-medium ${status ? 'text-slate-100' : 'text-slate-500'}`}>{LABELS[st.key]}</span>
                <span className={`font-mono text-xs tabular-nums ${status === 'done' ? 'text-ok' : 'text-slate-400'}`}>
                  {status ? fmtSec(ms) : ''}
                </span>
              </li>
            );
          })}
        </ol>
        <div className="mt-4 flex justify-between text-xs text-slate-500">
          <span>Total</span>
          <span className="font-mono tabular-nums">
            {fmtSec(STEPS.reduce((sum, st) => sum + (run.status[st.key] === 'running' ? Math.max(0, now - (startedAt.current[st.key] || now)) : run.times[st.key] || 0), 0))}
          </span>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-bad/40 bg-bad/10 p-4">
            <p className="text-sm font-semibold text-red-300">Failed at: {failedLabel || 'unknown step'}</p>
            <p className="mt-1 break-words text-sm text-red-200/80">{error.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn-bad" onClick={() => go(run)}><RotateCcw className="h-4 w-4" /> Retry</button>
              {onCancel && <button className="btn-ghost" onClick={onCancel}><ArrowLeft className="h-4 w-4" /> Back</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
