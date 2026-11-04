// Rules engine: plain code, no AI. Compares extracted fields across documents
// and computes the risk score.

export const DOCS = [
  { key: 'invoice', label: 'Commercial Invoice', short: 'Invoice' },
  { key: 'packing', label: 'Packing List', short: 'Packing List' },
  { key: 'origin', label: 'Certificate of Origin', short: 'Certificate' },
];
export const docLabel = (key) => DOCS.find((d) => d.key === key)?.label || key;

export const RULES = {
  quantity: { label: 'Quantity mismatch', points: 35 },
  weight: { label: 'Weight mismatch', points: 30 },
  value: { label: 'Value mismatch', points: 20 },
  origin: { label: 'Origin mismatch', points: 15 },
  stamp: { label: 'Missing stamp/signature', points: 10 },
};

export const WEIGHT_TOLERANCE = 0.02;

// Which extracted field each comparison row reads.
export const FIELD_MAP = {
  item: 'item_description',
  quantity: 'quantity_units',
  weight: 'gross_weight_kg',
  value: 'total_value',
  origin: 'country_of_origin',
  stamp: 'has_stamp_or_signature',
};

const ORIGIN_ALIASES = {
  usa: 'united states', us: 'united states', 'united states of america': 'united states',
  uk: 'united kingdom', 'great britain': 'united kingdom', britain: 'united kingdom',
  uae: 'united arab emirates', prc: 'china', "people's republic of china": 'china',
  'peoples republic of china': 'china', swiss: 'switzerland', 'swiss confederation': 'switzerland',
  deutschland: 'germany', 'republic of korea': 'south korea', korea: 'south korea',
  'türkiye': 'turkey', turkiye: 'turkey',
};

export function normalizeCountry(s) {
  if (!s) return null;
  let t = String(s).toLowerCase().replace(/^made in\s+/, '').replace(/[.,]/g, '').replace(/\s+/g, ' ').trim();
  t = t.replace(/^the /, '');
  return ORIGIN_ALIASES[t] || t;
}

const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—');

function presentValues(extracted, fieldKey, docs = ['invoice', 'packing', 'origin']) {
  return docs
    .map((d) => ({ doc: d, v: extracted[d]?.[fieldKey] }))
    .filter((x) => x.v !== null && x.v !== undefined && x.v !== '');
}

