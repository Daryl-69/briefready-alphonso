// node bench/baseline.mjs   (needs GEMINI_API_KEY)
// One-prompt baseline: the same model as Reader A, asked once for a confirmed / unclear / missing brief.
import { readFileSync, writeFileSync } from 'node:fs';

const MODEL = 'gemini-3.5-flash-lite';
const keys = (process.env.GEMINI_API_KEY || '').split(',').map((k) => k.trim()).filter(Boolean);
const requests = JSON.parse(readFileSync(new URL('./data/pilot/requests_for_readers.json', import.meta.url), 'utf8'));
const PROMPT = `You help a freelancer turn a client's project request into a draft brief.
Read the request and return JSON only: {"confirmed": [{"item": "...", "quote": "..."}], "unclear": [{"item": "...", "quote": "..."}], "missing": ["..."]}.
"confirmed" = requirements the client clearly stated, each with the exact words from the request as "quote".
"unclear" = vague or ambiguous wording. "missing" = important decisions the request does not settle.`;

let k = 0;
async function call(text) {
  for (let t = 0; t < 6; t++) {
    const key = keys[k++ % keys.length];
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `${PROMPT}\n\nREQUEST:\n${text}` }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }),
      signal: AbortSignal.timeout(30000),
    }).catch(() => null);
    if (!r || r.status === 429 || r.status >= 500) continue;
    const j = await r.json();
    try { return JSON.parse(j.candidates[0].content.parts.map((p) => p.text).join('')); } catch { return null; }
  }
  return null;
}

const out = [];
for (const r of requests) {
  const b = await call(r.text);
  out.push({ id: r.id, brief: b });
  process.stdout.write(b ? '.' : 'x');
}
writeFileSync(new URL('./results/baseline_2026-12-20.json', import.meta.url), JSON.stringify({ model: MODEL, prompt: PROMPT, results: out }));
console.log(`\n${out.filter((x) => x.brief).length}/${out.length} baseline briefs`);
