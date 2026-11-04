// Persistence: server-side JSON store when the backend is up, otherwise
// localStorage so History still survives a refresh.
import { request } from './api.js';

const LS_CHECKS = 'cleargate.checks.v1';
const LS_TESTRUN = 'cleargate.testrun.v1';

let modePromise = null;
function mode() {
  if (!modePromise) {
    modePromise = fetch('/api/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => (j?.storage === 'server' ? 'server' : 'local'))
      .catch(() => 'local');
  }
  return modePromise;
}
export const storageMode = mode;

function readLocal() {
  try {
    return JSON.parse(localStorage.getItem(LS_CHECKS) || '{}');
  } catch {
    return {};
  }
}

function writeLocal(map) {
  try {
    localStorage.setItem(LS_CHECKS, JSON.stringify(map));
  } catch {
    // Quota exceeded: drop page images (keep all data) and try again.
    const slim = Object.fromEntries(
      Object.entries(map).map(([id, c]) => [id, {
        ...c,
        documents: Object.fromEntries(Object.entries(c.documents || {}).map(([k, d]) => [k, { ...d, pages: [] }])),
      }]),
    );
    localStorage.setItem(LS_CHECKS, JSON.stringify(slim));
  }
}

export async function listChecks() {
  if ((await mode()) === 'server') return request('GET', '/api/checks');
  return Object.values(readLocal()).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export async function getCheck(id) {
  if ((await mode()) === 'server') return request('GET', `/api/checks/${encodeURIComponent(id)}`);
  const c = readLocal()[id];
  if (!c) throw new Error('Check not found');
  return c;
}

/**
 * `withPages: false` sends the check without page images (the server keeps the
 * stored ones). Used for decision updates so requests stay small.
 */
export async function saveCheck(check, { withPages = true } = {}) {
  if ((await mode()) === 'server') {
    const body = withPages ? check : {
      ...check,
      documents: Object.fromEntries(Object.entries(check.documents).map(([k, { pages, text, ...d }]) => [k, d])),
    };
    await request('PUT', `/api/checks/${encodeURIComponent(check.id)}`, body);
    return check;
  }
  const map = readLocal();
  map[check.id] = check;
  writeLocal(map);
  return check;
}

export async function deleteCheck(id) {
  if ((await mode()) === 'server') return request('DELETE', `/api/checks/${encodeURIComponent(id)}`);
  const map = readLocal();
  delete map[id];
  writeLocal(map);
  return { deleted: true };
}

export async function getLatestTestRun() {
  if ((await mode()) === 'server') return request('GET', '/api/test-runs/latest');
  try {
    return JSON.parse(localStorage.getItem(LS_TESTRUN) || 'null');
  } catch {
    return null;
  }
}

export async function saveTestRun(run) {
  if ((await mode()) === 'server') return request('PUT', '/api/test-runs/latest', run);
  localStorage.setItem(LS_TESTRUN, JSON.stringify(run));
  return run;
}

export function newId() {
  const rand = Math.random().toString(36).slice(2, 8);
  return `chk_${Date.now().toString(36)}${rand}`;
}

export async function nextReference() {
  const year = new Date().getFullYear();
  let max = 0;
  try {
    for (const c of await listChecks()) {
      const m = String(c.reference || '').match(new RegExp(`^SHP-${year}-(\\d+)$`));
      if (m) max = Math.max(max, Number(m[1]));
    }
  } catch {}
  return `SHP-${year}-${String(max + 1).padStart(4, '0')}`;
}
