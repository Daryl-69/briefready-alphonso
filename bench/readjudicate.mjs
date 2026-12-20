// node bench/readjudicate.mjs
// After engine changes: rebuild BriefReady's Confirmed lines from the stored run-1 readings, reuse blind
// verdicts by claim signature (results/verdict_map.json + any later packets), and write lines that are new
// or reworded to the next adjudication_input_<k>.json for a fresh blind verdict.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { analyze, compose, mask } from '../public/js/engine/index.js';
import { SLOT_LABEL } from '../public/js/engine/packs.js';

const dir = new URL('./results/', import.meta.url);
const R = (f) => new URL(f, dir);
const J = (f) => JSON.parse(readFileSync(R(f), 'utf8'));
const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
const sig = (id, claim, quote) => `${id}|${norm(claim)}|${norm(quote)}`;

const map = existsSync(R('verdict_map.json')) ? J('verdict_map.json') : {};
const later = readdirSync(dir).map((f) => f.match(/^adjudication_input_(\d+)\.json$/)).filter((m) => m && Number(m[1]) >= 4).map((m) => Number(m[1]));
for (const k of later) {
  if (!existsSync(R(`adjudication_output_${k}.json`))) continue;
  const v = new Map(J(`adjudication_output_${k}.json`).map((o) => [o.n, o.verdict]));
  for (const r of J(`adjudication_input_${k}.json`)) for (const c of r.claims) if (v.has(c.n)) map[sig(r.id, c.claim, c.quote)] = v.get(c.n);
}

const live = J('live_2026-12-20.json');
const requests = new Map(JSON.parse(readFileSync(new URL('./data/pilot/requests_for_readers.json', import.meta.url), 'utf8')).map((r) => [r.id, r.text]));
const now = [];
for (const r of live.runs[0]) {
  const text = requests.get(r.id);
  const v = compose(analyze({ text, readings: r.readings, mode: 'ai' }), undefined, mask(text).unmask);
  for (const it of v.items) if (it.label === 'confirmed') now.push({ id: r.id, field: SLOT_LABEL[it.slot] || it.slot, claim: it.value, quote: it.quote });
}
const tally = { supported: 0, partly: 0, not_supported: 0 };
const fresh = [];
for (const c of now) { const v = map[sig(c.id, c.claim, c.quote)]; if (v) tally[v]++; else fresh.push(c); }
const judged = now.length - fresh.length;
console.log(`confirmed now: ${now.length}; judged: ${judged}; new or reworded: ${fresh.length}`);
console.log(tally, `not supported ${(100 * tally.not_supported / Math.max(1, judged)).toFixed(1)}%, partly ${(100 * tally.partly / Math.max(1, judged)).toFixed(1)}%`);
if (fresh.length) {
  const k = Math.max(3, ...later) + 1;
  let n = 1000 * k;
  const byReq = new Map();
  for (const c of fresh) {
    if (!byReq.has(c.id)) byReq.set(c.id, { id: c.id, text: requests.get(c.id), claims: [] });
    byReq.get(c.id).claims.push({ n: n++, field: c.field, claim: c.claim, quote: c.quote });
  }
  writeFileSync(R(`adjudication_input_${k}.json`), JSON.stringify([...byReq.values()], null, 1));
  console.log(`wrote adjudication_input_${k}.json`);
}
writeFileSync(R('after_fix_confirmed.json'), JSON.stringify({ total: now.length, judged, tally, pending: fresh.length }, null, 1));
