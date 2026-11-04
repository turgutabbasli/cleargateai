import { useRef, useState } from 'react';
import { UploadCloud, FileText, Trash2, Loader2, AlertCircle } from 'lucide-react';
import { ACCEPT, formatBytes } from '../lib/fileProcessing.js';

export default function UploadBox({ index, label, slot, onFile, onRemove }) {
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const { status, doc, error } = slot;

  const pick = (files) => {
    const f = files?.[0];
    if (f) onFile(f);
  };

  return (
    <div className="card flex flex-col p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-ai/15 text-xs font-bold text-blue-300">{index}</span>
        <h3 className="text-sm font-semibold text-white">{label}</h3>
      </div>

      {status === 'ready' && doc ? (
        <div className="flex flex-1 flex-col">
          <div className="relative overflow-hidden rounded-xl border border-line bg-white">
            <img src={doc.pages[0]} alt={`${label} preview`} className="h-56 w-full object-cover object-top" />
            {doc.pageCount > 1 && (
              <span className="absolute right-2 top-2 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white">
                {Math.min(doc.pageCount, doc.pages.length)} of {doc.pageCount} pages
              </span>
            )}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-slate-400" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-100" title={doc.name}>{doc.name}</p>
              <p className="text-xs text-slate-500">{formatBytes(doc.size)} · {doc.type === 'application/pdf' ? 'PDF' : doc.type.replace('image/', '').toUpperCase()}</p>
            </div>
            <button className="btn-ghost px-3 py-1.5 text-xs" onClick={onRemove}><Trash2 className="h-3.5 w-3.5" /> Remove</button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files); }}
          disabled={status === 'processing'}
          className={`flex h-[17.5rem] flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 text-center transition ${
            drag ? 'border-ai bg-ai/10' : error ? 'border-bad/50 bg-bad/5' : 'border-line hover:border-slate-500 hover:bg-white/[0.02]'
          }`}
        >
          {status === 'processing' ? (
            <>
              <Loader2 className="h-8 w-8 animate-spin text-ai" />
              <p className="mt-3 text-sm text-slate-300">Preparing preview…</p>
            </>
          ) : (
            <>
              <UploadCloud className="h-8 w-8 text-slate-400" />
              <p className="mt-3 text-sm font-medium text-slate-200">Drag & drop or click to upload</p>
              <p className="mt-1 text-xs text-slate-500">PDF, JPG or PNG · max 10 MB</p>
              {error && (
                <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-red-300"><AlertCircle className="h-3.5 w-3.5" /> {error}</p>
              )}
            </>
          )}
        </button>
      )}
      <input ref={input} type="file" accept={ACCEPT} className="hidden" onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
    </div>
  );
}
