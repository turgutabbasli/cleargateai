// AGENT 1: READER. The AI copies text from the document. Our own code turns that text into numbers.
import { z } from 'zod';
import { documentDecimalMark, parsePrintedNumber, round, weightFactor, type DecimalMark } from '../numbers';
import { generateJson, type LlmFile } from '../llm';
import { fieldLabel, getField, isNumberField } from '../paths';
import {
  DOC_LABELS, LINE_NUMBER_FIELDS, NUMBER_FIELDS, confidenceSchema, extractedDocSchema,
  type Confidence, type DocType, type ExtractedDoc, type NumberField, type TextField,
} from '../schemas';

const rawFieldSchema = z.object({
  value: z.string().nullable(),
  confidence: confidenceSchema,
  sourceText: z.string().nullable(),
});
type RawField = z.infer<typeof rawFieldSchema>;

export const rawDocSchema = z.object({
  documentNumber: rawFieldSchema, documentDate: rawFieldSchema, sellerName: rawFieldSchema, buyerName: rawFieldSchema,
  countryOfOrigin: rawFieldSchema, currency: rawFieldSchema, incoterm: rawFieldSchema,
  totalValue: rawFieldSchema, totalQuantity: rawFieldSchema, totalPackages: rawFieldSchema, netWeightKg: rawFieldSchema, grossWeightKg: rawFieldSchema,
  lineItems: z.array(z.object({
    description: rawFieldSchema, hsCode: rawFieldSchema, quantity: rawFieldSchema, unit: rawFieldSchema, unitPrice: rawFieldSchema, lineTotal: rawFieldSchema,
  })),
});
export type RawDoc = z.infer<typeof rawDocSchema>;

const COMMON_RULES = `Each field has:
- value: the value copied exactly as printed, as text. For numbers copy the digits with their separators, for example "1,200.50" or "1.200,50". Do not reformat, round, convert or calculate.
- confidence: "high" if clearly readable, "medium" if slightly unclear, "low" if you are not sure.
- sourceText: the exact short text in the document where you found the value, including the unit, for example "Gross weight 1,200 kg". At most 150 characters.
Rules:
- If a value is not printed in the document, value is null, sourceText is null and confidence is "high". Never guess. Never calculate a missing value from other values. An empty table cell means null.
- Weights: include the printed unit in sourceText.`;

const SYSTEM = `You are the Reader. You copy fields from one trade document for a customs check. You do not judge or compare anything.
${COMMON_RULES}
Fields:
- documentNumber: the number of this document itself. documentDate: the date of this document.
- sellerName: the seller, exporter or shipper. buyerName: the buyer, importer or consignee. Company name only, no address.
- countryOfOrigin: only if the document states the origin of the goods. An address is not an origin.
- currency: the currency code, for example "USD". incoterm: for example "CIP Baku".
- totalValue: the total amount of the document. totalQuantity: the stated total number of goods, not the number of packages. totalPackages: the stated number of packages.
- netWeightKg, grossWeightKg: the total net and gross weight, copied as printed.
- lineItems: one entry for each line of goods, with description, hsCode, quantity, unit, unitPrice and lineTotal. Do not add total rows as lines.`;

const EMPTY = /^(?:n\/?a|none|null|not stated|unknown|[-–—.\s]*)$/i;
const lower = (a: Confidence, b: Confidence): Confidence => (a === 'low' || b === 'low' ? 'low' : a === 'medium' || b === 'medium' ? 'medium' : 'high');
const trimSource = (s: string | null): string | null => s?.trim().slice(0, 400) || null;

const blank = { value: null, confidence: 'high' as const, sourceText: null };

function toText(raw: RawField): TextField {
  const value = raw.value?.trim().slice(0, 600) ?? '';
  if (EMPTY.test(value)) return blank;
  return { value, confidence: raw.confidence, sourceText: trimSource(raw.sourceText) ?? value.slice(0, 400) };
}

