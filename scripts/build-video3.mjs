// Builds demo/video3/ClearGateAI-3min.html: the 3-minute product video as one
// deterministic HTML timeline. Every animation is anchored to a word in the
// ElevenLabs voiceover (word times from whisper.cpp in demo/video3/words.json).
// Content comes from a real ClearGateAI run (demo/real-run.json), the real AI
// fix-request draft (demo/fix-message.json) and the live test run (demo/test-run.json).
//   node scripts/build-video3.mjs
import fs from 'node:fs';

const run = JSON.parse(fs.readFileSync('demo/real-run.json', 'utf8'));
const tests = JSON.parse(fs.readFileSync('demo/test-run.json', 'utf8'));
const fixMsg = JSON.parse(fs.readFileSync('demo/fix-message.json', 'utf8')).text;
const words = JSON.parse(fs.readFileSync('demo/video3/words.json', 'utf8')).transcription
  .map((w) => ({ text: w.text.trim(), from: w.offsets.from / 1000, to: w.offsets.to / 1000 }))
  .filter((w) => w.text);
const baseCss = fs.readFileSync('demo/template.html', 'utf8').match(/<style>([\s\S]*?)<\/style>/)[1];
let html = fs.readFileSync('demo/video3/template3.html', 'utf8');

// ---------- cue finding on a normalised character stream ----------
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
let stream = '';
const charWord = [];
words.forEach((w, i) => { const n = norm(w.text); stream += n; for (let c = 0; c < n.length; c++) charWord.push(i); });

const CUES = [
  ['p1', ['onewrong']], ['c_pl', ['packinglistsays']], ['c_inv', ['invoicesays']], ['c_waits', ['shipment']], ['c_fees', ['storagefees']],
  ['p2', ['todaycustoms']], ['c_ci', ['commercialinvoice']], ['c_pl2', ['packinglist']], ['c_coo', ['certificateoforigin']], ['c_slow', ['itsslow', 'slow']],
  ['c_miss', ['easytomiss', 'miss']], ['c_under', ['underdeclared', 'declared']],
  ['p3', ['sowebuilt']], ['c_checks', ['itchecks', 'checks']], ['c_detect', ['detect']], ['c_explain', ['explain']], ['c_recommend', ['recommend']],
  ['p4', ['thisistherealproduct', 'thisisthereal']], ['c_ref', ['shipmentreference']], ['c_drop', ['dropin', 'drop']], ['c_image', ['turnseverypage', 'everypage']],
  ['p5', ['whenwepress']], ['c_run', ['pressrun', 'run']], ['c_api', ['metamodelapi', 'modelapi', 'api']],
  ['c_item', ['theitem', 'item']], ['c_qty', ['quantity']], ['c_weight', ['grossweight', 'weight']], ['c_value', ['value']], ['c_origin', ['countryoforigin', 'origin']],
  ['c_stamp', ['stamporsignature', 'stamp']], ['c_conf', ['confidence']],
  ['p6', ['thenplain', 'plainauditable']], ['c_code', ['auditablecode', 'code']], ['c_rq', ['quantitiesmust', 'quantities']], ['c_rw', ['weightsmust', 'weights']],
  ['c_rv', ['valuesmust', 'values']], ['c_ro', ['originmust', 'theorigin']], ['c_rs', ['stamped']], ['c_two', ['twoproblems', '2problems']],
  ['c_fifty', ['fiftymissing', '50missing']], ['c_gap', ['twentyfivehundred', '2500', '2500dollar']],
  ['p7', ['eachfailed']], ['c_q35', ['quantityplus']], ['c_v20', ['valueplus']], ['c_55', ['fiftyfiveoutof', '55outof', 'fiftyfive', '55']],
  ['c_amber', ['amber']], ['c_blackbox', ['noblackbox', 'blackbox']],
  ['p8', ['nexttheai', 'theaicopilot', 'copilot']], ['c_qgap', ['thequantitygap', 'quantitygap']], ['c_vgap', ['thevaluegap', 'valuegap']], ['c_reco', ['itsrecommendation', 'recommendation']],
  ['p9', ['buttheai']], ['c_decides', ['officerdecides', 'decides']], ['c_approve', ['approve']], ['c_hold', ['holdforinspection', 'hold']],
  ['c_fixreq', ['sendafixrequest', 'fixrequest']], ['c_drafts', ['drafts']], ['c_logged', ['everydecision', 'logged']], ['c_pdf', ['pdf']],
  ['p10', ['wedontjust', 'dontjustclaim']], ['c_twelve', ['twelvesynthetic', '12synthetic', 'synthetic']], ['c_tenten', ['tenoutoften', '10outof10', 'outof10']],
  ['c_zero', ['zerofalse', '0false', 'falsealarms']], ['c_twentythree', ['twentythree', '23seconds', '23']],
  ['p11', ['nextwewant', 'wewant']], ['c_layer', ['ailayer', 'layer']], ['c_targets', ['ourtargets', 'targets']], ['c_eighty', ['eightypercent', '80percent', '80']],
  ['c_thirty', ['thirtypercent', '30percent', '30']],
  ['p12', ['cleargateaidetect', 'cleargateai', 'cleargate']], ['c_fd', ['detect']], ['c_fe', ['explain']], ['c_fr', ['recommend']], ['c_baku', ['builtbyour', 'built']],
];

