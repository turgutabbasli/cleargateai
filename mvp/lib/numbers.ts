// Turns numbers exactly as printed in a document into real numbers.
// The AI only copies the text. This code decides what the number is.

export type DecimalMark = '.' | ',';

const NUMBER_RE = /\d[\d.,'’\s\u00a0\u202f]*/;

/** The digits-and-separators part of a printed number, without spaces or apostrophes. */
function numberCore(text: string): string | null {
  const match = text.match(NUMBER_RE);
  if (!match) return null;
  return match[0].replace(/[\s\u00a0\u202f'’]/g, '').replace(/[.,]+$/, '');
}

/** The decimal mark, if this one number proves it. "1,200" proves nothing, "1,200.50" and "0,75" do. */
export function provenDecimalMark(text: string): DecimalMark | null {
  const core = numberCore(text);
  if (!core) return null;
  const lastDot = core.lastIndexOf('.');
  const lastComma = core.lastIndexOf(',');
  if (lastDot !== -1 && lastComma !== -1) return lastDot > lastComma ? '.' : ',';
  const mark = lastDot !== -1 ? '.' : lastComma !== -1 ? ',' : null;
  if (!mark) return null;
  const parts = core.split(mark);
  const other: DecimalMark = mark === '.' ? ',' : '.';
  if (parts.length > 2) return other; // 1.200.000 -> the dot groups thousands
  const [whole = '', rest = ''] = parts;
  if (rest.length !== 3 || whole === '0' || whole.length > 3) return mark;
  return null;
}

/** The decimal mark used in one document, or null when its numbers do not prove one or contradict each other. */
export function documentDecimalMark(texts: (string | null | undefined)[]): DecimalMark | null {
  const marks = new Set(texts.map((t) => (t ? provenDecimalMark(t) : null)).filter((m) => m !== null));
  return marks.size === 1 ? [...marks][0]! : null;
}

export interface ParsedNumber {
  value: number;
  /** True when "1.200" could mean 1200 or 1.2 and the document does not settle it. */
  ambiguous: boolean;
}

export function parsePrintedNumber(text: string, documentMark: DecimalMark | null = null): ParsedNumber | null {
  const core = numberCore(text);
  if (!core) return null;
  const separators = core.replace(/\d/g, '');
  const own = provenDecimalMark(text);
  // With no proof, three digits after a single separator are read as thousands.
  const decimal = own ?? documentMark ?? (separators === ',' ? '.' : separators === '.' ? ',' : '.');
  const group = decimal === '.' ? ',' : '.';
  const normal = core.split(group).join('').replace(decimal, '.');
  if (!/^\d+(\.\d+)?$/.test(normal)) return null;
  const value = Number(normal);
  if (!Number.isFinite(value)) return null;
  return { value, ambiguous: separators.length === 1 && own === null && documentMark === null };
}

const WEIGHT_UNITS: [RegExp, number][] = [
  [/(?:^|[\d\s.(])(?:kgs?|kilograms?|kilos?|公斤|千克)\b|公斤|千克/i, 1],
  [/(?:^|[\d\s.(])(?:lbs?|pounds?)\b/i, 0.45359237],
  [/(?:^|[\d\s.(])(?:mt|t|tons?|tonnes?|ton)\b|吨/i, 1000],
  [/(?:^|[\d\s.(])(?:g|gr|grams?)\b/i, 0.001],
];

/** Kilograms per printed unit. No unit means kilograms. */
export function weightFactor(...texts: (string | null | undefined)[]): number {
  for (const text of texts) {
    if (!text) continue;
    for (const [re, factor] of WEIGHT_UNITS) if (re.test(text)) return factor;
  }
  return 1;
}

export const round = (n: number, digits = 6): number => Number(n.toFixed(digits));

export const formatNumber = (n: number): string => n.toLocaleString('en-US', { maximumFractionDigits: 3 });
