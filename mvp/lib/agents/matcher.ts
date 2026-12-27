// AGENT 2: MATCHER. No AI. Pure functions: the same input always gives the same findings.
import {
  DOC_LABELS, DOC_TYPES,
  type DocType, type DocumentSet, type ExtractedDoc, type Finding, type FindingValue, type LineItem,
  type NumberField, type NumberFieldName, type TextField, type TextFieldName,
} from '../schemas';
import { formatNumber } from '../numbers';
import { hsAgree, knownUnit, normalizeCountry, normalizeHs, normalizeParty, normalizeUnit, similarity } from '../normalize';

export const WEIGHT_TOLERANCE = 0.005;
export const MONEY_TOLERANCE = 0.01;
const EPSILON = 1e-9;
const SIMILAR_DESCRIPTION = 0.5;

export type ComparisonStatus = 'match' | 'mismatch' | 'not_compared';
export interface ComparisonRow {
  field: string;
  label: string;
  status: ComparisonStatus;
  cells: Record<DocType, string | null>;
  note?: string;
}
export interface MatcherResult {
  findings: Finding[];
  comparison: ComparisonRow[];
  /** Things the user must check by hand. They are not findings and add no points. */
  checks: string[];
}

type Present<T> = { document: DocType; field: T };

const REQUIRED: Record<DocType, { field: TextFieldName | NumberFieldName | 'hsCode'; label: string }[]> = {
  invoice: [
    { field: 'documentNumber', label: 'Invoice number' }, { field: 'documentDate', label: 'Invoice date' },
    { field: 'sellerName', label: 'Seller name' }, { field: 'buyerName', label: 'Buyer name' },
    { field: 'countryOfOrigin', label: 'Country of origin' }, { field: 'currency', label: 'Currency' },
    { field: 'totalValue', label: 'Total value' }, { field: 'totalQuantity', label: 'Total quantity' },
    { field: 'hsCode', label: 'HS code' },
  ],
  packing: [
    { field: 'sellerName', label: 'Seller name' }, { field: 'buyerName', label: 'Buyer name' },
    { field: 'totalQuantity', label: 'Total quantity' }, { field: 'totalPackages', label: 'Number of packages' },
    { field: 'grossWeightKg', label: 'Gross weight' }, { field: 'hsCode', label: 'HS code' },
  ],
  certificate: [
    { field: 'countryOfOrigin', label: 'Country of origin' }, { field: 'sellerName', label: 'Seller name' }, { field: 'buyerName', label: 'Buyer name' },
  ],
};

const listNames = (docs: DocType[]): string => docs.map((d) => DOC_LABELS[d].toLowerCase()).join(' and ');

