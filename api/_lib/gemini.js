// Calls one reader model on Google's Gemini API (free tier) with key rotation and fallbacks.
import { READER_INSTRUCTIONS, READER_SCHEMA, buildUserPrompt, sanitizeReading } from '../../public/js/engine/contract.js';

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export const READER_MODELS = {
  A: (process.env.READER_A_MODELS || 'gemini-3.5-flash-lite,gemini-2.5-flash-lite').split(',').map((s) => s.trim()).filter(Boolean),
  B: (process.env.READER_B_MODELS || 'gemini-3.1-flash-lite,gemma-4-26b-a4b-it,gemini-2.5-flash').split(',').map((s) => s.trim()).filter(Boolean),
};

const keys = () => (process.env.GEMINI_API_KEY || '').split(',').map((k) => k.trim()).filter(Boolean);

// Gemma on the Gemini API takes no system instruction and no JSON mode: send it all as one user turn.
const isGemma = (m) => /^gemma/i.test(m);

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
    generationConfig: { temperature: 0, maxOutputTokens: 4096, responseMimeType: 'application/json', responseSchema: READER_SCHEMA },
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
  let k = Math.floor(Math.random() * ks.length);
  for (const model of READER_MODELS[reader]) {
    if (model === opts.avoidModel) continue;
    for (let tries = 0; tries < Math.min(ks.length, 3); tries++) {
      const left = deadline - Date.now();
      if (left < 1500) return { ok: false, error: 'timeout', attempts };
      const key = ks[k % ks.length];
      k++;
      const t0 = Date.now();
      try {
        const r = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify(body(model, text, speakers)),
          signal: AbortSignal.timeout(Math.min(left, 18000)),
        });
        const status = r.status;
        if (status === 429 || status === 503 || status === 500) { attempts.push({ model, status, ms: Date.now() - t0 }); continue; }
        if (!r.ok) {
          const msg = await r.text().catch(() => '');
          attempts.push({ model, status, ms: Date.now() - t0 });
          if ((status === 400 || status === 403) && /api key|API_KEY|permission/i.test(msg)) continue; // bad key: try the next key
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
