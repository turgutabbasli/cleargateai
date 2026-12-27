// Checks for the supplier message. No AI, safe to use in the browser.
import { parsePrintedNumber } from '../numbers';
import type { Finding } from '../schemas';

/** Problems the supplier can solve. A value we could not read well is our problem, not theirs. */
export const supplierFindings = (findings: Finding[]): Finding[] => findings.filter((f) => f.code !== 'LOW_CONFIDENCE');

const numbersIn = (text: string): number[] =>
  (text.match(/\d[\d.,]*/g) ?? []).flatMap((t) => {
    const n = parsePrintedNumber(t);
    return n ? [n.value] : [];
  });

/** Finds a number in the message that is not in the findings. Pure, so it can be tested without AI. */
export function inventedNumber(text: string, findings: Finding[]): number | null {
  const allowed = new Set(findings.flatMap((f) => numbersIn([f.title, f.explanation, ...f.values.flatMap((v) => [v.value, v.sourceText ?? ''])].join(' '))));
  const withoutListNumbers = text.replace(/^\s*\d{1,2}[.)、]\s*/gm, '');
  return numbersIn(withoutListNumbers).find((n) => !allowed.has(n)) ?? null;
}

/** The numbers the supplier must see. Differences and other explanations are optional. */
export function missingNumber(problems: string[], findings: Finding[]): number | null {
  for (const [i, f] of findings.entries()) {
    const said = new Set(numbersIn(problems[i] ?? ''));
    for (const v of f.values) {
      const n = numbersIn(v.value)[0];
      if (['QTY_MISMATCH', 'WEIGHT_MISMATCH', 'PACKAGES_MISMATCH', 'NET_OVER_GROSS'].includes(f.code) && n !== undefined && !said.has(n)) return n;
    }
  }
  return null;
}
