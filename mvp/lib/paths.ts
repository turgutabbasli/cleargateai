import { DOC_TYPES, LINE_NUMBER_FIELDS, LINE_TEXT_FIELDS, NUMBER_FIELDS, TEXT_FIELDS, type DocType, type DocumentSet, type ExtractedDoc, type LineItem, type NumberField, type TextField } from './schemas';

type AnyField = TextField | NumberField;
const LINE_RE = /^lineItems\[(\d+)\]\.(\w+)$/;

const topNames: readonly string[] = [...TEXT_FIELDS, ...NUMBER_FIELDS];
const lineNames: readonly string[] = [...LINE_TEXT_FIELDS, ...LINE_NUMBER_FIELDS];

export const isNumberField = (path: string): boolean => {
  const name = path.slice(path.lastIndexOf('.') + 1);
  return ([...NUMBER_FIELDS, ...LINE_NUMBER_FIELDS] as string[]).includes(name);
};

/** Reads "grossWeightKg" or "lineItems[0].hsCode". */
export function getField(doc: ExtractedDoc, path: string): AnyField | null {
  if (topNames.includes(path)) return doc[path as keyof Omit<ExtractedDoc, 'lineItems'>];
  const m = LINE_RE.exec(path);
  if (!m || !lineNames.includes(m[2]!)) return null;
  return doc.lineItems[Number(m[1])]?.[m[2] as keyof LineItem] ?? null;
}

/** Returns a copy of the document with one field replaced. */
export function withField(doc: ExtractedDoc, path: string, field: AnyField): ExtractedDoc {
  if (topNames.includes(path)) return { ...doc, [path]: field };
  const m = LINE_RE.exec(path);
  if (!m) return doc;
  return { ...doc, lineItems: doc.lineItems.map((l, i) => (i === Number(m[1]) ? { ...l, [m[2]!]: field } : l)) };
}

/** Splits "invoice.lineItems[0].hsCode" and checks that the document exists. */
export function splitDocPath(path: string, set: DocumentSet): { document: DocType; path: string } | null {
  const dot = path.indexOf('.');
  const document = DOC_TYPES.find((d) => d === path.slice(0, dot));
  if (!document || !set[document]) return null;
  return { document, path: path.slice(dot + 1) };
}

const LABELS: Record<string, string> = {
  documentNumber: 'document number', documentDate: 'document date', sellerName: 'seller name', buyerName: 'buyer name', countryOfOrigin: 'country of origin', currency: 'currency', incoterm: 'Incoterm',
  totalValue: 'total value', totalQuantity: 'total quantity', totalPackages: 'number of packages', netWeightKg: 'net weight', grossWeightKg: 'gross weight',
  description: 'description', hsCode: 'HS code', quantity: 'quantity', unit: 'unit', unitPrice: 'unit price', lineTotal: 'line total',
};
export function fieldLabel(path: string): string {
  const m = LINE_RE.exec(path);
  return m ? `${LABELS[m[2]!] ?? m[2]} of line ${Number(m[1]) + 1}` : (LABELS[path] ?? path);
}
