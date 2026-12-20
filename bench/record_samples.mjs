// node bench/record_samples.mjs  (needs GEMINI_API_KEY)
// Runs both live readers on every demo sample and stores the readings in public/samples/recorded.json.
import { writeFileSync, mkdirSync } from 'node:fs';
import { readWith } from '../api/_lib/gemini.js';
import { maskedForReaders, ENGINE_VERSION } from '../public/js/engine/index.js';
import { SAMPLES } from '../public/js/samples.js';

const out = { recordedAt: new Date().toISOString(), engine: ENGINE_VERSION, samples: {} };
for (const s of SAMPLES) {
  const { masked, speakers } = maskedForReaders(s.text, s.mine);
  const [A, B] = await Promise.all([readWith('A', masked, speakers), readWith('B', masked, speakers)]);
  if (!A.ok || !B.ok) { console.error(s.id, 'failed', A.error, B.error); process.exitCode = 1; continue; }
  out.samples[s.id] = {
    A: { model: A.model, ms: A.ms, reading: A.reading },
    B: { model: B.model, ms: B.ms, reading: B.reading },
  };
  console.log(s.id, A.model, A.ms + 'ms', B.model, B.ms + 'ms', A.reading.points.length, B.reading.points.length);
}
mkdirSync(new URL('../public/samples/', import.meta.url), { recursive: true });
writeFileSync(new URL('../public/samples/recorded.json', import.meta.url), JSON.stringify(out, null, 1));
