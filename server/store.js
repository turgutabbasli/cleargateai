// Storage for checks and the latest test run.
//  - Upstash Redis when its env vars are set (used on Vercel)
//  - JSON files in server/data when running locally
//  - "none" on Vercel without Redis: the browser falls back to localStorage
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Redis } from '@upstash/redis';

const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
export const validId = (id) => ID_RE.test(id);

const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = redisUrl && redisToken ? new Redis({ url: redisUrl, token: redisToken }) : null;

export function storageBackend() {
  if (redis) return 'redis';
  if (process.env.VERCEL) return 'none';
  return 'file';
}

// List view omits page images to keep responses small.
function summarize(check) {
  const documents = {};
  for (const [k, d] of Object.entries(check.documents || {})) {
    documents[k] = { name: d.name, size: d.size, type: d.type };
  }
  return { ...check, documents };
}

// Decision updates are sent without page images (to stay under request size
// limits); keep the stored pages in that case.
function mergePages(incoming, existing) {
  if (!existing) return incoming;
  const documents = {};
  for (const [k, d] of Object.entries(incoming.documents || {})) {
    documents[k] = d.pages ? d : { ...d, pages: existing.documents?.[k]?.pages || [], text: existing.documents?.[k]?.text || '' };
  }
  return { ...incoming, documents };
}

// ---- File backend -------------------------------------------------------------
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
const checksDir = path.join(root, 'checks');
const testRunFile = path.join(root, 'test-run-latest.json');

const file = {
  async list() {
    await fs.mkdir(checksDir, { recursive: true });
    const out = [];
    for (const f of (await fs.readdir(checksDir)).filter((n) => n.endsWith('.json'))) {
      try {
        out.push(summarize(JSON.parse(await fs.readFile(path.join(checksDir, f), 'utf8'))));
      } catch {}
    }
    return out.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  },
  async get(id) {
    try {
      return JSON.parse(await fs.readFile(path.join(checksDir, `${id}.json`), 'utf8'));
    } catch {
      return null;
    }
  },
  async save(check) {
    await fs.mkdir(checksDir, { recursive: true });
    const target = path.join(checksDir, `${check.id}.json`);
    await fs.writeFile(`${target}.tmp`, JSON.stringify(check));
    await fs.rename(`${target}.tmp`, target);
  },
  async remove(id) {
    try {
      await fs.unlink(path.join(checksDir, `${id}.json`));
      return true;
    } catch {
      return false;
    }
  },
  async getTestRun() {
    try {
      return JSON.parse(await fs.readFile(testRunFile, 'utf8'));
    } catch {
      return null;
    }
  },
  async saveTestRun(run) {
    await fs.mkdir(root, { recursive: true });
    await fs.writeFile(testRunFile, JSON.stringify(run));
  },
};

// ---- Redis backend ------------------------------------------------------------
const K = { ids: 'cg:ids', check: (id) => `cg:check:${id}`, sum: (id) => `cg:sum:${id}`, testRun: 'cg:testrun' };

const kv = {
  async list() {
    const ids = await redis.zrange(K.ids, 0, -1, { rev: true });
    if (!ids.length) return [];
    return (await redis.mget(...ids.map(K.sum))).filter(Boolean);
  },
  get: (id) => redis.get(K.check(id)),
  async save(check) {
    await redis
      .multi()
      .set(K.check(check.id), check)
      .set(K.sum(check.id), summarize(check))
      .zadd(K.ids, { score: Date.parse(check.createdAt) || Date.now(), member: check.id })
      .exec();
  },
  async remove(id) {
    const [n] = await redis.multi().del(K.check(id), K.sum(id)).zrem(K.ids, id).exec();
    return n > 0;
  },
  getTestRun: () => redis.get(K.testRun),
  saveTestRun: (run) => redis.set(K.testRun, run),
};

function backend() {
  const b = storageBackend();
  if (b === 'redis') return kv;
  if (b === 'file') return file;
  const err = new Error('No server storage configured (add Upstash Redis to the Vercel project)');
  err.status = 503;
  throw err;
}

// ---- Public API -----------------------------------------------------------------
export const listChecks = () => backend().list();
export const getCheck = (id) => backend().get(id);
export const deleteCheck = (id) => backend().remove(id);
export const getTestRun = () => backend().getTestRun();

export async function saveCheck(check) {
  const b = backend();
  const needsPages = Object.values(check.documents || {}).some((d) => !d.pages);
  const merged = needsPages ? mergePages(check, await b.get(check.id)) : check;
  await b.save(merged);
  return { ok: true, id: check.id };
}

export async function saveTestRun(run) {
  await backend().saveTestRun(run);
  return run;
}
