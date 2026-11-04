import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Play, FlaskConical, Loader2, AlertTriangle } from 'lucide-react';
import UploadBox from '../components/UploadBox.jsx';
import ProcessingView from '../components/ProcessingView.jsx';
import { PageHeader } from '../components/ui.jsx';
import { useConfig } from '../components/ConfigContext.jsx';
import { DOCS } from '../lib/compare.js';
import { processFile, validateFile } from '../lib/fileProcessing.js';
import { SAMPLES } from '../lib/samples.js';
import { renderShipmentDocs } from '../lib/sampleDocs.js';
import { newId, nextReference } from '../lib/storage.js';

const empty = () => ({ status: 'idle', doc: null, error: null });
const TONE = { ok: 'border-ok/40 text-ok', warn: 'border-warn/40 text-warn', bad: 'border-bad/40 text-bad' };

export default function NewCheck() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { config } = useConfig();
  const [reference, setReference] = useState('');
  const [importer, setImporter] = useState('');
  const [slots, setSlots] = useState({ invoice: empty(), packing: empty(), origin: empty() });
  const [loadingSample, setLoadingSample] = useState(null);
  const [activeSample, setActiveSample] = useState(null);
  const [run, setRun] = useState(null);
  const refEdited = useRef(false);

  useEffect(() => {
    nextReference().then((r) => { if (!refEdited.current) setReference(r); });
  }, []);

  const setSlot = (key, val) => setSlots((s) => ({ ...s, [key]: val }));

  const handleFile = async (key, file) => {
    const err = validateFile(file);
    if (err) return setSlot(key, { ...empty(), error: err });
    setActiveSample(null);
    setSlot(key, { status: 'processing', doc: null, error: null });
    try {
      setSlot(key, { status: 'ready', doc: await processFile(file), error: null });
    } catch (e) {
      setSlot(key, { ...empty(), error: e.message });
    }
  };

  const loadSample = async (sample) => {
    setLoadingSample(sample.key);
    try {
      const files = await renderShipmentDocs(sample);
      const processed = await Promise.all(DOCS.map((d) => processFile(files[d.key])));
      setSlots(Object.fromEntries(DOCS.map((d, i) => [d.key, { status: 'ready', doc: processed[i], error: null }])));
      setActiveSample(sample.key);
      if (!importer) setImporter(sample.buyer.name);
    } finally {
      setLoadingSample(null);
    }
  };

  // /check?sample=1 (or 2, 3) preloads a sample shipment.
  useEffect(() => {
    const n = Number(params.get('sample'));
    if (n >= 1 && n <= SAMPLES.length) {
      loadSample(SAMPLES[n - 1]);
      setParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ready = DOCS.every((d) => slots[d.key].status === 'ready');
  const canRun = ready && reference.trim();

  if (run) {
    return (
      <ProcessingView
        {...run}
        onDone={(check) => navigate(`/results/${check.id}`)}
        onCancel={() => setRun(null)}
      />
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
      <PageHeader title="New check" subtitle="Upload the three documents for one shipment. ClearGateAI reads each one with an AI vision model and cross-checks the fields." />

      {config && !config.configured && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warn/40 bg-warn/10 p-4 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>AI_API_KEY is not set on the server, so the AI steps will fail. Add it to the server environment (or <code className="font-mono">.env</code> locally) and restart.</span>
        </div>
      )}

      <div className="card mb-6 grid gap-4 p-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="ref">Shipment reference</label>
          <input id="ref" className="input font-mono" value={reference} onChange={(e) => { refEdited.current = true; setReference(e.target.value); }} placeholder="SHP-2026-0001" />
        </div>
        <div>
          <label className="label" htmlFor="imp">Importer name <span className="normal-case text-slate-500">(optional)</span></label>
          <input id="imp" className="input" value={importer} onChange={(e) => setImporter(e.target.value)} placeholder="e.g. Gulf Horology Trading LLC" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {DOCS.map((d, i) => (
          <UploadBox
            key={d.key}
            index={i + 1}
            label={d.label}
            slot={slots[d.key]}
            onFile={(f) => handleFile(d.key, f)}
            onRemove={() => { setActiveSample(null); setSlot(d.key, empty()); }}
          />
        ))}
      </div>

      <div className="mt-10">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white"><FlaskConical className="h-5 w-5 text-ai" /> Or use a sample shipment</h2>
        <p className="mt-1 text-sm text-slate-400">Generates three realistic documents (fictional companies) and loads them into the boxes above.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {SAMPLES.map((s) => (
            <button
              key={s.key}
              onClick={() => loadSample(s)}
              disabled={Boolean(loadingSample)}
              className={`card p-5 text-left transition hover:border-slate-500 disabled:opacity-60 ${activeSample === s.key ? 'ring-2 ring-ai' : ''}`}
            >
              <div className="flex items-center justify-between">
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${TONE[s.tone]}`}>{s.name}</span>
                {loadingSample === s.key && <Loader2 className="h-4 w-4 animate-spin text-ai" />}
                {activeSample === s.key && <span className="text-xs font-semibold text-ai">Loaded</span>}
              </div>
              <p className="mt-3 text-sm text-slate-300">{s.blurb}</p>
              <p className="mt-2 text-xs text-slate-500">{s.item}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="sticky bottom-0 z-10 -mx-4 mt-10 border-t border-line bg-bg/90 px-4 py-4 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border">
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-sm text-slate-400">
            {ready ? 'All 3 documents ready.' : `${DOCS.filter((d) => slots[d.key].status === 'ready').length}/3 documents uploaded.`}
          </p>
          <button
            className="btn-primary w-full px-6 sm:w-auto"
            disabled={!canRun}
            onClick={() => setRun({
              id: newId(),
              reference: reference.trim(),
              importer: importer.trim(),
              docs: Object.fromEntries(DOCS.map((d) => [d.key, slots[d.key].doc])),
            })}
          >
            <Play className="h-4 w-4" /> Run check
          </button>
        </div>
      </div>
    </div>
  );
}
