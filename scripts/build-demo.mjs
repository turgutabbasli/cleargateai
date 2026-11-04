// Builds demo/ClearGateAI-demo.html: a single self-contained file that plays
// the 45 s product demo using the REAL output of one ClearGateAI check
// (demo/real-run.json, produced by the MVP with the Meta Model API) and the
// saved live test-set run (demo/test-run.json).
//   node scripts/build-demo.mjs
import fs from 'node:fs';

const run = JSON.parse(fs.readFileSync('demo/real-run.json', 'utf8'));
const tests = JSON.parse(fs.readFileSync('demo/test-run.json', 'utf8'));
let html = fs.readFileSync('demo/template.html', 'utf8');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (v) => (typeof v === 'number' ? v.toLocaleString('en-US') : v);
const DOCS = [
  { key: 'invoice', label: 'Commercial Invoice' },
  { key: 'packing', label: 'Packing List' },
  { key: 'origin', label: 'Certificate of Origin' },
];
const model = run.ai.model;
const sec = (ms) => `${(ms / 1000).toFixed(1)} s`;

const shield = (size) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>`;

// --- upload boxes (scene 2a) ---
const uploadBoxes = DOCS.map((d, i) => {
  const doc = run.documents[d.key];
  const tIn = 6.7 + i * 0.5;
  return `<div class="card upbox" style="left:${i * 588}px">
    <div style="display:flex;align-items:center;gap:12px"><div class="num">${i + 1}</div><div style="font-size:20px;font-weight:700">${d.label}</div></div>
    <div class="drop"><div><div style="font-size:40px">⇪</div>Drag &amp; drop or click to upload<br/><span style="font-size:15px">PDF, JPG or PNG · max 10 MB</span></div></div>
    <div class="thumb" data-in="${tIn}" data-anim="up"><img data-img="${d.key}" alt=""/></div>
    <div class="meta" data-in="${tIn + 0.25}" data-anim="fade">
      <div style="font-size:26px">📄</div>
      <div style="flex:1;min-width:0"><div style="font-size:18px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(doc.name)}</div>
      <div style="font-size:15px;color:var(--t4)">${(doc.size / 1024).toFixed(0)} KB · PDF</div></div>
      <div class="pill" style="color:var(--ok);border-color:rgba(16,185,129,.35);background:rgba(16,185,129,.1);font-size:13px">Ready</div>
    </div>
  </div>`;
}).join('\n');

// --- processing steps (scene 2b) ---
const STEP_LABELS = ['① Reading Commercial Invoice…', '② Reading Packing List…', '③ Reading Certificate of Origin…', '④ Comparing documents…', '⑤ Writing explanation…'];
const steps = STEP_LABELS.map((l, i) => `<div class="step" id="st${i}"><div class="ic"></div><span>${l}</span><span class="tm mono"></span></div>`).join('\n');

// --- document reading columns (scene 2c) ---
const ex = run.extracted;
const docCols = DOCS.map((d, i) => {
  const e = ex[d.key];
  const base = 12.5 + i * 0.35 + 1.0;
  const chips = [
    ['quantity', 'Quantity', e.quantity_units == null ? '—' : `${num(e.quantity_units)} units`],
    ['weight', 'Gross weight', e.gross_weight_kg == null ? '—' : `${num(e.gross_weight_kg)} kg`],
    ['value', 'Total value', e.total_value == null ? '— not stated' : `${e.currency === 'USD' ? '$' : ''}${num(e.total_value)}`],
    ['origin', 'Origin', e.country_of_origin || '—'],
    ['stamp', 'Stamp / signature', e.has_stamp_or_signature ? 'Present' : 'Missing'],
    ['conf', 'AI confidence', e.confidence == null ? '—' : `${Math.round(e.confidence * 100)}%`],
  ];
  const flagged = (f) => run.comparison.rows.find((r) => r.field === f)?.status === 'MISMATCH' && ['quantity', 'value'].includes(f) && e[f === 'quantity' ? 'quantity_units' : 'total_value'] != null;
  return `<div class="doccol" style="left:${i * 590}px">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><span style="font-size:20px;font-weight:700">${d.label}</span><span class="label" style="font-size:12px">${esc(e.document_type)}</span></div>
    <div class="paper"><img data-img="${d.key}" alt=""/><div class="scan" id="scan${i}"></div></div>
    <div class="chips">${chips.map(([f, kk, v], j) => `<div class="chip" data-in="${(base + j * 0.07).toFixed(2)}" data-anim="up"${flagged(f) ? ` data-on="${(14.7).toFixed(2)}"` : ''}><div class="k">${kk}</div><div class="v">${esc(v)}</div></div>`).join('')}</div>
  </div>`;
}).join('\n');

// --- comparison rows (scene 2d) ---
const fmtCell = (r, k) => {
  const v = r.values[k];
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Present' : 'Missing';
  if (r.field === 'value') return `${num(v)} ${r.currencies?.[k] || ''}`.trim();
  if (r.field === 'weight') return `${num(v)} kg`;
  return esc(num(v));
};
const rows = run.comparison.rows.map((r, i) => {
  const bad = r.status === 'MISMATCH';
  const badge = r.status === 'NA' ? '<span class="mb na">N/A</span>' : bad ? '<span class="mb x">MISMATCH</span>' : '<span class="mb m">MATCH</span>';
  const isFlag = (k) => bad && r.values[k] != null && (r.field !== 'stamp' || k === 'origin');
  const isHot = (k) => isFlag(k) && r.values[k] !== r.values.invoice;
  return `<tr data-in="${(15.45 + i * 0.1).toFixed(2)}" data-anim="up"${bad ? ` data-on="${(15.95 + i * 0.08).toFixed(2)}"` : ''}>
    <td style="color:#fff;font-weight:600">${r.label}<small>${esc(r.note)}</small></td>
    ${DOCS.map((d) => `<td class="${isFlag(d.key) ? 'bv' : ''}${isHot(d.key) ? ' hot' : ''}"><span class="hv">${fmtCell(r, d.key)}</span></td>`).join('')}
    <td>${badge}</td></tr>`;
}).join('\n');

// --- rules list (scene 3) ---
const RULES = [['quantity', 'Quantity equal on all documents', 35], ['weight', 'Gross weight within 2%', 30], ['value', 'Value equal where stated', 20], ['origin', 'Origin: invoice = certificate', 15], ['stamp', 'Certificate stamped / signed', 10]];
const rules = RULES.map(([f, label, pts], i) => {
  const bad = run.comparison.rows.find((r) => r.field === f)?.status === 'MISMATCH';
  return `<div class="rule" data-in="${(19.3 + i * 0.25).toFixed(2)}" data-anim="left"><span class="ck ${bad ? 'bad' : 'ok'}">${bad ? '✕' : '✓'}</span>${label}<span class="pt" style="color:${bad ? 'var(--bad)' : 'var(--t4)'}">${bad ? `+${pts}` : '0'}</span></div>`;
}).join('\n');

// --- detect items ---
const detect = run.ai.detect.map((d, i) => `<div class="it" data-in="${(22.2 + i * 1.0).toFixed(2)}" data-anim="up"><b>${esc(d.label)}</b><span>${esc(d.summary)}</span></div>`).join('\n');

// --- systems (scene 4a) ---
const ICON = {
  portal: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="m12 2 8 5H4z"/></svg>',
  truck: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>',
  docs: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>',
};
const systems = [['portal', 'Customs portals'], ['truck', 'Logistics platforms'], ['docs', 'Trade document systems']]
  .map(([ic, l], i) => `<div class="card sys" style="left:${305 + i * 438}px" data-in="${(32.4 + i * 0.25).toFixed(2)}" data-anim="up"><div class="ico">${ICON[ic]}</div>${l}</div>`).join('\n');

// --- voiceover captions [start, end, text] ---
const captions = [
  [0.2, 3.0, 'One wrong number on one document can hold a shipment at the border.'],
  [3.0, 6.0, 'And every day it waits costs real money.'],
  [6.2, 12.2, 'ClearGateAI reads the invoice, packing list and certificate of origin with Meta’s Muse Spark model.'],
  [12.4, 18.0, 'Then it cross-checks every field — here, fifty missing units and a $2,500 value gap.'],
  [18.2, 23.8, 'Every point of the risk score comes from a visible rule. No black box.'],
  [24.0, 30.0, 'The AI copilot explains why it matters — and recommends the next step for the officer.'],
  [32.2, 36.6, 'ClearGateAI is designed as an AI layer on top of existing customs and trade systems.'],
  [36.8, 40.5, 'Our target: 80% less manual checking and 30% fewer clearance delays.'],
  [41.0, 44.8, 'ClearGateAI. Detect. Explain. Recommend.'],
];

const data = {
  images: Object.fromEntries(DOCS.map((d) => [d.key, run.documents[d.key].pages[0]])),
  steps: run.steps.map((s) => ({ key: s.key, ms: s.ms })),
  risk: { score: run.risk.score, level: run.risk.level },
  captions,
};

const rep = {
  __SHIELD_START__: shield(56), __SHIELD_XL__: shield(98), __SHIELD_BIG__: shield(40), __SHIELD__: shield(24),
  __UPLOADBOXES__: uploadBoxes, __STEPS__: steps, __DOCCOLS__: docCols, __ROWS__: rows, __RULES__: rules,
  __DETECT__: detect, __EXPLAIN__: esc(run.ai.explain), __RECOMMEND__: esc(run.ai.recommend), __SYSTEMS__: systems,
  __REF__: esc(run.reference), __IMPORTER__: esc(run.importer), __MODEL__: esc(model), __TOTAL__: sec(run.processingMs),
  __FOUND__: `${tests.summary.found}/${tests.summary.plantedTotal}`, __FALSE__: String(tests.summary.falseAlarms), __AVG__: sec(tests.summary.avgMs),
};
for (const [k, v] of Object.entries(rep)) html = html.split(k).join(v);
html = html.replace('/*__DATA__*/null', JSON.stringify(data));
const left = html.match(/__[A-Z_]+__/g);
if (left) throw new Error('Unreplaced placeholders: ' + [...new Set(left)].join(', '));
fs.writeFileSync('demo/ClearGateAI-demo.html', html);
console.log('Wrote demo/ClearGateAI-demo.html', (html.length / 1024).toFixed(0), 'KB');
