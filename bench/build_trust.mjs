// node bench/build_trust.mjs  -> public/data/trust.json (what the Trust Report page shows)
// Combines: the pilot replay (CI), the live BriefBench run, and the blind adjudication when it exists.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';

const R = (f) => new URL(`./results/${f}`, import.meta.url);
const read = (f) => (existsSync(R(f)) ? JSON.parse(readFileSync(R(f), 'utf8')) : null);

const pilot = read('pilot_replay.json');
const live = read('live_2026-12-20.score.json');
const key = read('adjudication_key.json');
const outs = [read('adjudication_output_1.json'), read('adjudication_output_2.json')];

let adjudication = null;
if (key && outs.every(Boolean)) {
  const verdict = new Map(outs.flat().map((o) => [o.n, o.verdict]));
  const by = {};
  for (const k of key) {
    const v = verdict.get(k.n);
    if (!v) continue;
    by[k.source] ??= { total: 0, supported: 0, partly: 0, not_supported: 0 };
    by[k.source].total++;
    by[k.source][v]++;
  }
  const rate = (s, f) => (s ? Math.round((1000 * s[f]) / s.total) / 10 : null);
  adjudication = {
    judged: verdict.size, claims: key.length,
    sources: by,
    notSupportedPct: Object.fromEntries(Object.entries(by).map(([k, s]) => [k, rate(s, 'not_supported')])),
    partlyPct: Object.fromEntries(Object.entries(by).map(([k, s]) => [k, rate(s, 'partly')])),
  };
}

const after = read('after_fix_confirmed.json');
const afterFix = after ? {
  confirmed: after.total, judged: after.judged, ...after.tally,
  notSupportedPct: Math.round((1000 * after.tally.not_supported) / after.judged) / 10,
  partlyPct: Math.round((1000 * after.tally.partly) / after.judged) / 10,
} : null;

const trust = {
  updated: new Date().toISOString().slice(0, 10),
  engine: live?.engine,
  pilot,
  live,
  adjudication,
  afterFix,
  notes: {
    data: '60 real public client requests from Freelancer.com, PeoplePerHour, Guru and Truelancer (collected 17-18 Dec 2026), first ~300 characters of each, names redacted.',
    readers: 'Reader A: Gemini 3.5 Flash-Lite. Reader B: Gemini 3.1 Flash-Lite. Both on Google\'s free tier, temperature 0.',
    adjudicator: 'Blind adjudication by Claude (a different model family from the readers), claims shuffled with their source hidden. AI judgement, not human; human double-coding is planned for Round 3.',
    baseline: 'One prompt to the same model as Reader A: "turn this request into a brief with confirmed, unclear and missing lists".',
  },
};
mkdirSync(new URL('../public/data/', import.meta.url), { recursive: true });
writeFileSync(new URL('../public/data/trust.json', import.meta.url), JSON.stringify(trust, null, 2));
console.log(JSON.stringify({ adjudication: trust.adjudication && { judged: trust.adjudication.judged, notSupportedPct: trust.adjudication.notSupportedPct, partlyPct: trust.adjudication.partlyPct } }, null, 2));
