import { describe, expect, it } from 'vitest';
import { matchDocuments } from '@/lib/agents/matcher';
import { loadSaved } from '@/lib/demo';
import { calculateFine } from '@/lib/fine';
import { calculateRisk } from '@/lib/score';

const run = (id: Parameters<typeof loadSaved>[0]) => {
  const { findings } = matchDocuments(loadSaved(id).output.documents);
  return { codes: findings.map((f) => f.code), risk: calculateRisk(findings), findings };
};

describe('saved results, with the rules run again', () => {
  it('Sample A', () => {
    const a = run('a');
    expect(a.codes).toEqual(['QTY_MISMATCH', 'WEIGHT_MISMATCH', 'MISSING_FIELD']);
    expect(a.risk).toMatchObject({ score: 85, level: 'high' });
    expect(calculateFine(20_000, a.findings)).toEqual({ kind: 'range', min: 6_000, max: 12_000 });
  });
  it('Sample A corrected', () => expect(run('a-corrected')).toMatchObject({ codes: [], risk: { score: 0, level: 'low' } }));
  it('Sample B', () => expect(run('b').codes).toEqual([]));
  it('Sample C', () => expect(run('c').codes).toEqual(['ORIGIN_MISMATCH']));
  it('has a supplier message in every language when there is a problem', () => {
    for (const id of ['a', 'c'] as const) expect(Object.values(loadSaved(id).messages ?? {}).map((m) => m.language)).toEqual(['en', 'tr', 'zh']);
  });
});
