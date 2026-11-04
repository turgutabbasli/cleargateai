// Local / self-hosted entry: API + built frontend on one port.
import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import app from './app.js';
import { metaConfig } from './meta.js';
import { storageBackend } from './store.js';

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const port = Number(process.env.PORT) || 8787;
app.listen(port, () => {
  const { model, apiKey } = metaConfig();
  console.log(`ClearGateAI API on http://localhost:${port} | model ${model} | key ${apiKey ? 'configured' : 'MISSING'} | storage ${storageBackend()}`);
});
