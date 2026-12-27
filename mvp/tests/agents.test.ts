import { describe, expect, it } from 'vitest';
import { filterConcerns } from '@/lib/agents/challenger';
import { inventedNumber, supplierFindings } from '@/lib/agents/fixer-rules';
import { matchDocuments } from '@/lib/agents/matcher';
import { normalizeDocument, type RawDoc } from '@/lib/agents/reader';
import type { Concern } from '@/lib/schemas';
import { shipment } from './helpers';

const raw = (value: string | null, sourceText: string | null = value, confidence: 'high' | 'medium' | 'low' = 'high') => ({ value, sourceText, confidence });
const rawDoc = (over: Partial<RawDoc> = {}): RawDoc => ({
  documentNumber: raw('X-1'), documentDate: raw(null), sellerName: raw('Alfa'), buyerName: raw('N/A'), countryOfOrigin: raw(null), currency: raw('EUR'), incoterm: raw(null),
  totalValue: raw('4.000,00'), totalQuantity: raw('1.250', '1.250 pcs'), totalPackages: raw('20 cartons'), netWeightKg: raw('1,5', '1,5 t'), grossWeightKg: raw('1.512', 'Gross weight 1.512 kg'),
  lineItems: [], ...over,
});

describe('Reader output', () => {
  it('uses one number style for the whole document and converts weights', () => {
    const d = normalizeDocument(rawDoc());
    expect([d.totalValue.value, d.totalQuantity.value, d.totalPackages.value, d.netWeightKg.value, d.grossWeightKg.value]).toEqual([4000, 1250, 20, 1500, 1512]);
    expect(d.buyerName.value).toBeNull();
  });
  it('trusts a number less when it is not in the quoted text', () => {
    expect(normalizeDocument(rawDoc({ totalQuantity: raw('500', 'Total quantity 480 pcs') })).totalQuantity.confidence).toBe('low');
  });
  it('trusts 1.200 less when the document does not settle it', () => {
    const d = normalizeDocument(rawDoc({ totalValue: raw(null), netWeightKg: raw(null), totalQuantity: raw(null), grossWeightKg: raw('1.200', '1.200 kg') }));
    expect(d.grossWeightKg).toMatchObject({ value: 1200, confidence: 'medium' });
  });
});

describe('Challenger rules', () => {
  const set = shipment({ packing: { totalQuantity: 96 } });
  const { findings } = matchDocuments(set);
  const concern = (over: Partial<Concern>): Concern => ({ title: 'Vague description', reason: 'It is unclear. Ask a specialist.', field: 'invoice.lineItems[0].description', severity: 'low', ...over });
  const kept = (c: Concern) => filterConcerns([c], set, findings).length === 1;
  it('keeps a concern about a real value', () => expect(kept(concern({}))).toBe(true));
  it('drops concerns about values that do not exist', () => {
    expect(kept(concern({ field: 'invoice.lineItems[7].description' }))).toBe(false);
    expect(kept(concern({ field: 'packing.currency' }))).toBe(false); // null there
    expect(kept(concern({ field: 'price' }))).toBe(false);
  });
  it('drops repeats of the Matcher, HS verdicts and legal talk', () => {
    expect(kept(concern({ field: 'invoice.totalQuantity' }))).toBe(false);
    expect(kept(concern({ reason: 'The HS code is incorrect.' }))).toBe(false);
    expect(kept(concern({ reason: 'You may get a fine.' }))).toBe(false);
    expect(kept(concern({ reason: 'Prices are 40% higher.' }))).toBe(false);
  });
  it('keeps at most three', () => {
    const many = [1, 2, 3, 4].map((n) => concern({ title: `Question ${n}` }));
    expect(filterConcerns(many, set, findings)).toHaveLength(3);
  });
});

describe('Fixer rules', () => {
  const { findings } = matchDocuments(shipment({ packing: { totalQuantity: 96, grossWeightKg: { value: 1000, confidence: 'low' } } }));
  it('finds a number that is not in the findings', () => {
    expect(inventedNumber('Invoice 100 pcs, packing list 96 pcs.', findings)).toBeNull();
    expect(inventedNumber('Please answer within 3 days about 96 pcs.', findings)).toBe(3);
  });
  it('does not ask the supplier about values we could not read well', () => {
    expect(findings.map((f) => f.code)).toContain('LOW_CONFIDENCE');
    expect(supplierFindings(findings).map((f) => f.code)).toEqual(['QTY_MISMATCH']);
  });
});
