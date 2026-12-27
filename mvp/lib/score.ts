import type { Finding, Severity } from './schemas';

export const POINTS: Record<Severity, number> = { high: 40, medium: 15, low: 5 };
export const MAX_SCORE = 100;

export type RiskLevel = 'low' | 'medium' | 'high';
export const RISK_LABELS: Record<RiskLevel, string> = { low: 'Low risk', medium: 'Medium risk', high: 'High risk' };

export interface RiskScore {
  score: number;
  level: RiskLevel;
  counts: Record<Severity, number>;
  /** Points before the limit of 100. */
  rawPoints: number;
}

export const riskLevel = (score: number): RiskLevel => (score >= 40 ? 'high' : score >= 15 ? 'medium' : 'low');

export function calculateRisk(findings: Pick<Finding, 'severity'>[]): RiskScore {
  const counts: Record<Severity, number> = { high: 0, medium: 0, low: 0 };
  for (const f of findings) counts[f.severity] += 1;
  const rawPoints = counts.high * POINTS.high + counts.medium * POINTS.medium + counts.low * POINTS.low;
  const score = Math.min(MAX_SCORE, rawPoints);
  return { score, level: riskLevel(score), counts, rawPoints };
}