function toNumber(raw: RawField, mark: DecimalMark | null, isWeight: boolean): NumberField {
  const printed = raw.value?.trim() ?? '';
  if (EMPTY.test(printed)) return blank;
  const parsed = parsePrintedNumber(printed, mark);
  const sourceText = trimSource(raw.sourceText) ?? printed.slice(0, 400);
  if (!parsed) return { value: null, confidence: 'low', sourceText };
  // The number must really be in the quoted text. If not, the Reader may have made it up.
  const digits = (s: string): string => s.replace(/\D/g, '');
  const quoted = digits(sourceText).includes(digits(printed));
  const confidence = lower(raw.confidence, !quoted ? 'low' : parsed.ambiguous ? 'medium' : 'high');
  return { value: isWeight ? round(parsed.value * weightFactor(printed, sourceText)) : parsed.value, confidence, sourceText };
}

/** Raw model output to validated data. Pure, so it can be tested without AI. */
export function normalizeDocument(raw: RawDoc): ExtractedDoc {
  const mark = documentDecimalMark([
    ...NUMBER_FIELDS.map((n) => raw[n].value),
    ...raw.lineItems.flatMap((l) => LINE_NUMBER_FIELDS.map((n) => l[n].value)),
  ]);
  const num = (r: RawField): NumberField => toNumber(r, mark, false);
  const hs = (r: RawField): TextField => (r.value && /\d{2}/.test(r.value) ? toText(r) : blank);
  return extractedDocSchema.parse({
    documentNumber: toText(raw.documentNumber), documentDate: toText(raw.documentDate), sellerName: toText(raw.sellerName), buyerName: toText(raw.buyerName),
    countryOfOrigin: toText(raw.countryOfOrigin), currency: toText(raw.currency), incoterm: toText(raw.incoterm),
    totalValue: num(raw.totalValue), totalQuantity: num(raw.totalQuantity), totalPackages: num(raw.totalPackages),
    netWeightKg: toNumber(raw.netWeightKg, mark, true), grossWeightKg: toNumber(raw.grossWeightKg, mark, true),
    lineItems: raw.lineItems.slice(0, 100).map((l) => ({
      description: toText(l.description), hsCode: hs(l.hsCode), quantity: num(l.quantity), unit: toText(l.unit), unitPrice: num(l.unitPrice), lineTotal: num(l.lineTotal),
    })),
  });
}

export async function readDocument(file: LlmFile, type: DocType, signal?: AbortSignal): Promise<ExtractedDoc> {
  const raw = await generateJson({ system: SYSTEM, prompt: `The user says this document is: ${DOC_LABELS[type]}. Copy its fields.`, files: [file], schema: rawDocSchema, signal });
  return normalizeDocument(raw);
}

/** Reads one field a second time. */
export async function rereadField(file: LlmFile, type: DocType, doc: ExtractedDoc, path: string, signal?: AbortSignal): Promise<TextField | NumberField> {
  const line = /^lineItems\[(\d+)\]/.exec(path);
  const item = line ? doc.lineItems[Number(line[1])]?.description.value : null;
  const raw = await generateJson({
    system: `You are the Reader. You copy exactly one field from a trade document. Look closely at the characters.\n${COMMON_RULES}`,
    prompt: `Document: ${DOC_LABELS[type]}. Copy only this field: ${fieldLabel(path)}.${item ? `\nDATA: the line describes ${JSON.stringify(item)}.` : ''}`,
    files: [file], schema: rawFieldSchema, signal,
  });
  if (!isNumberField(path)) return toText(raw);
  const mark = documentDecimalMark([...NUMBER_FIELDS, ...doc.lineItems.flatMap((_, i) => LINE_NUMBER_FIELDS.map((n) => `lineItems[${i}].${n}`))].map((p) => getField(doc, p)?.sourceText));
  return toNumber(raw, mark, /WeightKg$/.test(path));
}
