'use client';

import { useState, type DragEvent } from 'react';
import { ACCEPT, EMPTY_ERROR, MAX_TOTAL_BYTES, SIZE_ERROR, TYPE_ERROR } from '@/lib/files';
import { SAMPLES, SAMPLE_IDS, type SampleId } from '@/lib/samples';
import { DOC_LABELS, DOC_TYPES, type DocType } from '@/lib/schemas';
import type { Files } from './App';

const REQUIRED: Record<DocType, boolean> = { invoice: true, packing: true, certificate: false };
const HELP: Record<DocType, string> = {
  invoice: 'What you buy, how much and at what price',
  packing: 'How the goods are packed, with weights',
  certificate: 'The country where the goods were made',
};
const size = (bytes: number): string => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

export function fileProblem(file: File): string | null {
  if (!/\.(pdf|jpe?g|png)$/i.test(file.name)) return TYPE_ERROR;
  if (file.size === 0) return EMPTY_ERROR;
  if (file.size > MAX_TOTAL_BYTES) return 'This file is larger than 4 MB. Please use a smaller file.';
  return null;
}

interface Props {
  demo: boolean;
  files: Files;
  onFiles: (update: (old: Files) => Files) => void;
  goodsValue: string;
  onGoodsValue: (v: string) => void;
  onCheck: (files: Files) => void;
  onSample: (id: SampleId) => void;
}

export default function UploadScreen({ demo, files, onFiles, goodsValue, onGoodsValue, onCheck, onSample }: Props) {
  const [errors, setErrors] = useState<Partial<Record<DocType, string>>>({});
  const total = Object.values(files).reduce((n, f) => n + (f?.size ?? 0), 0);
  const tooLarge = total > MAX_TOTAL_BYTES;
  const missing = DOC_TYPES.filter((d) => REQUIRED[d] && !files[d]).map((d) => DOC_LABELS[d].toLowerCase());

  const choose = (type: DocType, file: File | undefined): void => {
    if (!file) return;
    const problem = fileProblem(file);
    setErrors((e) => ({ ...e, [type]: problem ?? undefined }));
    onFiles((f) => ({ ...f, [type]: problem ? undefined : file }));
  };
  const drop = (type: DocType) => (e: DragEvent): void => { e.preventDefault(); choose(type, e.dataTransfer.files[0]); };

  return (
    <div className="space-y-12">
      <section>
        <h1 tabIndex={-1} className="text-3xl sm:text-4xl">Check your import documents before the goods are shipped</h1>
        <p className="mt-3 max-w-3xl text-lg text-muted">Add your documents. ClearGateAI compares them, shows what does not agree, and prepares a message to your supplier.</p>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {DOC_TYPES.map((type) => {
            const file = files[type];
            return (
              <div key={type} onDragOver={(e) => e.preventDefault()} onDrop={drop(type)} className="flex flex-col rounded-xl border border-line bg-panel p-5">
                <h2 className="text-xl">{DOC_LABELS[type]}</h2>
                <p className={REQUIRED[type] ? 'text-teal' : 'text-muted'}>{REQUIRED[type] ? 'Required' : 'Optional'}</p>
                <p className="mt-2 flex-1 text-muted">{HELP[type]}</p>
                {file && <p className="mt-4 break-all rounded-lg border border-teal px-3 py-2">{file.name} <span className="whitespace-nowrap text-muted">({size(file.size)})</span></p>}
                {errors[type] && <p role="alert" className="mt-4 rounded-lg border border-amber px-3 py-2 text-amber">{errors[type]}</p>}
                <div className="mt-4 flex flex-wrap gap-2">
                  <label className="btn-plain has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-amber">
                    <input type="file" accept={ACCEPT} className="sr-only" aria-label={`${file ? 'Change' : 'Choose'} file: ${DOC_LABELS[type]}`}
                      onChange={(e) => { choose(type, e.target.files?.[0]); e.target.value = ''; }} />
                    {file ? 'Change file' : 'Choose file'}
                  </label>
                  {file && <button type="button" className="btn-plain" aria-label={`Remove ${DOC_LABELS[type]}`} onClick={() => onFiles((f) => ({ ...f, [type]: undefined }))}>Remove</button>}
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-muted">PDF, JPG or PNG. At most 4 MB for all files together. Files are sent to an AI service for reading. Use sample documents in this test version.</p>

        <div className="mt-8 grid items-end gap-6 md:grid-cols-2">
          <div>
            <label htmlFor="goods-value" className="mb-2 block font-semibold">Goods value in AZN <span className="font-normal text-muted">(optional)</span></label>
            <input id="goods-value" inputMode="decimal" autoComplete="off" className="field" placeholder="For example 20,000" value={goodsValue} onChange={(e) => onGoodsValue(e.target.value)} />
          </div>
          <div>
            <button type="button" className="btn-main w-full text-lg" disabled={missing.length > 0 || tooLarge} onClick={() => onCheck(Object.fromEntries(Object.entries(files).filter(([, f]) => f)))}>Check documents</button>
          </div>
        </div>
        <p aria-live="polite" className={`mt-3 ${tooLarge ? 'text-amber' : 'text-muted'}`}>{tooLarge ? SIZE_ERROR : missing.length ? `Still needed: ${missing.join(' and ')}.` : 'Ready to check.'}</p>
      </section>

      <section aria-labelledby="examples">
        <h2 id="examples" className="text-2xl">Try an example</h2>
        {demo && <p className="mt-2 font-semibold text-amber">Saved results are on. Examples show results that were saved earlier, not a live check.</p>}
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {SAMPLE_IDS.map((id) => {
            const s = SAMPLES[id];
            return (
              <div key={id} className="flex flex-col rounded-xl border border-line p-5">
                <h3 className="text-xl">{s.name}</h3>
                <p className="mt-1">{s.goods}</p>
                <p className="mt-1 flex-1 text-muted">{s.hint}</p>
                <p className="mt-3 flex flex-wrap gap-x-4 text-muted">
                  {DOC_TYPES.map((d) => s.files[d] && <a key={d} className="underline underline-offset-4 hover:text-ink" href={`/samples/${s.files[d]}`} target="_blank" rel="noreferrer">{DOC_LABELS[d]}</a>)}
                </p>
                <button type="button" className="btn-plain mt-4" onClick={() => onSample(id)}>{demo ? 'Show' : 'Check'} {s.name}</button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