export function matchDocuments(set: DocumentSet): MatcherResult {
  const docs = DOC_TYPES.filter((d) => set[d] !== undefined).map((d) => ({ type: d, doc: set[d] as ExtractedDoc }));
  const findings: Finding[] = [];
  const comparison: ComparisonRow[] = [];
  const checks: string[] = [];
  /** Every value the rules used, so low confidence can be reported once per value. */
  const compared = new Map<string, { document: DocType; label: string; field: TextField | NumberField; unit: string }>();
  const use = (document: DocType, name: string, label: string, field: TextField | NumberField, unit = ''): void => {
    compared.set(`${document}.${name}`, { document, label, field, unit });
  };

  const emptyCells = (): Record<DocType, string | null> => ({ invoice: null, packing: null, certificate: null });
  const numbers = (name: NumberFieldName): Present<NumberField & { value: number }>[] =>
    docs.flatMap(({ type, doc }) => (doc[name].value === null ? [] : [{ document: type, field: { ...doc[name], value: doc[name].value } }]));
  const texts = (name: TextFieldName): Present<TextField & { value: string }>[] =>
    docs.flatMap(({ type, doc }) => (doc[name].value === null ? [] : [{ document: type, field: { ...doc[name], value: doc[name].value } }]));
  const value = (document: DocType, field: TextField | NumberField, unit = ''): FindingValue => ({
    document,
    value: field.value === null ? 'Not stated' : typeof field.value === 'number' ? `${formatNumber(field.value)}${unit}` : field.value,
    sourceText: field.sourceText,
  });

  // ---- Parties and origin ----------------------------------------------------
  const compareText = (name: 'sellerName' | 'buyerName' | 'countryOfOrigin', label: string, normalize: (s: string) => string, make: (values: FindingValue[]) => Omit<Finding, 'id' | 'field' | 'values'>): void => {
    const present = texts(name);
    const cells = emptyCells();
    for (const p of present) cells[p.document] = p.field.value;
    let status: ComparisonStatus = 'not_compared';
    if (present.length >= 2) {
      for (const p of present) use(p.document, name, label, p.field);
      status = new Set(present.map((p) => normalize(p.field.value))).size === 1 ? 'match' : 'mismatch';
      if (status === 'mismatch') {
        const values = present.map((p) => value(p.document, p.field));
        const base = make(values);
        findings.push({ id: `${base.code}:${name}`, field: name, values, ...base });
      }
    }
    comparison.push({ field: name, label, status, cells });
  };
  const party = (who: string) => (): Omit<Finding, 'id' | 'field' | 'values'> => ({
    code: 'PARTY_MISMATCH', severity: 'medium', title: `The ${who} name is different`,
    explanation: `The documents do not show the same ${who} name. Differences in capital letters, punctuation and company endings such as LLC or Ltd were ignored.`,
  });
  compareText('sellerName', 'Seller', normalizeParty, party('seller'));
  compareText('buyerName', 'Buyer', normalizeParty, party('buyer'));
  compareText('countryOfOrigin', 'Country of origin', normalizeCountry, () => ({
    code: 'ORIGIN_MISMATCH', severity: 'high', title: 'The country of origin is different',
    explanation: 'The documents name different countries of origin for the same goods.',
  }));

  // ---- Quantity ----------------------------------------------------------------
  {
    const unitOf = (type: DocType): string | null => {
      const doc = set[type] as ExtractedDoc;
      const printed = doc.totalQuantity.sourceText ? knownUnit(doc.totalQuantity.sourceText.replace(/quantity|total|qty/gi, ' ')) : null;
      const lineUnits = new Set(doc.lineItems.flatMap((l) => (l.unit.value === null ? [] : [normalizeUnit(l.unit.value)])));
      return printed ?? (lineUnits.size === 1 ? [...lineUnits][0]! : null);
    };
    const present = numbers('totalQuantity').map((p) => ({ ...p, unit: unitOf(p.document) }));
    const cells = emptyCells();
    for (const p of present) cells[p.document] = `${formatNumber(p.field.value)}${p.unit ? ` ${p.unit}` : ''}`;
    const units = [...new Set(present.flatMap((p) => (p.unit ? [p.unit] : [])))];
    let status: ComparisonStatus = 'not_compared';
    let note: string | undefined;
    if (units.length > 1) {
      note = `Different units: ${present.filter((p) => p.unit).map((p) => `${p.unit} on the ${DOC_LABELS[p.document].toLowerCase()}`).join(', ')}`;
      checks.push(`The quantities use different units (${units.join(' and ')}), so they were not compared. Please check them by hand.`);
    } else if (present.length >= 2) {
      for (const p of present) use(p.document, 'totalQuantity', 'Total quantity', p.field, p.unit ? ` ${p.unit}` : '');
      status = new Set(present.map((p) => p.field.value)).size === 1 ? 'match' : 'mismatch';
      if (status === 'mismatch') {
        findings.push({
          id: 'QTY_MISMATCH:totalQuantity', code: 'QTY_MISMATCH', severity: 'high', field: 'totalQuantity', title: 'The total quantity is different',
          explanation: 'The documents state different quantities for the same shipment.',
          values: present.map((p) => value(p.document, p.field, p.unit ? ` ${p.unit}` : '')),
        });
      }
    }
    comparison.push({ field: 'totalQuantity', label: 'Total quantity', status, cells, note });
  }

  // ---- Packages ------------------------------------------------------------------
  {
    const present = numbers('totalPackages');
    const cells = emptyCells();
    for (const p of present) cells[p.document] = formatNumber(p.field.value);
    let status: ComparisonStatus = 'not_compared';
    if (present.length >= 2) {
      for (const p of present) use(p.document, 'totalPackages', 'Number of packages', p.field);
      status = new Set(present.map((p) => p.field.value)).size === 1 ? 'match' : 'mismatch';
      if (status === 'mismatch') {
        findings.push({
          id: 'PACKAGES_MISMATCH:totalPackages', code: 'PACKAGES_MISMATCH', severity: 'medium', field: 'totalPackages', title: 'The number of packages is different',
          explanation: 'The documents state a different number of packages for the same shipment.',
          values: present.map((p) => value(p.document, p.field)),
        });
      }
    }
    comparison.push({ field: 'totalPackages', label: 'Packages', status, cells });
  }

  // ---- Weights --------------------------------------------------------------------
  for (const [name, label] of [['grossWeightKg', 'Gross weight'], ['netWeightKg', 'Net weight']] as const) {
    const present = numbers(name);
    const cells = emptyCells();
    for (const p of present) cells[p.document] = `${formatNumber(p.field.value)} kg`;
    let status: ComparisonStatus = 'not_compared';
    if (present.length >= 2) {
      for (const p of present) use(p.document, name, label, p.field, ' kg');
      const all = present.map((p) => p.field.value);
      const min = Math.min(...all);
      const max = Math.max(...all);
      status = max - min > min * WEIGHT_TOLERANCE + EPSILON ? 'mismatch' : 'match';
      if (status === 'mismatch') {
        findings.push({
          id: `WEIGHT_MISMATCH:${name}`, code: 'WEIGHT_MISMATCH', severity: 'high', field: name, title: `The ${label.toLowerCase()} is different`,
          explanation: `The ${label.toLowerCase()} differs by ${formatNumber(max - min)} kg. A difference of up to 0.5% is accepted.`,
          values: present.map((p) => value(p.document, p.field, ' kg')),
        });
      }
    }
    comparison.push({ field: name, label, status, cells });
  }
  for (const { type, doc } of docs) {
    const net = doc.netWeightKg;
    const gross = doc.grossWeightKg;
    if (net.value === null || gross.value === null) continue;
    use(type, 'netWeightKg', 'Net weight', net, ' kg');
    use(type, 'grossWeightKg', 'Gross weight', gross, ' kg');
    if (net.value > gross.value + EPSILON) {
      findings.push({
        id: `NET_OVER_GROSS:${type}`, code: 'NET_OVER_GROSS', severity: 'high', field: 'netWeightKg', title: `Net weight is greater than gross weight on the ${DOC_LABELS[type].toLowerCase()}`,
        explanation: 'Net weight is the goods without packaging, so it cannot be greater than gross weight.',
        values: [{ ...value(type, net, ' kg'), value: `Net ${formatNumber(net.value)} kg` }, { ...value(type, gross, ' kg'), value: `Gross ${formatNumber(gross.value)} kg` }],
      });
    }
  }

  // ---- Line and total arithmetic -----------------------------------------------------
  for (const { type, doc } of docs) {
    const money = doc.currency.value ? ` ${doc.currency.value}` : '';
    doc.lineItems.forEach((line, i) => {
      const { quantity, unitPrice, lineTotal } = line;
      if (quantity.value === null || unitPrice.value === null || lineTotal.value === null) return;
      use(type, `lineItems[${i}].quantity`, `Quantity on line ${i + 1}`, quantity);
      use(type, `lineItems[${i}].unitPrice`, `Unit price on line ${i + 1}`, unitPrice, money);
      use(type, `lineItems[${i}].lineTotal`, `Line total on line ${i + 1}`, lineTotal, money);
      const expected = quantity.value * unitPrice.value;
      if (Math.abs(expected - lineTotal.value) > MONEY_TOLERANCE + EPSILON) {
        findings.push({
          id: `VALUE_MATH_ERROR:${type}:line${i + 1}`, code: 'VALUE_MATH_ERROR', severity: 'high', field: `lineItems[${i}].lineTotal`, title: `The total of line ${i + 1} is not correct`,
          explanation: `${formatNumber(quantity.value)} x ${formatNumber(unitPrice.value)} is ${formatNumber(expected)}, but the ${DOC_LABELS[type].toLowerCase()} shows ${formatNumber(lineTotal.value)}.`,
          values: [value(type, lineTotal, money)],
        });
      }
    });
    const totals = doc.lineItems.map((l) => l.lineTotal.value);
    if (doc.totalValue.value === null || !totals.length || totals.some((t) => t === null)) continue;
    use(type, 'totalValue', 'Total value', doc.totalValue, money);
    const sum = totals.reduce<number>((a, t) => a + (t ?? 0), 0);
    if (Math.abs(sum - doc.totalValue.value) > MONEY_TOLERANCE + EPSILON) {
      findings.push({
        id: `VALUE_MATH_ERROR:${type}:total`, code: 'VALUE_MATH_ERROR', severity: 'high', field: 'totalValue', title: 'The line totals do not add up to the total value',
        explanation: `The line totals add up to ${formatNumber(sum)}, but the ${DOC_LABELS[type].toLowerCase()} shows a total of ${formatNumber(doc.totalValue.value)}.`,
        values: [value(type, doc.totalValue, money)],
      });
    }
  }

  // ---- HS codes -------------------------------------------------------------------------
  {
    const cells = emptyCells();
    for (const { type, doc } of docs) {
      const codes = [...new Set(doc.lineItems.flatMap((l) => (l.hsCode.value ? [l.hsCode.value] : [])))];
      if (codes.length) cells[type] = codes.join(', ');
    }
    let status: ComparisonStatus = 'not_compared';
    for (let a = 0; a < docs.length; a++) {
      for (let b = a + 1; b < docs.length; b++) {
        const left = docs[a]!;
        const right = docs[b]!;
        for (const [i, j] of pairLines(left.doc.lineItems, right.doc.lineItems)) {
          const x = left.doc.lineItems[i]!;
          const y = right.doc.lineItems[j]!;
          if (x.hsCode.value === null || y.hsCode.value === null) continue;
          use(left.type, `lineItems[${i}].hsCode`, `HS code on line ${i + 1}`, x.hsCode);
          use(right.type, `lineItems[${j}].hsCode`, `HS code on line ${j + 1}`, y.hsCode);
          if (hsAgree(normalizeHs(x.hsCode.value), normalizeHs(y.hsCode.value))) {
            if (status === 'not_compared') status = 'match';
            continue;
          }
          status = 'mismatch';
          findings.push({
            id: `HS_MISMATCH:${left.type}${i + 1}:${right.type}${j + 1}`, code: 'HS_MISMATCH', severity: 'high', field: `lineItems[${i}].hsCode`, title: 'The HS code is different for the same item',
            explanation: `"${x.description.value ?? 'This item'}" has a different HS code on the ${listNames([left.type, right.type])}.`,
            values: [value(left.type, x.hsCode), value(right.type, y.hsCode)],
          });
        }
      }
    }
    comparison.push({ field: 'hsCode', label: 'HS code', status, cells });
  }

  // ---- Shown for reference, no rule compares them ------------------------------------------
  for (const [name, label] of [['totalValue', 'Total value'], ['incoterm', 'Incoterm'], ['documentNumber', 'Document number'], ['documentDate', 'Document date']] as const) {
    const cells = emptyCells();
    for (const { type, doc } of docs) {
      const f = doc[name];
      if (f.value !== null) cells[type] = typeof f.value === 'number' ? `${formatNumber(f.value)}${doc.currency.value ? ` ${doc.currency.value}` : ''}` : f.value;
    }
    comparison.push({ field: name, label, status: 'not_compared', cells, note: 'Shown for reference' });
  }

  // ---- Missing required fields -----------------------------------------------------------------
  for (const { type, doc } of docs) {
    for (const { field, label } of REQUIRED[type]) {
      const missing = field === 'hsCode' ? !doc.lineItems.length || doc.lineItems.some((l) => l.hsCode.value === null) : doc[field].value === null;
      if (!missing) continue;
      findings.push({
        id: `MISSING_FIELD:${type}:${field}`, code: 'MISSING_FIELD', severity: 'low', field, title: `${label} is missing on the ${DOC_LABELS[type].toLowerCase()}`,
        explanation: `No ${label === 'HS code' ? label : label.toLowerCase()} was found on the ${DOC_LABELS[type].toLowerCase()}${field === 'hsCode' && doc.lineItems.length > 1 ? ' for at least one item' : ''}. It could not be compared.`,
        values: [{ document: type, value: 'Not stated', sourceText: null }],
      });
    }
  }

  // ---- Low confidence in a value the rules used --------------------------------------------------
  for (const [key, c] of compared) {
    if (c.field.confidence !== 'low') continue;
    findings.push({
      id: `LOW_CONFIDENCE:${key}`, code: 'LOW_CONFIDENCE', severity: 'low', field: key.slice(key.indexOf('.') + 1), title: `${c.label} on the ${DOC_LABELS[c.document].toLowerCase()} was hard to read`,
      explanation: 'The Reader was not sure about this value. Please compare it with the document yourself.',
      values: [value(c.document, c.field, c.unit)],
    });
  }

  const rank = { high: 0, medium: 1, low: 2 } as const;
  findings.sort((a, b) => rank[a.severity] - rank[b.severity]); // stable: keeps rule order inside a severity
  return { findings, comparison, checks };
}

/** Pairs lines of two documents: same HS code first, then the most similar description. Each line is used once. */
export function pairLines(left: LineItem[], right: LineItem[]): [number, number][] {
  const pairs: [number, number][] = [];
  const usedLeft = new Set<number>();
  const usedRight = new Set<number>();
  const candidates: { i: number; j: number; sameHs: boolean; score: number }[] = [];
  left.forEach((x, i) => right.forEach((y, j) => {
    const sameHs = Boolean(x.hsCode.value && y.hsCode.value) && hsAgree(normalizeHs(x.hsCode.value!), normalizeHs(y.hsCode.value!));
    const score = x.description.value && y.description.value ? similarity(x.description.value, y.description.value) : 0;
    if (sameHs || score >= SIMILAR_DESCRIPTION) candidates.push({ i, j, sameHs, score });
  }));
  candidates.sort((a, b) => Number(b.sameHs) - Number(a.sameHs) || b.score - a.score || a.i - b.i || a.j - b.j);
  for (const { i, j } of candidates) {
    if (usedLeft.has(i) || usedRight.has(j)) continue;
    usedLeft.add(i);
    usedRight.add(j);
    pairs.push([i, j]);
  }
  return pairs;
}
