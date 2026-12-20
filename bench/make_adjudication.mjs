// node bench/make_adjudication.mjs
// Builds blind adjudication packets: every claim BriefReady Confirmed, every line only one reader found,
// and every "confirmed" line of the one-prompt baseline, shuffled together without saying which is which.
import { readFileSync, writeFileSync } from 'node:fs';
import { analyze, compose } from '../public/js/engine/index.js';
import { SLOT_LABEL } from '../public/js/engine/packs.js';

const live = JSON.parse(readFileSync(new URL('./results/live_2026-12-20.json', import.meta.url), 'utf8'));
const base = JSON.parse(readFileSync(new URL('./results/baseline_2026-12-20.json', import.meta.url), 'utf8'));
const requests = new Map(JSON.parse(readFileSync(new URL('./data/pilot/requests_for_readers.json', import.meta.url), 'utf8')).map((r) => [r.id, r.text]));

const claims = [];
for (const r of live.runs[0]) {
  const v = compose(analyze({ text: requests.get(r.id), readings: r.readings, mode: 'ai' }));
  for (const it of v.items) {
    if (it.label === 'confirmed') claims.push({ id: r.id, source: 'briefready_confirmed', field: SLOT_LABEL[it.slot] || it.slot, claim: it.value, quote: it.quote });
    if (it.label === 'check' && /^Only Reader/.test(it.why || '')) claims.push({ id: r.id, source: 'single_reader', field: SLOT_LABEL[it.slot] || it.slot, claim: it.value, quote: it.quote });
  }
}
for (const b of base.results) {
  for (const c of b.brief?.confirmed || []) {
    if (!c || typeof c !== 'object') continue;
    claims.push({ id: b.id, source: 'baseline_confirmed', field: 'Requirement', claim: String(c.item || ''), quote: String(c.quote || '') });
  }
}
// seeded shuffle so the packets are reproducible
let seed = 20261220;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
claims.sort(() => rnd() - 0.5);
claims.forEach((c, i) => { c.n = i + 1; });

const key = claims.map(({ n, id, source }) => ({ n, id, source }));
writeFileSync(new URL('./results/adjudication_key.json', import.meta.url), JSON.stringify(key));
for (const part of [0, 1]) {
  const mine = claims.filter((c) => Number(c.id.slice(1)) % 2 === part);
  const byReq = new Map();
  for (const c of mine) {
    if (!byReq.has(c.id)) byReq.set(c.id, { id: c.id, text: requests.get(c.id), claims: [] });
    byReq.get(c.id).claims.push({ n: c.n, field: c.field, claim: c.claim, quote: c.quote });
  }
  writeFileSync(new URL(`./results/adjudication_input_${part + 1}.json`, import.meta.url), JSON.stringify([...byReq.values()], null, 1));
  console.log(`packet ${part + 1}: ${mine.length} claims in ${byReq.size} requests`);
}
console.log('by source:', Object.entries(claims.reduce((m, c) => ((m[c.source] = (m[c.source] || 0) + 1), m), {})));
