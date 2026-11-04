// Thin client for any OpenAI-compatible chat completions API (Meta Llama API,
// Google Gemini's OpenAI endpoint, ...). The API key never leaves the server.
//
// Env: AI_API_KEY / AI_API_BASE_URL / AI_MODEL (the META_* names still work).

function inferProvider(baseUrl) {
  if (/googleapis\.com/.test(baseUrl)) return 'Google Gemini';
  if (/llama\.com/.test(baseUrl)) return 'Meta Llama';
  if (/meta\.ai/.test(baseUrl)) return 'Meta Model API';
  return 'AI';
}

export function metaConfig() {
  const baseUrl = (process.env.AI_API_BASE_URL || process.env.META_API_BASE_URL || 'https://api.llama.com/compat/v1').replace(/\/+$/, '');
  return {
    apiKey: process.env.AI_API_KEY || process.env.META_API_KEY || '',
    baseUrl,
    model: process.env.AI_MODEL || process.env.META_MODEL || 'Llama-4-Maverick-17B-128E-Instruct-FP8',
    provider: process.env.AI_PROVIDER_NAME || inferProvider(baseUrl),
  };
}

export class MetaError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function chat(messages, { maxTokens = 2000, temperature = 0 } = {}) {
  const { apiKey, baseUrl, model, provider } = metaConfig();
  if (!apiKey) throw new MetaError('AI_API_KEY is not configured on the server. Add it to the environment and redeploy.', 503);

  // Retry rate limits and "high demand" errors a couple of times.
  let res;
  let raw = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 55_000);
    try {
      res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages, temperature, max_tokens: maxTokens }),
        signal: controller.signal,
      });
      raw = await res.text();
    } catch (err) {
      throw new MetaError(err.name === 'AbortError' ? `${provider} API request timed out` : `Could not reach ${provider} API: ${err.message}`);
    } finally {
      clearTimeout(timer);
    }
    if (res.status !== 429 && res.status < 500) break;
    if (attempt < 2) await sleep(1500 * (attempt + 1) ** 2);
  }

  if (!res.ok) {
    let detail = raw.slice(0, 300);
    try {
      const j = JSON.parse(raw);
      const e = Array.isArray(j) ? j[0]?.error : j.error;
      detail = e?.message || j.detail || j.message || detail;
    } catch {}
    throw new MetaError(`${provider} API error ${res.status}: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`);
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new MetaError(`${provider} API returned a non-JSON response`);
  }
  // OpenAI-compatible shape, with a fallback for the native Llama API shape.
  const content =
    data.choices?.[0]?.message?.content ??
    data.completion_message?.content?.text ??
    data.completion_message?.content;
  const text = Array.isArray(content) ? content.map((c) => c.text || '').join('') : content;
  if (typeof text !== 'string') throw new MetaError(`${provider} API response had no message content`);
  return { text, model: data.model || model };
}

export function parseJsonObject(text) {
  const t = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const obj = JSON.parse(t.slice(start, end + 1));
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : null;
  } catch {
    return null;
  }
}

/**
 * Ask for JSON; if the answer is not valid (per `validate`), retry once with a
 * corrective message. Throws if the second attempt is still invalid.
 */
export async function chatJson(messages, validate, opts) {
  let attempts = 0;
  let convo = [...messages];
  let lastText = '';
  while (attempts < 2) {
    attempts++;
    const { text, model } = await chat(convo, opts);
    lastText = text;
    const obj = parseJsonObject(text);
    const checked = obj ? validate(obj) : null;
    if (checked) return { data: checked, attempts, model };
    convo = [
      ...messages,
      { role: 'assistant', content: text },
      { role: 'user', content: 'That was not valid JSON with the required keys. Reply again with ONLY the JSON object, no prose, no code fences.' },
    ];
  }
  throw new MetaError(`The model returned invalid JSON twice. Last reply started with: "${lastText.slice(0, 120)}"`);
}

export async function chatText(messages, opts) {
  const { text, model } = await chat(messages, opts);
  return { text: text.trim(), model };
}
