'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { streamCheck } from '@/lib/client';
import { loadSaved, type SavedResult } from '@/lib/demo';
import { matchDocuments } from '@/lib/agents/matcher';
import { SAMPLES, type SampleId } from '@/lib/samples';
import { DOC_TYPES, type AgentStep, type CheckOutput, type DocType, type DocumentSet, type Language, type SupplierMessage } from '@/lib/schemas';
import { calculateRisk } from '@/lib/score';
import ResultScreen from './ResultScreen';
import UploadScreen from './UploadScreen';
import WorkingScreen from './WorkingScreen';

export type Files = Partial<Record<DocType, File>>;
export type SavedId = SampleId | 'a-corrected';
/** Set when any part of the result comes from data/demo. */
export interface SavedInfo { recordedAt: string; origin: SavedResult['origin']; partly: boolean }

export interface Result {
  key: number;
  name: string;
  sampleId: SampleId | null;
  files: Files;
  output: CheckOutput;
  messages: Partial<Record<Language, SupplierMessage>>;
  saved: SavedInfo | null;
  previousScore: number | null;
}

interface Run {
  name: string;
  sampleId: SampleId | null;
  /** Gives the files of the whole shipment for this run. Called again when the user tries again. */
  load: () => Promise<Files>;
  known: DocumentSet;
  savedId: SavedId | null;
  previousScore: number | null;
  /** Saved data this run builds on. */
  basedOn: SavedInfo | null;
}

type View = 'upload' | 'working' | 'result';
const SLOW_MS = 30_000;

async function sampleFile(name: string): Promise<File> {
  const response = await fetch(`/samples/${name}`).catch(() => null);
  if (!response?.ok) throw new Error('The example files could not be loaded. Please check the internet and try again.');
  return new File([await response.blob()], name, { type: 'application/pdf' });
}

export default function App({ demo }: { demo: boolean }) {
  const [view, setView] = useState<View>('upload');
  const [steps, setSteps] = useState<AgentStep[]>([]);
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [goodsValue, setGoodsValue] = useState('');
  /** Kept here so the chosen files are still there after a failed check. */
  const [chosen, setChosen] = useState<Files>({});
  const abort = useRef<AbortController | null>(null);
  const counter = useRef(0);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
  }, [view, result?.key]);

  const finish = useCallback((r: Run, files: Files, output: CheckOutput, saved: SavedInfo | null, messages?: SavedResult['messages']) => {
    counter.current += 1;
    setResult({
      key: counter.current, name: r.name, sampleId: r.sampleId, files, output, saved, previousScore: r.previousScore,
      messages: messages ?? (output.message ? { [output.message.language]: output.message } : {}),
    });
    setView('result');
  }, []);

  const showSaved = useCallback((r: Run) => {
    if (!r.savedId) return;
    abort.current?.abort();
    const { output, messages, recordedAt, origin } = loadSaved(r.savedId);
    finish(r, {}, output, { recordedAt, origin, partly: false }, messages);
  }, [finish]);

  const start = useCallback(async (r: Run) => {
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setRun(r); setSteps([]); setError(null); setSlow(false); setView('working');
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    try {
      const files = await r.load();
      const output = await streamCheck(
        files, r.known,
        (step) => { if (!controller.signal.aborted) setSteps((old) => [...old.filter((s) => s.id !== step.id), step].sort((a, b) => a.id - b.id)); },
        controller.signal,
      );
      if (!controller.signal.aborted) finish(r, files, output, r.basedOn && { ...r.basedOn, partly: true });
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'The check could not be finished. Please try again.');
    } finally {
      clearTimeout(timer);
    }
  }, [finish]);

  const checkOwn = (files: Files): void => void start({ name: 'Your shipment', sampleId: null, load: async () => files, known: {}, savedId: null, previousScore: null, basedOn: null });

  const checkSample = (id: SampleId): void => {
    const sample = SAMPLES[id];
    setGoodsValue(sample.goodsValueAzn === null ? '' : String(sample.goodsValueAzn));
    const load = async (): Promise<Files> =>
      Object.fromEntries(await Promise.all(DOC_TYPES.flatMap((d) => (sample.files[d] ? [sampleFile(sample.files[d]).then((f) => [d, f] as const)] : []))));
    const r: Run = { name: sample.name, sampleId: id, load, known: {}, savedId: id, previousScore: null, basedOn: null };
    if (demo) showSaved(r);
    else void start(r);
  };

  /** Replaces one document. The other documents keep the data that was already read. */
  const correct = (type: DocType, file: File | 'sample'): void => {
    if (!result) return;
    const { [type]: _replaced, ...known } = result.output.documents;
    const isSample = file === 'sample';
    const r: Run = {
      name: result.name, sampleId: result.sampleId, known,
      load: async () => ({ ...result.files, [type]: isSample ? await sampleFile(SAMPLES.a.corrected!.file) : file }), savedId: isSample ? 'a-corrected' : null,
      previousScore: calculateRisk(matchDocuments(result.output.documents).findings).score, basedOn: result.saved,
    };
    if (isSample && demo) showSaved(r);
    else void start(r);
  };

  const back = (): void => { abort.current?.abort(); setView(run?.previousScore !== null && result ? 'result' : 'upload'); };
  const reset = (): void => { abort.current?.abort(); setResult(null); setRun(null); setGoodsValue(''); setChosen({}); setView('upload'); };

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col px-4 sm:px-8">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-line py-5">
        <p className="font-head text-2xl font-bold">ClearGate<span className="text-teal">AI</span></p>
        <p className="text-muted">Catch the error before it costs you.</p>
      </header>
      <main className="flex-1 py-8 sm:py-10">
        {view === 'upload' && <UploadScreen demo={demo} files={chosen} onFiles={setChosen} goodsValue={goodsValue} onGoodsValue={setGoodsValue} onCheck={checkOwn} onSample={checkSample} />}
        {view === 'working' && run && (
          <WorkingScreen
            name={run.name} steps={steps} error={error} slow={slow} backLabel={run.previousScore !== null ? 'Back to the last result' : 'Back to documents'}
            onRetry={() => void start(run)}
            onBack={back} onSaved={run.savedId ? () => showSaved(run) : null}
          />
        )}
        {view === 'result' && result && (
          <ResultScreen key={result.key} result={result} demo={demo} goodsValue={goodsValue} onGoodsValue={setGoodsValue} onCorrect={correct} onReset={reset} />
        )}
      </main>
      <footer className="border-t border-line py-6 text-muted">ClearGateAI helps you check documents. It is not a customs broker and does not give legal advice.</footer>
    </div>
  );
}