const cues = {};
let cursor = 0;
for (const [name, alts] of CUES) {
  let found = -1;
  for (const a of alts) { const i = stream.indexOf(a, cursor); if (i !== -1 && (found === -1 || i < found)) found = i; }
  if (found === -1) throw new Error(`Cue not found: ${name} (${alts.join(' | ')}) after char ${cursor}`);
  cues[name] = Math.max(0, words[charWord[found]].from - 0.05);
  cursor = found + 1;
}
const audioEnd = words[words.length - 1].to;
const duration = Math.ceil((audioEnd + 2.2) * 10) / 10;

// ---------- content blocks ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (v) => (typeof v === 'number' ? v.toLocaleString('en-US') : v);
const DOCS = [{ key: 'invoice', label: 'Commercial Invoice' }, { key: 'packing', label: 'Packing List' }, { key: 'origin', label: 'Certificate of Origin' }];
const model = run.ai.model;
const sec = (ms) => `${(ms / 1000).toFixed(1)} s`;
const shield = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>`;

const uploadTimes = DOCS.map((_, i) => +(cues.c_drop + 0.2 + i * 0.5).toFixed(2));
const uploadBoxes = DOCS.map((d, i) => {
  const doc = run.documents[d.key];
  return `<div class="card upbox" style="left:${i * 588}px">
    <div style="display:flex;align-items:center;gap:12px"><div class="num">${i + 1}</div><div style="font-size:20px;font-weight:700">${d.label}</div></div>
    <div class="drop"><div><div style="font-size:40px">⇪</div>Drag &amp; drop or click to upload<br/><span style="font-size:15px">PDF, JPG or PNG · max 10 MB</span></div></div>
    <div class="thumb" data-in="${uploadTimes[i]}" data-anim="up"><img data-img="${d.key}" alt=""/></div>
    <div class="meta" data-in="${uploadTimes[i] + 0.25}" data-anim="fade">
      <div style="font-size:26px">📄</div>
      <div style="flex:1;min-width:0"><div style="font-size:18px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(doc.name)}</div>
      <div style="font-size:15px;color:var(--t4)">${(doc.size / 1024).toFixed(0)} KB · PDF</div></div>
      <div class="pill" style="color:var(--ok);border-color:rgba(16,185,129,.35);background:rgba(16,185,129,.1);font-size:13px">Ready</div>
    </div>
  </div>`;
}).join('\n');

const STEP_LABELS = ['① Reading Commercial Invoice…', '② Reading Packing List…', '③ Reading Certificate of Origin…', '④ Comparing documents…', '⑤ Writing explanation…'];
const steps = STEP_LABELS.map((l, i) => `<div class="step" id="st${i}"><div class="ic"></div><span>${l}</span><span class="tm mono"></span></div>`).join('\n');

const ex = run.extracted;
const CHIP_CUES = ['c_qty', 'c_weight', 'c_value', 'c_origin', 'c_stamp', 'c_conf'];
const docCols = DOCS.map((d, i) => {
  const e = ex[d.key];
  const chips = [
    ['Quantity', e.quantity_units == null ? '—' : `${num(e.quantity_units)} units`],
    ['Gross weight', e.gross_weight_kg == null ? '—' : `${num(e.gross_weight_kg)} kg`],
    ['Total value', e.total_value == null ? '— not stated' : `${e.currency === 'USD' ? '$' : ''}${num(e.total_value)}`],
    ['Origin', e.country_of_origin || '—'],
    ['Stamp / signature', e.has_stamp_or_signature ? 'Present' : 'Missing'],
    ['AI confidence', e.confidence == null ? '—' : `${Math.round(e.confidence * 100)}%`],
  ];
  return `<div class="doccol" style="left:${i * 590}px">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><span style="font-size:20px;font-weight:700">${d.label}</span><span class="label" style="font-size:12px" data-in="c_item+${(i * 0.15).toFixed(2)}" data-anim="fade">${esc(e.document_type)}</span></div>
    <div class="paper"><img data-img="${d.key}" alt=""/><div class="scan" id="scan${i}"></div></div>
    <div class="chips">${chips.map(([kk, v], j) => `<div class="chip" data-in="${CHIP_CUES[j]}+${(i * 0.12).toFixed(2)}" data-anim="up"><div class="k">${kk}</div><div class="v">${esc(v)}</div></div>`).join('')}</div>
  </div>`;
}).join('\n');

const ROW_CUE = { item: 'c_code+0.4', quantity: 'c_rq', weight: 'c_rw', value: 'c_rv', origin: 'c_ro', stamp: 'c_rs' };
const ON_CUE = { quantity: 'c_fifty', value: 'c_gap' };
const fmtCell = (r, k) => {
  const v = r.values[k];
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return v ? 'Present' : 'Missing';
  if (r.field === 'value') return `${num(v)} ${r.currencies?.[k] || ''}`.trim();
  if (r.field === 'weight') return `${num(v)} kg`;
  return esc(num(v));
};
const rows = run.comparison.rows.map((r) => {
  const bad = r.status === 'MISMATCH';
  const badge = r.status === 'NA' ? '<span class="mb na">N/A</span>' : bad ? '<span class="mb x">MISMATCH</span>' : '<span class="mb m">MATCH</span>';
  const isFlag = (k) => bad && r.values[k] != null && (r.field !== 'stamp' || k === 'origin');
  const isHot = (k) => isFlag(k) && r.values[k] !== r.values.invoice;
  return `<tr data-in="${ROW_CUE[r.field]}" data-anim="up"${bad ? ` data-on="${ON_CUE[r.field] || 'c_two'}"` : ''}>
    <td style="color:#fff;font-weight:600">${r.label}<small>${esc(r.note)}</small></td>
    ${DOCS.map((d) => `<td class="${isFlag(d.key) ? 'bv' : ''}${isHot(d.key) ? ' hot' : ''}"><span class="hv">${fmtCell(r, d.key)}</span></td>`).join('')}
    <td>${badge}</td></tr>`;
}).join('\n');

const RULES = [['quantity', 'Quantity equal on all documents', 35, 'c_q35'], ['weight', 'Gross weight within 2%', 30, 'p7+0.9'], ['value', 'Value equal where stated', 20, 'c_v20'], ['origin', 'Origin: invoice = certificate', 15, 'p7+1.1'], ['stamp', 'Certificate stamped / signed', 10, 'p7+1.3']];
const rules = RULES.map(([f, label, pts, cue]) => {
  const bad = run.comparison.rows.find((r) => r.field === f)?.status === 'MISMATCH';
  return `<div class="rule" data-in="${cue}" data-anim="left"><span class="ck ${bad ? 'bad' : 'ok'}">${bad ? '✕' : '✓'}</span>${label}<span class="pt" style="color:${bad ? 'var(--bad)' : 'var(--t4)'}">${bad ? `+${pts}` : '0'}</span></div>`;
}).join('\n');

const detect = run.ai.detect.map((d, i) => `<div class="it" data-in="p8+${(0.4 + i * 0.9).toFixed(1)}" data-anim="up"><b>${esc(d.label)}</b><span>${esc(d.summary)}</span></div>`).join('\n');

const ICON = {
  portal: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="m12 2 8 5H4z"/></svg>',
  truck: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/></svg>',
  docs: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#CBD5E1" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>',
};
const systems = [['portal', 'Customs portals'], ['truck', 'Logistics platforms'], ['docs', 'Trade document systems']]
  .map(([ic, l], i) => `<div class="card sys" style="left:${305 + i * 438}px" data-in="p11+${(0.6 + i * 0.3).toFixed(1)}" data-anim="up"><div class="ico">${ICON[ic]}</div>${l}</div>`).join('\n');

const ERR = { quantity: 'Quantity', weight: 'Gross weight', value: 'Value', origin: 'Origin', stamp: 'Missing stamp' };
const testRows = tests.results.map((r, i) => `<tr data-in="c_twelve+${(0.15 + i * 0.18).toFixed(2)}" data-anim="left">
  <td style="color:#fff;font-weight:600">${esc(r.name)}</td>
  <td>${r.planted ? ERR[r.planted] : 'None (clean)'} <span style="color:var(--t4);font-size:14px">· ${esc(r.plantedNote)}</span></td>
  <td>${r.error ? 'failed' : r.planted ? (r.detected ? '<span class="okc">✓</span>' : '<span style="color:var(--bad);font-weight:900">✕</span>') : '<span style="color:var(--t4)">—</span>'}</td>
  <td>${r.error ? '—' : r.falseAlarms.length}</td>
  <td style="text-align:right" class="mono">${r.score ?? '—'}</td>
  <td style="text-align:right;white-space:nowrap" class="mono">${sec(r.ms)}</td></tr>`).join('\n');

const data = {
  duration,
  cues,
  uploadTimes,
  images: Object.fromEntries(DOCS.map((d) => [d.key, run.documents[d.key].pages[0]])),
  steps: run.steps.map((s) => ({ key: s.key, ms: s.ms })),
  risk: { score: run.risk.score, level: run.risk.level },
  audio: process.argv.includes('--with-audio') ? 'vo.mp3' : null,
};

const s = tests.summary;
const rep = {
  __BASECSS__: baseCss,
  __SHIELD_START__: shield(52), __SHIELD_XL__: shield(98), __SHIELD_BIG__: shield(40), __SHIELD__: shield(24),
  __UPLOADBOXES__: uploadBoxes, __STEPS__: steps, __DOCCOLS__: docCols, __ROWS__: rows, __RULES__: rules, __DETECT__: detect,
  __EXPLAIN__: esc(run.ai.explain), __RECOMMEND__: esc(run.ai.recommend), __FIXMSG__: esc(fixMsg), __SYSTEMS__: systems, __TESTROWS__: testRows,
  __REF__: esc(run.reference), __IMPORTER__: esc(run.importer), __MODEL__: esc(model), __TOTAL__: sec(run.processingMs),
  __FOUND__: `${s.found}/${s.plantedTotal}`, __FALSE__: String(s.falseAlarms), __CLEAN__: `${s.cleanPassed}/${s.cleanTotal}`, __AVG__: sec(s.avgMs),
};
for (const [kk, v] of Object.entries(rep)) html = html.split(kk).join(v);
html = html.replace('/*__DATA__*/null', JSON.stringify(data));
const left = html.match(/__[A-Z0-9_]+__/g);
if (left) throw new Error('Unreplaced placeholders: ' + [...new Set(left)].join(', '));
fs.writeFileSync('demo/video3/ClearGateAI-3min.html', html);

// ---------- SRT captions from the script text, timed on the whisper stream ----------
const script = fs.readFileSync('demo/video3/script.txt', 'utf8').replace(/\s+/g, ' ').trim();
const phrases = [];
for (const sentence of script.split(/(?<=[.:?!])\s+/)) {
  const ws = sentence.split(' ');
  for (let i = 0; i < ws.length; i += 8) phrases.push(ws.slice(i, i + 8).join(' '));
}
// numbers are spoken as words in the script but transcribed as digits; align on the
// first and last alphabetic word of each phrase and interpolate when no anchor matches
let cur = 0;
const timed = phrases.map((p) => {
  const ws = p.split(' ').map(norm).filter((w) => /^[a-z]+$/.test(w) && w.length > 2);
  let start = null; let end = null;
  if (ws.length) {
    const i = stream.indexOf(ws[0], cur);
    if (i !== -1 && i - cur < 120) { start = words[charWord[i]].from; cur = i + ws[0].length; }
    const lastW = ws[ws.length - 1]; const j = stream.indexOf(lastW, cur);
    if (j !== -1 && j - cur < 200) { end = words[charWord[j + lastW.length - 1]].to; cur = j + lastW.length; }
  }
  return { p, start, end };
});
for (let i = 0; i < timed.length; i++) {
  if (timed[i].start == null) timed[i].start = i ? timed[i - 1].end : 0;
  if (timed[i].end == null || timed[i].end <= timed[i].start) {
    const nxt = timed.slice(i + 1).find((x) => x.start != null);
    timed[i].end = nxt ? nxt.start - 0.05 : timed[i].start + 2;
  }
}
for (let i = 0; i < timed.length - 1; i++) if (timed[i + 1].start > timed[i].start + 0.3) timed[i].end = timed[i + 1].start - 0.02;
const ts = (x) => { const ms = Math.round(x * 1000); const h = Math.floor(ms / 3600000); const m = Math.floor(ms / 60000) % 60; const s2 = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s2).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
fs.writeFileSync('demo/video3/ClearGateAI-3min.srt', timed.map((x, i) => `${i + 1}\n${ts(x.start)} --> ${ts(Math.max(x.end, x.start + 0.6))}\n${x.p}\n`).join('\n'));

console.log('Wrote ClearGateAI-3min.html', (html.length / 1024).toFixed(0), 'KB · duration', duration, 's');
console.log(Object.entries(cues).map(([kk, v]) => `${kk}=${v.toFixed(2)}`).join(' '));
