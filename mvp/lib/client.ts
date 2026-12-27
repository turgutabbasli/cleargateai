// Browser calls to our own API.
import { z } from 'zod';
import { agentStepSchema, checkOutputSchema, supplierMessageSchema, type AgentStep, type CheckOutput, type DocType, type DocumentSet, type Finding, type Language, type SupplierMessage } from './schemas';

const eventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('step'), step: agentStepSchema }),
  z.object({ type: z.literal('result'), output: checkOutputSchema }),
  z.object({ type: z.literal('error'), message: z.string() }),
]);
const OFFLINE = 'The connection was lost. Please check the internet and try again.';

async function errorText(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  const parsed = z.object({ error: z.string() }).safeParse(body);
  if (parsed.success) return parsed.data.error;
  return response.status === 413 ? 'The files are too large. Please use smaller files.' : 'The check could not be started. Please try again.';
}

export async function streamCheck(files: Partial<Record<DocType, File>>, known: DocumentSet, onStep: (s: AgentStep) => void, signal: AbortSignal): Promise<CheckOutput> {
  const form = new FormData();
  for (const [type, file] of Object.entries(files)) if (file) form.append(type, file);
  if (Object.keys(known).length) form.append('known', JSON.stringify(known));
  let response: Response;
  try {
    response = await fetch('/api/check', { method: 'POST', body: form, signal });
  } catch {
    throw new Error(OFFLINE);
  }
  if (!response.ok || !response.body) throw new Error(await errorText(response));

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read().catch(() => { throw new Error(OFFLINE); });
    buffer += value ?? '';
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = eventSchema.parse(JSON.parse(line));
      if (event.type === 'step') onStep(event.step);
      else if (event.type === 'error') throw new Error(event.message);
      else return event.output;
    }
    if (done) throw new Error('The check stopped before it was finished. Please try again.');
  }
}

export async function requestMessage(findings: Finding[], language: Language, invoiceNumber: string | null): Promise<SupplierMessage> {
  let response: Response;
  try {
    response = await fetch('/api/message', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ findings, language, invoiceNumber }) });
  } catch {
    throw new Error(OFFLINE);
  }
  if (!response.ok) throw new Error(await errorText(response));
  return supplierMessageSchema.parse(await response.json());
}
