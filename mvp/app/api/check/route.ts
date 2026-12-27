import { NextResponse } from 'next/server';
import { EMPTY_ERROR, MAX_TOTAL_BYTES, SIZE_ERROR, TYPE_ERROR, sniffMime } from '@/lib/files';
import { LlmError, type LlmFile } from '@/lib/llm';
import { runCheck } from '@/lib/orchestrator';
import { DOC_LABELS, DOC_TYPES, documentSetSchema, languageSchema, type DocType, type DocumentSet, type StreamEvent } from '@/lib/schemas';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_BODY_BYTES = MAX_TOTAL_BYTES + 400 * 1024; // files plus the data of documents already read
const refuse = (error: string, status = 400): NextResponse => NextResponse.json({ error }, { status });

export async function POST(request: Request): Promise<Response> {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return refuse(SIZE_ERROR, 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return refuse('The files could not be received. Please try again.');
  }

  const files: Partial<Record<DocType, LlmFile>> = {};
  let total = 0;
  for (const type of DOC_TYPES) {
    const entry = form.get(type);
    if (entry === null) continue;
    if (typeof entry === 'string') return refuse(`${DOC_LABELS[type]}: ${TYPE_ERROR}`);
    total += entry.size;
    if (total > MAX_TOTAL_BYTES) return refuse(SIZE_ERROR, 413);
    if (entry.size === 0) return refuse(`${DOC_LABELS[type]}: ${EMPTY_ERROR}`);
    const data = new Uint8Array(await entry.arrayBuffer());
    const mimeType = sniffMime(data);
    if (!mimeType) return refuse(`${DOC_LABELS[type]}: ${TYPE_ERROR}`, 415);
    files[type] = { data, mimeType };
  }

  let known: DocumentSet = {};
  const knownText = form.get('known');
  if (typeof knownText === 'string') {
    try {
      known = documentSetSchema.parse(JSON.parse(knownText));
    } catch {
      return refuse('The earlier result could not be used. Please start a new check.');
    }
  }
  for (const type of ['invoice', 'packing'] as const) if (!files[type] && !known[type]) return refuse(`${DOC_LABELS[type]} is required.`);
  const language = languageSchema.catch('en').parse(form.get('language') ?? 'en');

  const cancel = new AbortController();
  request.signal.addEventListener('abort', () => cancel.abort(), { once: true });
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StreamEvent): void => {
        if (!cancel.signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      try {
        const output = await runCheck({ files, known, language, signal: cancel.signal, onStep: (step) => send({ type: 'step', step }) });
        send({ type: 'result', output });
      } catch (error) {
        // Only the kind of error is logged. Never document content.
        console.error('check failed:', error instanceof LlmError ? error.kind : 'unexpected');
        send({ type: 'error', message: error instanceof LlmError ? error.message : 'The check could not be finished. Please try again.' });
      }
      if (!cancel.signal.aborted) controller.close();
    },
    cancel: () => cancel.abort(),
  });
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' } });
}
