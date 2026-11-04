// The check pipeline shared by New Check, Re-run and the Test Results page:
// 3 × AI vision extraction → code comparison → AI explanation.
import { api } from './api.js';
import { compareDocuments } from './compare.js';

export const STEPS = [
  { key: 'invoice', label: 'Reading Commercial Invoice…' },
  { key: 'packing', label: 'Reading Packing List…' },
  { key: 'origin', label: 'Reading Certificate of Origin…' },
  { key: 'compare', label: 'Comparing documents…' },
  { key: 'explain', label: 'Writing explanation…' },
];

export function createRunState() {
  return { status: {}, times: {}, extracted: {}, extractMeta: {}, comparison: null, ai: null, error: null };
}

const clone = (s) => ({
  ...s,
  status: { ...s.status },
  times: { ...s.times },
  extracted: { ...s.extracted },
  extractMeta: { ...s.extractMeta },
});

/**
 * Runs every step that is not yet done (so calling it again after a failure
 * resumes at the failed step). `onUpdate` receives a fresh copy of the state.
 */
export async function runPipeline({ docs, reference, state, onUpdate = () => {} }) {
  let s = clone(state);
  s.error = null;
  for (const step of STEPS) {
    if (s.status[step.key] === 'done') continue;
    s.status[step.key] = 'running';
    onUpdate(clone(s));
    const t0 = performance.now();
    try {
      if (['invoice', 'packing', 'origin'].includes(step.key)) {
        const r = await api.extract(step.key, docs[step.key]);
        s.extracted[step.key] = r.data;
        s.extractMeta[step.key] = { attempts: r.attempts, model: r.model, ms: r.ms };
      } else if (step.key === 'compare') {
        s.comparison = compareDocuments(s.extracted);
      } else {
        const { rows, mismatches, risk } = s.comparison;
        const r = await api.explain({
          reference,
          rows: rows.map(({ label, values, status, note }) => ({ label, values, status, note })),
          mismatches: mismatches.map(({ field, label, detail, documents }) => ({ field, label, detail, documents })),
          risk: { score: risk.score, label: risk.label },
        });
        // One DETECT entry per rule mismatch: the model's wording where given,
        // the rule engine's own description otherwise.
        const detect = mismatches.map((m) => {
          const d = r.data.detect.find((x) => x.field === m.field);
          return {
            field: m.field,
            label: m.label,
            summary: d?.summary || m.detail,
            documents: d?.documents?.length ? d.documents : m.documents,
          };
        });
        s.ai = { detect, explain: r.data.explain, recommend: r.data.recommend, model: r.model, attempts: r.attempts };
      }
      s.times[step.key] = performance.now() - t0;
      s.status[step.key] = 'done';
      onUpdate(clone(s));
    } catch (err) {
      s.times[step.key] = performance.now() - t0;
      s.status[step.key] = 'failed';
      s.error = { step: step.key, message: err.message };
      onUpdate(clone(s));
      throw Object.assign(new Error(err.message), { state: clone(s) });
    }
  }
  return s;
}

export const totalMs = (state) => STEPS.reduce((sum, st) => sum + (state.times[st.key] || 0), 0);

export function buildCheck({ id, reference, importer, docs, state, previous }) {
  const now = new Date().toISOString();
  const processingMs = Math.round(totalMs(state));
  const documents = Object.fromEntries(
    Object.entries(docs).map(([k, d]) => [k, { name: d.name, size: d.size, type: d.type, pages: d.pages, text: d.text, pageCount: d.pageCount }]),
  );
  const entry = {
    at: now,
    action: previous ? 'Check re-run' : 'Check completed',
    note: `Risk ${state.comparison.risk.score}/100 · AI recommends "${state.ai.recommend}"`,
  };
  return {
    id,
    reference,
    importer: importer || '',
    createdAt: previous?.createdAt || now,
    updatedAt: now,
    processingMs,
    steps: STEPS.map((s) => ({ key: s.key, label: s.label.replace('…', ''), ms: Math.round(state.times[s.key] || 0) })),
    documents,
    extracted: state.extracted,
    extractMeta: state.extractMeta,
    comparison: { rows: state.comparison.rows, mismatches: state.comparison.mismatches },
    risk: state.comparison.risk,
    ai: state.ai,
    decision: 'Pending',
    fixMessage: null,
    holdReason: null,
    activity: [...(previous?.activity || []), entry],
  };
}
