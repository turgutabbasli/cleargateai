import type { Finding } from './schemas';

export const FINE_VALUE_LIMIT_AZN = 50_000;

export type PossibleFine = { kind: 'range'; min: number; max: number } | { kind: 'specialist' };

/** Null means: do not show the box. */
export function calculateFine(goodsValueAzn: number | null, findings: Pick<Finding, 'severity'>[]): PossibleFine | null {
  if (goodsValueAzn === null || !Number.isFinite(goodsValueAzn) || goodsValueAzn <= 0) return null;
  if (!findings.some((f) => f.severity === 'high')) return null;
  if (goodsValueAzn > FINE_VALUE_LIMIT_AZN) return { kind: 'specialist' };
  const cents = Math.round(goodsValueAzn * 100);
  return { kind: 'range', min: Math.round(cents * 0.3) / 100, max: Math.round(cents * 0.6) / 100 };
}
