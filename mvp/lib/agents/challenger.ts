// AGENT 3: CHALLENGER. Uses AI. Its concerns never change the risk score.
import { z } from 'zod';
import { generateJson } from '../llm';
import { getField, splitDocPath } from '../paths';
import { DOC_TYPES, type Concern, type DocType, type DocumentSet, type ExtractedDoc, type Finding } from '../schemas';

const answerSchema = z.object({
  concerns: z.array(z.object({ title: z.string(), reason: z.string(), field: z.string(), severity: z.enum(['medium', 'low']) })),
  reread: z.object({ field: z.string(), reason: z.string() }).nullable(),
});

const SYSTEM = `You are the Challenger. You think like a customs inspector and look for weak points that simple rules cannot see, before the goods are shipped.
Look for: vague goods descriptions, goods that could fit two HS headings, an unusual unit price compared with the other items in the same shipment, a description that does not seem to fit its HS code.
You receive extracted data and the problems that fixed rules already found.
Rules:
- Give 0 to 3 concerns. Give none if the documents look clear. Do not invent weak points.
- field is the exact path of the value you mean, for example "invoice.lineItems[0].description". The value must be in the data and must not be null.
- Do not repeat a problem from "alreadyFound".
- Never say that an HS code is correct, incorrect, right or wrong. You may only say that it is unclear and that the user should ask a specialist.
- Never mention laws, articles, fines, penalties, percentages or statistics.
- title: at most 10 simple words. reason: 1 or 2 short, simple sentences for a person without technical knowledge.
- severity is "medium" or "low".
- reread: if one single value looks like a reading mistake, give its path and the reason so it is read again. Otherwise null.`;

/** Only what the Challenger needs: paths and values, no source text. */
function compact(doc: ExtractedDoc): Record<string, unknown> {
  const { lineItems, ...rest } = doc;
  const values = (o: Record<string, { value: unknown }>): Record<string, unknown> => Object.fromEntries(Object.entries(o).map(([k, f]) => [k, f.value]));
  return { ...values(rest), lineItems: lineItems.map((l) => values(l)) };
}

const HS_VERDICT = /\b(?:in)?correct(?:ly)?\b|\bwrong(?:ly)?\b|\bright (?:hs|code|heading)\b|\bmisclassif/i;
const LEGAL = /\b(?:laws?|legal|article|regulations?|fines?|fined|penalt(?:y|ies)|statistics?|percent(?:age)?)\b|%/i;

/** Drops every concern that breaks a rule. Pure, so it can be tested without AI. */
export function filterConcerns(concerns: Concern[], set: DocumentSet, findings: Finding[]): Concern[] {
  const taken = new Set(findings.filter((f) => f.code !== 'MISSING_FIELD' && f.code !== 'LOW_CONFIDENCE').map((f) => f.field));
  const seen = new Set<string>();
  return concerns
    .filter((c) => {
      const at = splitDocPath(c.field, set);
      const field = at ? getField(set[at.document] as ExtractedDoc, at.path) : null;
      if (!at || field === null || field.value === null) return false; // points to nothing real
      if (taken.has(at.path)) return false; // repeats the Matcher
      const text = `${c.title} ${c.reason}`;
      if (HS_VERDICT.test(text) || LEGAL.test(text)) return false;
      if (seen.has(c.title.toLowerCase())) return false;
      seen.add(c.title.toLowerCase());
      return true;
    })
    .slice(0, 3)
    .map((c) => ({ ...c, title: c.title.trim().slice(0, 160), reason: c.reason.trim().slice(0, 600) }));
}

export interface ChallengerResult {
  concerns: Concern[];
  reread: { document: DocType; path: string } | null;
}

export async function challenge(set: DocumentSet, findings: Finding[], signal?: AbortSignal): Promise<ChallengerResult> {
  const data = {
    documents: Object.fromEntries(DOC_TYPES.filter((d) => set[d]).map((d) => [d, compact(set[d] as ExtractedDoc)])),
    alreadyFound: findings.map((f) => ({ code: f.code, field: f.field, title: f.title })),
  };
  const answer = await generateJson({ system: SYSTEM, prompt: `DATA:\n${JSON.stringify(data)}`, schema: answerSchema, signal });
  const at = answer.reread ? splitDocPath(answer.reread.field, set) : null;
  const known = at !== null && (getField(set[at.document] as ExtractedDoc, at.path)?.value ?? null) !== null;
  return { concerns: filterConcerns(answer.concerns, set, findings), reread: known ? at : null };
}
