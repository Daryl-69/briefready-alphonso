// Calls one reader model on Google's Gemini API (free tier) with key rotation and fallbacks.
import { READER_INSTRUCTIONS, READER_SCHEMA, buildUserPrompt, sanitizeReading } from '../../public/js/engine/contract.js';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export const READER_MODELS = {
  A: (process.env.READER_A_MODELS || 'gemini-3.5-flash-lite,gemma-4-31b-it,gemini-3-flash-preview').split(',').map((s) => s.trim()).filter(Boolean),
  B: (process.env.READER_B_MODELS || 'gemini-3.1-flash-lite,gemini-3-flash-preview,gemma-4-26b-a4b-it').split(',').map((s) => s.trim()).filter(Boolean),
};

const keys = () => (process.env.GEMINI_API_KEY || '').split(',').map((k) => k.trim()).filter(Boolean);

// Per-instance memory of exhausted keys, so later requests go straight to a key that still has quota.
// Free-tier quotas are per model, so a 429 rests that key for that model only; a rejected key rests for every model.
const restUntil = new Map(); // `${key}|${model}` or `${key}|*` -> timestamp
export const resting = (key, model, now = Date.now()) => (restUntil.get(`${key}|${model}`) || 0) > now || (restUntil.get(`${key}|*`) || 0) > now;
export function rest(key, model, ms) { restUntil.set(`${key}|${model}`, Date.now() + ms); if (restUntil.size > 500) restUntil.clear(); }

// Gemini puts the wait in the 429 body (RetryInfo "retryDelay": "37s"); a daily quota says "PerDay".
export function restMs(msg) {
  if (/PerDay|per day/i.test(msg)) return 60 * 60 * 1000;
  const m = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(msg);
  return m ? Math.min(Math.max(Number(m[1]) * 1000, 5000), 10 * 60 * 1000) : 60 * 1000;
}

// Keys that are not resting for this model, starting at a random one; if all are resting, try them all anyway.
export function keyOrder(ks, model, start) {
  const ring = ks.map((_, i) => ks[(start + i) % ks.length]);
  const fresh = ring.filter((k) => !resting(k, model));
  return fresh.length ? fresh : ring;
}

// Gemma on the Gemini API takes no system instruction and no JSON mode: send it all as one user turn.
const isGemma = (m) => /^gemma/i.test(m);
// Full Gemini 3 Flash models think by default and spend the output budget on it (MAX_TOKENS, cut-off JSON, ~17 s).
export const thinksByDefault = (m) => /^gemini-3/i.test(m) && !/lite/i.test(m);

function body(model, text, speakers) {
  const user = buildUserPrompt(text, speakers);
  if (isGemma(model)) {
    return {
      contents: [{ role: 'user', parts: [{ text: `${READER_INSTRUCTIONS}\n\nReturn only a JSON object: {"is_project_request": boolean, "project_type": one of website|web_app|mobile_app|app|logo_branding|other, "points": [{"slot", "value", "quote"}]}.\n${user}` }] }],
      generationConfig: { temperature: 0, maxOutputTokens: 4096 },
    };
  }
  return {
    systemInstruction: { parts: [{ text: READER_INSTRUCTIONS }] },
    contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 4096, responseMimeType: 'application/json', responseSchema: READER_SCHEMA,
      ...(thinksByDefault(model) ? { thinkingConfig: { thinkingLevel: 'minimal' } } : {}) },
  };
}

/**
 * @param {'A'|'B'} reader
 * @param {string} text masked text
 * @param {object|null} speakers
 * @param {{deadlineMs?: number, avoidModel?: string}} [opts]
 */
export async function readWith(reader, text, speakers, opts = {}) {
  const ks = keys();
  if (!ks.length) return { ok: false, error: 'no_key', attempts: [] };
  const started = Date.now();
  const deadline = started + (opts.deadlineMs ?? 24000);
  const attempts = [];
  const start = Math.floor(Math.random() * ks.length);
  for (const model of READER_MODELS[reader]) {
    if (model === opts.avoidModel) continue;
    let busy = 0; // 503/500 means the model itself is overloaded, so other keys rarely help
    for (const key of keyOrder(ks, model, start)) {
      if (busy >= 2) break;
      const left = deadline - Date.now();
      if (left < 1500) return { ok: false, error: 'timeout', attempts };
      const t0 = Date.now();
      try {
        const r = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify(body(model, text, speakers)),
          signal: AbortSignal.timeout(Math.min(left, 18000)),
        });
        const status = r.status;
        if (status === 429) { rest(key, model, restMs(await r.text().catch(() => ''))); attempts.push({ model, status, ms: Date.now() - t0 }); continue; } // quota used up: next key
        if (status === 503 || status === 500) { busy++; attempts.push({ model, status, ms: Date.now() - t0 }); continue; }
        if (!r.ok) {
          const msg = await r.text().catch(() => '');
          attempts.push({ model, status, ms: Date.now() - t0 });
          if (status === 403 || (status === 400 && /api key|API_KEY|permission/i.test(msg))) { rest(key, '*', 60 * 60 * 1000); continue; } // bad key: rest it, try the next key
          break; // bad model or request: next model
        }
        const j = await r.json();
        const txt = j.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') ?? '';
        const reading = sanitizeReading(txt);
        if (!reading) { attempts.push({ model, status: 'bad_json', ms: Date.now() - t0 }); break; }
        attempts.push({ model, status, ms: Date.now() - t0 });
        // report the model that actually answered, so the gate can tell when A and B are the same model
        return { ok: true, model: j.modelVersion || model, reading, ms: Date.now() - started, attempts };
      } catch (e) {
        attempts.push({ model, status: e.name === 'TimeoutError' ? 'timeout' : 'network', ms: Date.now() - t0 });
      }
    }
  }
  return { ok: false, error: 'unavailable', attempts };
}
