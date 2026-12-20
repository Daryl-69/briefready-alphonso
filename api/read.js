// POST /api/read  {reader: "A"|"B", text: <masked text>, speakers?: {client: [], mine: []}, avoidModel?: string}
// Returns one reader's reading. Stateless; request bodies are never logged.
import { readWith } from './_lib/gemini.js';

const MAX_CHARS = 12000;
const hits = new Map(); // per-instance soft rate limit: ip -> [timestamps]

function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 30;
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false; // browsers always send Origin on POST; scripts without one are refused
  try {
    const o = new URL(origin);
    return o.host === req.headers.host || o.hostname === 'localhost' || o.hostname === '127.0.0.1';
  } catch { return false; }
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  const chunks = [];
  let size = 0;
  for await (const c of req) { size += c.length; if (size > 64 * 1024) throw new Error('too_large'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

const send = (res, status, obj) => {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(obj));
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' });
  if (!sameOrigin(req)) return send(res, 403, { error: 'forbidden_origin' });
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  if (rateLimited(ip)) return send(res, 429, { error: 'rate_limited' });

  let b;
  try { b = await readBody(req); } catch { return send(res, 400, { error: 'bad_request' }); }
  const reader = b?.reader;
  const text = typeof b?.text === 'string' ? b.text : '';
  if (reader !== 'A' && reader !== 'B') return send(res, 400, { error: 'bad_reader' });
  if (!text.trim()) return send(res, 400, { error: 'empty' });
  if (text.length > MAX_CHARS) return send(res, 413, { error: 'too_long', max: MAX_CHARS });
  const speakers = b.speakers && Array.isArray(b.speakers.client)
    ? { client: b.speakers.client.slice(0, 10).map((s) => String(s).slice(0, 40)), mine: (Array.isArray(b.speakers.mine) ? b.speakers.mine : []).slice(0, 10).map((s) => String(s).slice(0, 40)) }
    : null;
  const avoidModel = typeof b.avoidModel === 'string' ? b.avoidModel.slice(0, 60) : undefined;

  const out = await readWith(reader, text, speakers, { avoidModel });
  if (!out.ok) return send(res, out.error === 'no_key' ? 503 : 502, { error: out.error, attempts: out.attempts });
  return send(res, 200, { reader, model: out.model, ms: out.ms, reading: out.reading, attempts: out.attempts });
}
