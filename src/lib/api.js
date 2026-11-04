// Calls to our own backend. The AI API key lives on the server only.

export async function request(method, url, body) {
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Cannot reach the ClearGateAI server. Is it running (npm run dev)?');
  }
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    if (!res.ok) throw new Error(`Server error ${res.status}`);
  }
  if (!res.ok) throw new Error(data?.error || `Server error ${res.status}`);
  return data;
}

export const api = {
  config: () => request('GET', '/api/config'),
  extract: (slot, doc) => request('POST', '/api/extract', { slot, images: doc.pages, text: doc.text || '' }),
  explain: (payload) => request('POST', '/api/explain', payload),
  fixMessage: (payload) => request('POST', '/api/fix-message', payload),
};
