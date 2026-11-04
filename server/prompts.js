const SLOT_NAMES = {
  invoice: 'Commercial Invoice',
  packing: 'Packing List',
  origin: 'Certificate of Origin',
};

export const EXTRACT_KEYS = [
  'document_type',
  'item_description',
  'quantity_units',
  'gross_weight_kg',
  'total_value',
  'currency',
  'country_of_origin',
  'has_stamp_or_signature',
  'confidence',
];

export function extractMessages(slot, images, text) {
  const expected = SLOT_NAMES[slot] || 'trade document';
  const system = `You are a precise customs document reader. You read one trade document and return ONLY a JSON object with exactly these keys:
{
  "document_type": string,              // what the document actually is, e.g. "Commercial Invoice", "Packing List", "Certificate of Origin"
  "item_description": string | null,
  "quantity_units": number | null,      // total number of units/pieces of goods (not number of cartons, unless only that is given)
  "gross_weight_kg": number | null,     // total GROSS weight converted to kilograms
  "total_value": number | null,         // total invoice/declared value printed on THIS document; null if this document shows no value
  "currency": string | null,            // ISO code, e.g. "AED", "USD", "EUR"
  "country_of_origin": string | null,   // country where the goods were made, full English name
  "has_stamp_or_signature": boolean,    // true only if a visible stamp, seal or signature is present
  "confidence": number                  // 0 to 1, your confidence in this extraction overall
}
Rules: numbers must be plain JSON numbers without thousands separators or units. Use null when a field is not on the document. Never guess values that are not printed. No prose, no markdown, no comments.`;

  const content = [
    {
      type: 'text',
      text: `The user uploaded this as the "${expected}". Extract the fields.${
        text ? `\n\nText layer extracted from the PDF (may be incomplete):\n"""${text.slice(0, 6000)}"""` : ''
      }`,
    },
    ...images.map((url) => ({ type: 'image_url', image_url: { url } })),
  ];
  return [
    { role: 'system', content: system },
    { role: 'user', content },
  ];
}

function num(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (!/\d/.test(String(v))) return null;
  const n = Number(String(v).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
}

function str(v) {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s && !['null', 'n/a', 'none'].includes(s.toLowerCase()) ? s : null;
}

export function validateExtraction(obj) {
  const missing = EXTRACT_KEYS.filter((k) => !(k in obj));
  if (missing.length > 2) return null;
  let conf = num(obj.confidence);
  if (conf !== null && conf > 1 && conf <= 100) conf = conf / 100;
  const stamp = obj.has_stamp_or_signature;
  return {
    document_type: str(obj.document_type),
    item_description: str(obj.item_description),
    quantity_units: num(obj.quantity_units),
    gross_weight_kg: num(obj.gross_weight_kg),
    total_value: num(obj.total_value),
    currency: str(obj.currency)?.toUpperCase() ?? null,
    country_of_origin: str(obj.country_of_origin),
    has_stamp_or_signature: stamp === true || String(stamp).toLowerCase() === 'true',
    confidence: conf === null ? null : Math.max(0, Math.min(1, conf)),
  };
}

export const RECOMMENDATIONS = ['Clear', 'Ask importer to fix documents', 'Hold for inspection'];

export function explainMessages({ reference, rows, mismatches, risk }) {
  const system = `You are a customs compliance copilot. A rules engine has ALREADY compared a shipment's documents. Do not invent new mismatches or values. Return ONLY JSON:
{
  "detect": [ { "field": string, "summary": string, "documents": [string] } ],
  "explain": string,
  "recommend": "Clear" | "Ask importer to fix documents" | "Hold for inspection"
}
- "detect": exactly one entry per mismatch you are given, using the same "field" value; "summary" states the conflicting values in one sentence; "documents" names the documents involved. Empty array if there are no mismatches.
- "explain": 2-3 plain sentences on why these findings matter for customs clearance (or why the shipment looks consistent).
- "recommend": "Clear" fits when there are no mismatches. Isolated clerical errors (e.g. one weight or value typo, a missing stamp) fit "Ask importer to fix documents". Several mismatches, quantity differences that could hide under-declaration, or a high risk score fit "Hold for inspection".
No prose outside the JSON.`;
  const user = `Shipment ${reference}
Risk score: ${risk.score}/100 (${risk.label})
Field comparison (from code):
${JSON.stringify(rows)}
Mismatches found by the rules engine:
${JSON.stringify(mismatches)}`;
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

export function validateExplain(obj, mismatchFields) {
  if (typeof obj.explain !== 'string' || !obj.explain.trim()) return null;
  const rec = RECOMMENDATIONS.find((r) => r.toLowerCase() === String(obj.recommend || '').trim().toLowerCase());
  if (!rec) return null;
  const detect = (Array.isArray(obj.detect) ? obj.detect : [])
    .filter((d) => d && mismatchFields.includes(d.field))
    .map((d) => ({
      field: d.field,
      summary: String(d.summary || '').trim(),
      documents: Array.isArray(d.documents) ? d.documents.map(String) : [],
    }));
  return { detect, explain: obj.explain.trim(), recommend: rec };
}

export function fixMessageMessages({ reference, importer, mismatches }) {
  const system = `You write short, polite, professional messages from a customs compliance desk to an importer, asking them to correct trade documents before clearance. Plain text only (no markdown). Start with a subject line ("Subject: ..."), then a greeting, a numbered list of exactly the corrections given, a request to resubmit corrected documents, and the sign-off "ClearGate compliance desk". Do not invent issues.`;
  const user = `Shipment reference: ${reference}
Importer: ${importer || 'Importer'}
Issues to correct:
${mismatches.map((m, i) => `${i + 1}. ${m.label}: ${m.detail}`).join('\n')}`;
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}
