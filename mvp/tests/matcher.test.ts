import { describe, expect, it } from 'vitest';
import { matchDocuments, pairLines } from '@/lib/agents/matcher';
import type { DocumentSet } from '@/lib/schemas';
import { calculateRisk } from '@/lib/score';
import { line, shipment } from './helpers';

const codes = (set: DocumentSet): string[] => matchDocuments(set).findings.map((f) => f.code);
const row = (set: DocumentSet, field: string) => matchDocuments(set).comparison.find((r) => r.field === field);

describe('Matcher', () => {
  it('finds nothing in a clean shipment', () => expect(codes(shipment())).toEqual([]));

  it('QTY_MISMATCH', () => {
    const set = shipment({ packing: { totalQuantity: 96 } });
    const [f] = matchDocuments(set).findings;
    expect(f).toMatchObject({ code: 'QTY_MISMATCH', severity: 'high', field: 'totalQuantity' });
    expect(f!.values.map((v) => v.value)).toEqual(['100 pcs', '96 pcs', '100 pcs']);
    expect(codes(shipment({ packing: { totalQuantity: 100 } }))).not.toContain('QTY_MISMATCH');
  });

  it('WEIGHT_MISMATCH: 0.4% passes and 0.6% fails, gross and net', () => {
    expect(codes(shipment({ packing: { grossWeightKg: 1004 } }))).toEqual([]);
    expect(codes(shipment({ packing: { grossWeightKg: 1006 } }))).toEqual(['WEIGHT_MISMATCH']);
    expect(codes(shipment({ packing: { grossWeightKg: 1005 } }))).toEqual([]);
    expect(codes(shipment({ packing: { netWeightKg: 903.6 } }))).toEqual([]);
    expect(codes(shipment({ packing: { netWeightKg: 905.4 } }))).toEqual(['WEIGHT_MISMATCH']);
  });

  it('ORIGIN_MISMATCH', () => {
    expect(codes(shipment({ invoice: { countryOfOrigin: 'Turkey' } }))).toEqual(['ORIGIN_MISMATCH']);
    expect(codes(shipment({ invoice: { countryOfOrigin: "People's Republic of China" }, packing: { countryOfOrigin: 'Made in China' } }))).toEqual([]);
    expect(codes(shipment({ invoice: { countryOfOrigin: 'Türkiye' }, packing: { countryOfOrigin: 'TURKEY' }, certificate: null }))).toEqual([]);
  });

  it('VALUE_MATH_ERROR on a line and on the total', () => {
    const one = (unitPrice: number, lineTotal: number, totalValue: number) =>
      codes(shipment({ invoice: { totalValue, lineItems: [{ description: 'LED lamp 9W', hsCode: '8539', quantity: 100, unit: 'pcs', unitPrice, lineTotal }] } }));
    expect(one(10, 1000, 1000)).toEqual([]);
    expect(one(10, 1000.01, 1000.01)).toEqual([]);
    expect(one(10, 1000.02, 1000.02)).toEqual(['VALUE_MATH_ERROR']);
    expect(one(10, 1000, 1010)).toEqual(['VALUE_MATH_ERROR']);
  });

  it('PACKAGES_MISMATCH', () => {
    expect(codes(shipment({ packing: { totalPackages: 9 } }))).toEqual(['PACKAGES_MISMATCH']);
    expect(codes(shipment({ packing: { totalPackages: 10 } }))).toEqual([]);
  });

  it('NET_OVER_GROSS', () => {
    const heavy = { netWeightKg: 1001, grossWeightKg: 1000 };
    expect(codes(shipment({ invoice: { netWeightKg: null }, packing: heavy }))).toEqual(['NET_OVER_GROSS']);
    expect(codes(shipment({ invoice: { netWeightKg: null }, packing: { netWeightKg: 1000, grossWeightKg: 1000 } }))).toEqual([]);
  });

  it('HS_MISMATCH: same item by description, different code', () => {
    const packing = (hsCode: string) => ({ lineItems: [{ description: 'LED lamps 9W', hsCode, quantity: 100, unit: 'pcs' }] });
    expect(codes(shipment({ packing: packing('9405'), certificate: null }))).toEqual(['HS_MISMATCH']);
    expect(codes(shipment({ packing: packing('8539.50'), certificate: null }))).toEqual([]);
  });

  it('PARTY_MISMATCH ignores case, punctuation and company endings', () => {
    expect(codes(shipment({ packing: { sellerName: 'ALFA CO., LTD.' }, certificate: { buyerName: '"Beta" LLC' } }))).toEqual([]);
    expect(codes(shipment({ packing: { sellerName: 'Alfa Trading Ltd' } }))).toEqual(['PARTY_MISMATCH']);
    expect(codes(shipment({ packing: { buyerName: 'Gamma MMC' } }))).toEqual(['PARTY_MISMATCH']);
  });

  it('MISSING_FIELD', () => {
    const set = shipment({ invoice: { documentDate: null } });
    expect(matchDocuments(set).findings).toMatchObject([{ code: 'MISSING_FIELD', severity: 'low', field: 'documentDate' }]);
    expect(codes(shipment({ packing: { documentDate: null } }))).toEqual([]); // not required there
  });

  it('LOW_CONFIDENCE only for a value that was compared', () => {
    expect(codes(shipment({ packing: { totalQuantity: { value: 100, confidence: 'low' } } }))).toEqual(['LOW_CONFIDENCE']);
    expect(codes(shipment({ packing: { totalQuantity: { value: 100, confidence: 'medium' } } }))).toEqual([]);
    expect(codes(shipment({ invoice: { incoterm: { value: 'FOB', confidence: 'low' } } }))).toEqual([]);
  });

  it('a missing value is "not compared", never a mismatch', () => {
    const set = shipment({ invoice: { grossWeightKg: null }, certificate: null });
    expect(codes(set)).toEqual([]);
    expect(row(set, 'grossWeightKg')).toMatchObject({ status: 'not_compared', cells: { invoice: null, packing: '1,000 kg' } });
  });

  it('does not compare quantities in different units and asks the user to check', () => {
    const set = shipment({ packing: { totalQuantity: { value: 10, sourceText: '10 cartons' } }, certificate: null });
    const result = matchDocuments(set);
    expect(result.findings).toEqual([]);
    expect(result.checks).toHaveLength(1);
    expect(result.comparison.find((r) => r.field === 'totalQuantity')?.status).toBe('not_compared');
  });

  it('pairs lines by HS code first, then by description', () => {
    const left = [line({ description: 'Desk lamp', hsCode: '9405' }), line({ description: 'Steel table', hsCode: '9403' })];
    const right = [line({ description: 'Steel tables', hsCode: null }), line({ description: 'Table light', hsCode: '9405.21' })];
    expect(pairLines(left, right)).toEqual([[0, 1], [1, 0]]);
  });

  it('gives an identical result 20 times', () => {
    const set = shipment({ invoice: { countryOfOrigin: 'Turkey', totalPackages: 12 }, packing: { totalQuantity: 96, grossWeightKg: 850 } });
    const run = () => { const m = matchDocuments(structuredClone(set)); return JSON.stringify([m, calculateRisk(m.findings)]); };
    const first = run();
    for (let i = 0; i < 20; i++) expect(run()).toBe(first);
  });

  it('puts the most serious findings first', () => {
    const set = shipment({ invoice: { documentDate: null }, packing: { totalPackages: 9, grossWeightKg: 900 } });
    expect(matchDocuments(set).findings.map((f) => f.severity)).toEqual(['high', 'medium', 'low']);
  });
});
