import 'dotenv/config';
import express from 'express';
import { chatJson, chatText, metaConfig, MetaError } from './meta.js';
import {
  extractMessages, validateExtraction, explainMessages, validateExplain, fixMessageMessages,
} from './prompts.js';
import * as store from './store.js';

const app = express();
app.use(express.json({ limit: '60mb' }));

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((err) => {
    const status = err.status || 500;
    if (status >= 500 && !(err instanceof MetaError)) console.error(err);
    res.status(status).json({ error: err.message || 'Server error' });
  });

app.get('/api/health', (req, res) => {
  // storage 'local' tells the browser to keep history in localStorage instead.
  res.json({ ok: true, storage: store.storageBackend() === 'none' ? 'local' : 'server', backend: store.storageBackend(), aiConfigured: Boolean(metaConfig().apiKey) });
});

app.get('/api/config', (req, res) => {
  const { model, baseUrl, apiKey, provider } = metaConfig();
  let apiHost = baseUrl;
  try {
    apiHost = new URL(baseUrl).host;
  } catch {}
  res.json({
    configured: Boolean(apiKey),
    provider,
    apiHost,
    model,
    steps: { extract: model, explain: model, fixMessage: model },
  });
});

// ---- AI steps ---------------------------------------------------------------
app.post('/api/extract', wrap(async (req, res) => {
  const { slot, images, text } = req.body || {};
  if (!['invoice', 'packing', 'origin'].includes(slot)) return res.status(400).json({ error: 'Invalid document slot' });
  const okImages = Array.isArray(images) && images.length >= 1 && images.length <= 4 &&
    images.every((u) => typeof u === 'string' && u.startsWith('data:image/'));
  if (!okImages) return res.status(400).json({ error: 'Provide 1-4 page images as data URLs' });
  const t0 = Date.now();
  const out = await chatJson(extractMessages(slot, images, typeof text === 'string' ? text : ''), validateExtraction, { maxTokens: 2000 });
  res.json({ ...out, ms: Date.now() - t0 });
}));

app.post('/api/explain', wrap(async (req, res) => {
  const { reference, rows, mismatches, risk } = req.body || {};
  if (!Array.isArray(rows) || !Array.isArray(mismatches) || !risk) return res.status(400).json({ error: 'Missing comparison data' });
  const fields = mismatches.map((m) => m.field);
  const t0 = Date.now();
  const out = await chatJson(explainMessages({ reference, rows, mismatches, risk }), (o) => validateExplain(o, fields), { maxTokens: 2000 });
  res.json({ ...out, ms: Date.now() - t0 });
}));

app.post('/api/fix-message', wrap(async (req, res) => {
  const { reference, importer, mismatches } = req.body || {};
  if (!Array.isArray(mismatches) || !mismatches.length) return res.status(400).json({ error: 'No mismatches to report' });
  const out = await chatText(fixMessageMessages({ reference, importer, mismatches }), { maxTokens: 2000, temperature: 0.3 });
  res.json(out);
}));

// ---- Storage ------------------------------------------------------------------
app.get('/api/checks', wrap(async (req, res) => res.json(await store.listChecks())));

app.get('/api/checks/:id', wrap(async (req, res) => {
  if (!store.validId(req.params.id)) return res.status(400).json({ error: 'Bad id' });
  const c = await store.getCheck(req.params.id);
  if (!c) return res.status(404).json({ error: 'Check not found' });
  res.json(c);
}));

app.put('/api/checks/:id', wrap(async (req, res) => {
  if (!store.validId(req.params.id) || req.body?.id !== req.params.id) return res.status(400).json({ error: 'Bad id' });
  res.json(await store.saveCheck(req.body));
}));

app.delete('/api/checks/:id', wrap(async (req, res) => {
  if (!store.validId(req.params.id)) return res.status(400).json({ error: 'Bad id' });
  res.json({ deleted: await store.deleteCheck(req.params.id) });
}));

app.get('/api/test-runs/latest', wrap(async (req, res) => res.json(await store.getTestRun())));
app.put('/api/test-runs/latest', wrap(async (req, res) => res.json(await store.saveTestRun(req.body))));

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

export default app;