export function compareDocuments(extracted) {
  const rows = [];
  const mismatches = [];
  const values = (field) => Object.fromEntries(DOCS.map((d) => [d.key, extracted[d.key]?.[FIELD_MAP[field]] ?? null]));

  // Item: shown for reference, not scored.
  rows.push({ field: 'item', label: 'Item', values: values('item'), status: 'NA', note: 'Shown for reference (not scored)' });

  // Quantity: must be equal across documents.
  {
    const p = presentValues(extracted, FIELD_MAP.quantity);
    let status = 'NA';
    let note = 'Fewer than two documents state a quantity';
    if (p.length >= 2) {
      const distinct = new Set(p.map((x) => x.v));
      status = distinct.size === 1 ? 'MATCH' : 'MISMATCH';
      note = status === 'MATCH' ? 'Equal on all documents' : 'Quantities differ';
      if (status === 'MISMATCH') {
        mismatches.push({
          field: 'quantity', rule: 'quantity', label: RULES.quantity.label,
          detail: p.map((x) => `${docLabel(x.doc)} ${fmt(x.v)} units`).join(' vs '),
          documents: p.map((x) => docLabel(x.doc)),
        });
      }
    }
    rows.push({ field: 'quantity', label: 'Quantity', values: values('quantity'), status, note });
  }

  // Gross weight: mismatch if difference > 2%.
  {
    const p = presentValues(extracted, FIELD_MAP.weight);
    let status = 'NA';
    let note = 'Fewer than two documents state a gross weight';
    if (p.length >= 2) {
      const nums = p.map((x) => x.v);
      const min = Math.min(...nums);
      const max = Math.max(...nums);
      const diff = min > 0 ? (max - min) / min : max > 0 ? Infinity : 0;
      status = diff > WEIGHT_TOLERANCE ? 'MISMATCH' : 'MATCH';
      note = `Max difference ${Number.isFinite(diff) ? (diff * 100).toFixed(1) : '∞'}% (tolerance 2%)`;
      if (status === 'MISMATCH') {
        mismatches.push({
          field: 'weight', rule: 'weight', label: RULES.weight.label,
          detail: `${p.map((x) => `${docLabel(x.doc)} ${fmt(x.v)} kg`).join(' vs ')} (${(diff * 100).toFixed(1)}% apart)`,
          documents: p.map((x) => docLabel(x.doc)),
        });
      }
    }
    rows.push({ field: 'weight', label: 'Gross weight (kg)', values: values('weight'), status, note });
  }

  // Value: must be equal where it appears on more than one document.
  {
    const p = presentValues(extracted, FIELD_MAP.value);
    let status = 'NA';
    let note = 'Value appears on only one document';
    if (p.length >= 2) {
      const base = p[0].v;
      const amountsEqual = p.every((x) => Math.abs(x.v - base) < 0.01);
      const currencies = new Set(p.map((x) => extracted[x.doc]?.currency).filter(Boolean));
      const currencyOk = currencies.size <= 1;
      status = amountsEqual && currencyOk ? 'MATCH' : 'MISMATCH';
      note = status === 'MATCH' ? 'Equal where stated' : !currencyOk ? 'Currencies differ' : 'Values differ';
      if (status === 'MISMATCH') {
        mismatches.push({
          field: 'value', rule: 'value', label: RULES.value.label,
          detail: p.map((x) => `${docLabel(x.doc)} ${fmt(x.v)} ${extracted[x.doc]?.currency || ''}`.trim()).join(' vs '),
          documents: p.map((x) => docLabel(x.doc)),
        });
      }
    }
    const v = values('value');
    rows.push({ field: 'value', label: 'Value', values: v, currencies: Object.fromEntries(DOCS.map((d) => [d.key, extracted[d.key]?.currency ?? null])), status, note });
  }

  // Origin: invoice vs certificate of origin must be equal.
  {
    const inv = extracted.invoice?.country_of_origin;
    const coo = extracted.origin?.country_of_origin;
    let status = 'NA';
    let note = 'Origin missing on invoice or certificate';
    if (inv && coo) {
      status = normalizeCountry(inv) === normalizeCountry(coo) ? 'MATCH' : 'MISMATCH';
      note = 'Invoice vs Certificate of Origin';
      if (status === 'MISMATCH') {
        mismatches.push({
          field: 'origin', rule: 'origin', label: RULES.origin.label,
          detail: `Commercial Invoice "${inv}" vs Certificate of Origin "${coo}"`,
          documents: ['Commercial Invoice', 'Certificate of Origin'],
        });
      }
    }
    rows.push({ field: 'origin', label: 'Origin', values: values('origin'), status, note });
  }

  // Certificate of origin must carry a stamp or signature.
  {
    const has = extracted.origin?.has_stamp_or_signature === true;
    const status = extracted.origin ? (has ? 'MATCH' : 'MISMATCH') : 'NA';
    if (status === 'MISMATCH') {
      mismatches.push({
        field: 'stamp', rule: 'stamp', label: RULES.stamp.label,
        detail: 'Certificate of Origin has no visible stamp or signature',
        documents: ['Certificate of Origin'],
      });
    }
    rows.push({ field: 'stamp', label: 'Stamp/Signature', values: values('stamp'), status, note: 'Required on Certificate of Origin' });
  }

  return { rows, mismatches, risk: scoreRisk(mismatches) };
}

export function riskLevel(score) {
  if (score >= 60) return { level: 'RED', label: 'High risk' };
  if (score >= 25) return { level: 'AMBER', label: 'Needs fix' };
  return { level: 'GREEN', label: 'Low risk' };
}

export function scoreRisk(mismatches) {
  const breakdown = mismatches.map((m) => ({ rule: m.rule, label: RULES[m.rule].label, points: RULES[m.rule].points }));
  const score = Math.min(100, breakdown.reduce((s, b) => s + b.points, 0));
  return { score, breakdown, ...riskLevel(score) };
}
