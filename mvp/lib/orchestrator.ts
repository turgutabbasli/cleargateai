// Runs the four agents and records every real step.
import { challenge } from './agents/challenger';
import { writeSupplierMessage } from './agents/fixer';
import { supplierFindings } from './agents/fixer-rules';
import { matchDocuments, type MatcherResult } from './agents/matcher';
import { readDocument, rereadField } from './agents/reader';
import { LlmError, type LlmFile } from './llm';
import { fieldLabel, getField, withField } from './paths';
import { calculateRisk } from './score';
import {
  DOC_LABELS, DOC_TYPES, LINE_NUMBER_FIELDS, LINE_TEXT_FIELDS, NUMBER_FIELDS, TEXT_FIELDS,
  type AgentName, type AgentStep, type CheckOutput, type Concern, type DocType, type DocumentSet, type ExtractedDoc, type Language, type SupplierMessage,
} from './schemas';

const MAX_LOW_CONFIDENCE_REREADS = 4;

export interface CheckInput {
  files: Partial<Record<DocType, LlmFile>>;
  /** Documents that were already read and did not change. They are not read again. */
  known?: DocumentSet;
  language?: Language;
  signal?: AbortSignal;
  onStep?: (step: AgentStep) => void;
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
const reason = (error: unknown): string => (error instanceof LlmError ? error.message : 'Something went wrong.');

const countFields = (doc: ExtractedDoc): number =>
  [...TEXT_FIELDS, ...NUMBER_FIELDS].filter((n) => doc[n].value !== null).length +
  doc.lineItems.reduce((sum, l) => sum + [...LINE_TEXT_FIELDS, ...LINE_NUMBER_FIELDS].filter((n) => l[n].value !== null).length, 0);

const lowConfidenceFields = (m: MatcherResult): { document: DocType; path: string }[] =>
  m.findings.filter((f) => f.code === 'LOW_CONFIDENCE').map((f) => ({ document: f.values[0]!.document, path: f.field }));

export async function runCheck({ files, known = {}, language = 'en', signal, onStep = () => {} }: CheckInput): Promise<CheckOutput> {
  const steps: AgentStep[] = [];
  const notices: string[] = [];

  async function step<T>(agent: AgentName, doing: string, work: () => Promise<T> | T, done: (result: T) => string): Promise<T> {
    const start = performance.now();
    const index = steps.length;
    const save = (s: AgentStep): void => { steps[index] = s; onStep(s); };
    const base = { id: index + 1, agent, startedAt: new Date().toISOString() };
    save({ ...base, status: 'working', durationMs: null, summary: doing });
    try {
      const result = await work();
      save({ ...base, status: 'done', durationMs: Math.round(performance.now() - start), summary: done(result) });
      return result;
    } catch (error) {
      save({ ...base, status: 'failed', durationMs: Math.round(performance.now() - start), summary: reason(error) });
      throw error;
    }
  }

  const match = (set: DocumentSet): Promise<MatcherResult> =>
    step('Matcher', 'Comparing the documents', () => matchDocuments(set), (m) => {
      const fields = m.comparison.filter((r) => r.status !== 'not_compared').length;
      return `Compared ${plural(fields, 'field')}, ${m.findings.length ? `found ${plural(m.findings.length, 'problem')}, score ${calculateRisk(m.findings).score}` : 'found no problems'}`;
    });

  // 1. Read all new documents in parallel.
  const toRead = DOC_TYPES.filter((d) => files[d] && !known[d]);
  const kept = DOC_TYPES.filter((d) => known[d]);
  let documents: DocumentSet = { ...known };
  if (toRead.length) {
    const read = await step(
      'Reader',
      `Reading ${plural(toRead.length, 'document')}`,
      () => Promise.all(toRead.map(async (d) => [d, await readDocument(files[d] as LlmFile, d, signal)] as const)),
      (r) => `Read ${plural(r.length, 'document')}, ${plural(r.reduce((n, [, doc]) => n + countFields(doc), 0), 'field')}${kept.length ? `. Kept ${kept.length} already read` : ''}`,
    );
    documents = { ...documents, ...Object.fromEntries(read) };
  }

  const reread = async (targets: { document: DocType; path: string }[]): Promise<string[]> => {
    const results = await Promise.all(targets.map(async (t) => ({ ...t, field: await rereadField(files[t.document] as LlmFile, t.document, documents[t.document] as ExtractedDoc, t.path, signal) })));
    const changed: string[] = [];
    for (const { document, path, field } of results) {
      const old = getField(documents[document] as ExtractedDoc, path);
      if (field.value === null) continue; // the second reading found nothing, keep the first one
      if (old?.value !== field.value) changed.push(`${document}.${path}`);
      documents = { ...documents, [document]: withField(documents[document] as ExtractedDoc, path, field) };
    }
    return changed;
  };
  const changedText = (count: number, changed: string[]): string => `Read ${plural(count, 'value')} again, ${changed.length ? `${changed.length} changed` : 'no change'}`;

  // 2. Read unclear values that the Matcher uses once more.
  const unclear = lowConfidenceFields(matchDocuments(documents)).filter((t) => files[t.document]).slice(0, MAX_LOW_CONFIDENCE_REREADS);
  if (unclear.length) {
    try {
      await step('Reader', `Reading ${plural(unclear.length, 'unclear value')} again`, () => reread(unclear), (c) => changedText(unclear.length, c));
    } catch (error) {
      if (error instanceof LlmError && error.kind === 'cancelled') throw error;
      notices.push('Some unclear values could not be read a second time. They are marked in the result.');
    }
  }

  // 3. Match.
  let matched = await match(documents);

  // 4. Challenge, with at most one extra reading.
  let concerns: Concern[] = [];
  try {
    const result = await step(
      'Challenger', 'Looking for weak points', () => challenge(documents, matched.findings, signal),
      (r) => `${r.concerns.length ? `Raised ${plural(r.concerns.length, 'question')}` : 'No extra questions'}${r.reread ? '. Asked for one more reading' : ''}`,
    );
    concerns = result.concerns;
    const target = result.reread;
    if (target && files[target.document]) {
      const label = `${fieldLabel(target.path)} on the ${DOC_LABELS[target.document].toLowerCase()}`;
      const changed = await step('Reader', `Reading the ${label} again`, () => reread([target]), (c) => changedText(1, c));
      if (changed.length) concerns = concerns.filter((c) => !changed.includes(c.field));
      matched = await match(documents);
    }
  } catch (error) {
    if (error instanceof LlmError && error.kind === 'cancelled') throw error;
    notices.push('The Challenger could not finish, so there may be no inspector questions. The comparison of your documents is complete.');
  }

  // 6. Write the supplier message. (5, the score, is a pure function of the findings.)
  let message: SupplierMessage | null = null;
  if (supplierFindings(matched.findings).length) {
    try {
      message = await step(
        'Fixer', 'Writing the message to the supplier',
        () => writeSupplierMessage(matched.findings, language, documents.invoice?.documentNumber.value ?? null, signal),
        () => `Wrote a draft about ${plural(supplierFindings(matched.findings).length, 'problem')}`,
      );
    } catch (error) {
      if (error instanceof LlmError && error.kind === 'cancelled') throw error;
      notices.push('The Fixer could not write the supplier message. The comparison of your documents is complete. You can try the message again below.');
    }
  }

  return { documents, concerns, message, steps, notices };
}
