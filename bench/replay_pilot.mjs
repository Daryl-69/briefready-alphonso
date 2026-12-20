// node bench/replay_pilot.mjs  -> prints the pilot replay numbers and writes bench/results/pilot_replay.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { loadPilot, replay, overReads, confirmedClaim, quoteExists, FIELD_SLOT } from './pilot.js';

const pilot = loadPilot();
const res = replay(pilot);
const overs = overReads(pilot);

const counts = { confirmed: 0, unclear: 0, check: 0, bidder: 0 };
for (const { analysis } of res.values()) for (const it of analysis.items) counts[it.label]++;

const passQuote = overs.filter((o) => quoteExists(res.get(o.id).text, o.quote)).length;
const leaked = overs.filter((o) => confirmedClaim(res.get(o.id).analysis, o.slot, o.value, o.quote)).length;

const byVerdict = {};
for (const v of pilot.agreedVals) {
  const verdict = pilot.agreedChk.get(v.n)?.verdict || 'unknown';
  const it = confirmedClaim(res.get(v.id).analysis, FIELD_SLOT[v.field] || 'other', String(v.claim), v.quote);
  byVerdict[verdict] ??= { total: 0, confirmed: 0 };
  byVerdict[verdict].total++;
  if (it) byVerdict[verdict].confirmed++;
}

const out = {
  date: new Date().toISOString().slice(0, 10),
  requests: res.size,
  labels: counts,
  overReads: { total: overs.length, passQuoteExists: passQuote, reachConfirmed: leaked },
  agreedValues: byVerdict,
};
mkdirSync(new URL('./results/', import.meta.url), { recursive: true });
writeFileSync(new URL('./results/pilot_replay.json', import.meta.url), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
