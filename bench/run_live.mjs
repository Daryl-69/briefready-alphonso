// node bench/run_live.mjs [runs=2]   (needs GEMINI_API_KEY)
// BriefBench live: both readers on the 60 real requests (300-character excerpts), `runs` times.
// Writes bench/results/live_<date>.json (readings + labels) for the Trust Report.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { readWith } from '../api/_lib/gemini.js';
import { analyze, compose, maskedForReaders, ENGINE_VERSION } from '../public/js/engine/index.js';

const runs = Number(process.argv[2] || 2);
const requests = JSON.parse(readFileSync(new URL('./data/pilot/requests_for_readers.json', import.meta.url), 'utf8'));
const CONC = 3;

async function pool(items, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: CONC }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}

const result = { date: new Date().toISOString(), engine: ENGINE_VERSION, runs: [] };
for (let run = 0; run < runs; run++) {
  const rows = await pool(requests, async (r) => {
    const { masked, speakers } = maskedForReaders(r.text);
    const [A, B] = await Promise.all([readWith('A', masked, speakers), readWith('B', masked, speakers)]);
    const readings = {};
    if (A.ok) readings.A = { model: A.model, ms: A.ms, reading: A.reading };
    if (B.ok) readings.B = { model: B.model, ms: B.ms, reading: B.reading };
    const an = analyze({ text: r.text, readings, mode: 'ai' });
    const v = compose(an);
    process.stdout.write(A.ok && B.ok ? '.' : 'x');
    return {
      id: r.id, ok: { A: A.ok, B: B.ok }, models: { A: A.model, B: B.model }, ms: { A: A.ms, B: B.ms },
      readings, mode: an.mode, type: an.type, stats: an.stats,
      items: v.items.map((it) => ({ label: it.label, slot: it.slot, value: it.value, quote: it.quote, readers: it.readers, why: it.why })),
      status: v.status,
    };
  });
  result.runs.push(rows);
  console.log(`\nrun ${run + 1}: ${rows.filter((x) => x.ok.A && x.ok.B).length}/${rows.length} with both readers`);
}
mkdirSync(new URL('./results/', import.meta.url), { recursive: true });
const file = new URL(`./results/live_${result.date.slice(0, 10)}.json`, import.meta.url);
writeFileSync(file, JSON.stringify(result));
console.log('wrote', file.pathname);
