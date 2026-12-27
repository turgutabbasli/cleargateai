import { describe, expect, it } from 'vitest';
import { calculateFine } from '@/lib/fine';
import { documentDecimalMark, parsePrintedNumber, weightFactor } from '@/lib/numbers';
import { knownUnit, normalizeParty } from '@/lib/normalize';
import { calculateRisk, riskLevel } from '@/lib/score';

const sev = (...list: ('high' | 'medium' | 'low')[]) => list.map((severity) => ({ severity }));

describe('risk score', () => {
  it('has limits at 14/15 and 39/40', () => {
    expect([0, 14, 15, 39, 40, 100].map(riskLevel)).toEqual(['low', 'low', 'medium', 'medium', 'high', 'high']);
  });
  it('adds points per severity and stops at 100', () => {
    expect(calculateRisk([])).toMatchObject({ score: 0, level: 'low' });
    expect(calculateRisk(sev('low', 'low'))).toMatchObject({ score: 10, level: 'low' });
    expect(calculateRisk(sev('medium'))).toMatchObject({ score: 15, level: 'medium' });
    expect(calculateRisk(sev('medium', 'medium', 'low'))).toMatchObject({ score: 35, level: 'medium' });
    expect(calculateRisk(sev('high'))).toMatchObject({ score: 40, level: 'high' });
    expect(calculateRisk(sev('high', 'high', 'high'))).toMatchObject({ score: 100, rawPoints: 120, level: 'high' });
  });
});

describe('possible fine', () => {
  it('shows 30% to 60% up to 50,000 AZN', () => {
    expect(calculateFine(20_000, sev('high'))).toEqual({ kind: 'range', min: 6_000, max: 12_000 });
    expect(calculateFine(50_000, sev('high'))).toEqual({ kind: 'range', min: 15_000, max: 30_000 });
  });
  it('shows no number above 50,000 AZN', () => expect(calculateFine(50_001, sev('high'))).toEqual({ kind: 'specialist' }));
  it('is hidden without a high finding or without a value', () => {
    expect(calculateFine(20_000, sev('medium', 'low'))).toBeNull();
    expect(calculateFine(null, sev('high'))).toBeNull();
    expect(calculateFine(0, sev('high'))).toBeNull();
  });
});

describe('printed numbers', () => {
  it.each([
    ['1,200.50', 1200.5], ['1.200,50', 1200.5], ['1 200,50', 1200.5], ["1'200.50", 1200.5], ['1.200.000', 1200000], ['1,200,000', 1200000],
    ['500 pcs', 500], ['0.125', 0.125], ['12,5 kg', 12.5], ['USD 20,000.00', 20000], ['1,200', 1200],
  ])('%s is %d', (text, value) => expect(parsePrintedNumber(text)?.value).toBe(value));
  it('uses the rest of the document to settle 1.200', () => {
    expect(documentDecimalMark(['1.200', '3.450,75'])).toBe(',');
    expect(parsePrintedNumber('1.200', ',')).toEqual({ value: 1200, ambiguous: false });
    expect(parsePrintedNumber('1.200', '.')).toEqual({ value: 1.2, ambiguous: false });
    expect(parsePrintedNumber('1.200')).toEqual({ value: 1200, ambiguous: true });
  });
  it('returns null when there is no number', () => expect(parsePrintedNumber('n/a')).toBeNull());
  it('converts weights to kg', () => {
    expect(['1,200 kg', '1.2 t', '500 g', '1,200', '1.2 MT', '10 lbs'].map((t) => weightFactor(t))).toEqual([1, 1000, 0.001, 1, 1000, 0.45359237]);
  });
});

describe('normalising', () => {
  it('knows units and companies', () => {
    expect(['500pcs', '12 CTNS', '件', '500'].map(knownUnit)).toEqual(['pcs', 'cartons', 'pcs', null]);
    expect(normalizeParty('Yıldız İthalat A.Ş.')).toBe('yildiz ithalat');
  });
});
