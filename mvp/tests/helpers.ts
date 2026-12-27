import type { Confidence, DocumentSet, ExtractedDoc, LineItem } from '@/lib/schemas';

type V<T> = T | null | { value: T | null; confidence?: Confidence; sourceText?: string | null };

const f = <T extends string | number>(v: V<T> | undefined): { value: T | null; confidence: Confidence; sourceText: string | null } => {
  if (v === undefined || v === null) return { value: null, confidence: 'high', sourceText: null };
  if (typeof v === 'object') return { value: v.value, confidence: v.confidence ?? 'high', sourceText: v.sourceText ?? (v.value === null ? null : String(v.value)) };
  return { value: v, confidence: 'high', sourceText: String(v) };
};

export interface LineInput { description?: V<string>; hsCode?: V<string>; quantity?: V<number>; unit?: V<string>; unitPrice?: V<number>; lineTotal?: V<number> }
export const line = (l: LineInput = {}): LineItem => ({
  description: f(l.description), hsCode: f(l.hsCode), quantity: f(l.quantity), unit: f(l.unit), unitPrice: f(l.unitPrice), lineTotal: f(l.lineTotal),
});

export interface DocInput {
  documentNumber?: V<string>; documentDate?: V<string>; sellerName?: V<string>; buyerName?: V<string>; countryOfOrigin?: V<string>; currency?: V<string>; incoterm?: V<string>;
  totalValue?: V<number>; totalQuantity?: V<number>; totalPackages?: V<number>; netWeightKg?: V<number>; grossWeightKg?: V<number>; lineItems?: LineInput[];
}
export const doc = (d: DocInput = {}): ExtractedDoc => ({
  documentNumber: f(d.documentNumber), documentDate: f(d.documentDate), sellerName: f(d.sellerName), buyerName: f(d.buyerName), countryOfOrigin: f(d.countryOfOrigin),
  currency: f(d.currency), incoterm: f(d.incoterm), totalValue: f(d.totalValue), totalQuantity: f(d.totalQuantity), totalPackages: f(d.totalPackages),
  netWeightKg: f(d.netWeightKg), grossWeightKg: f(d.grossWeightKg), lineItems: (d.lineItems ?? []).map(line),
});

const base = { documentNumber: 'X-1', documentDate: '2026-12-01', sellerName: 'Alfa Ltd', buyerName: 'Beta MMC', countryOfOrigin: 'China' };
export const invoiceInput: DocInput = {
  ...base, currency: 'USD', incoterm: 'FOB', totalValue: 1000, totalQuantity: 100, totalPackages: 10, netWeightKg: 900, grossWeightKg: 1000,
  lineItems: [{ description: 'LED lamp 9W', hsCode: '8539', quantity: 100, unit: 'pcs', unitPrice: 10, lineTotal: 1000 }],
};
export const packingInput: DocInput = {
  ...base, totalQuantity: 100, totalPackages: 10, netWeightKg: 900, grossWeightKg: 1000, lineItems: [{ description: 'LED lamp 9W', hsCode: '8539', quantity: 100, unit: 'pcs' }],
};
export const certificateInput: DocInput = { ...base, totalQuantity: 100, grossWeightKg: 1000, lineItems: [{ description: 'LED lamp 9W', hsCode: '8539', quantity: 100, unit: 'pcs' }] };

/** A clean shipment with some fields replaced. */
export const shipment = (over: { invoice?: DocInput; packing?: DocInput; certificate?: DocInput | null } = {}): DocumentSet => ({
  invoice: doc({ ...invoiceInput, ...over.invoice }),
  packing: doc({ ...packingInput, ...over.packing }),
  ...(over.certificate === null ? {} : { certificate: doc({ ...certificateInput, ...over.certificate }) }),
});
