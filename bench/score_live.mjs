// node bench/score_live.mjs bench/results/live_<date>.json
// Scores a BriefBench live run: reliability, latency, labels, agreement, re-run flips,
// and "stated vs not stated" against the 60-request audit's human-readable codes (AI-coded, kappa 0.60).
import { readFileSync, writeFileSync } from 'node:fs';

import { analyze, compose, ENGINE_VERSION } from '../public/js/engine/index.js';
const file = process.argv[2];
const live = JSON.parse(readFileSync(file, 'utf8'));
const requests = new Map(JSON.parse(readFileSync(new URL('./data/pilot/requests_for_readers.json', import.meta.url), 'utf8')).map((r) => [r.id, r.text]));
// re-run the current gate on the stored readings: engine changes are measured without new API calls
for (const run of live.runs) for (const r of run) {
  const an = analyze({ text: requests.get(r.id), readings: r.readings, mode: 'ai' });
  const v = compose(an);
  r.stats = an.stats; r.status = v.status; r.mode = an.mode;
  r.items = v.items.map((it) => ({ label: it.label, slot: it.slot, value: it.value, quote: it.quote, readers: it.readers, why: it.why }));
}
live.engine = ENGINE_VERSION;
const [run1, run2] = live.runs;

const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : 0);
const q = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };

// reliability and latency (the slower of the two parallel readers is what the user waits for)
const all = live.runs.flat();
const both = all.filter((r) => r.ok.A && r.ok.B);
const wait = both.map((r) => Math.max(r.ms.A || 0, r.ms.B || 0));

// labels and agreement (run 1)
const labels = { confirmed: 0, unclear: 0, check: 0, bidder: 0 };
let agreed = 0, differ = 0, single = 0, unverified = 0, verified = 0, notClient = 0;
for (const r of run1) {
  for (const it of r.items) labels[it.label] = (labels[it.label] || 0) + 1;
  agreed += r.stats.agreed; differ += r.stats.differ; single += r.stats.single;
  for (const k of ['A', 'B']) { unverified += r.stats.unverified?.[k] || 0; verified += r.stats.verified?.[k] || 0; notClient += r.stats.notClientLine?.[k] || 0; }
}
const missing = run1.reduce((n, r) => n + Object.values(r.status).filter((s) => s === 'missing').length, 0);
const singleChecks = run1.flatMap((r) => r.items.filter((it) => it.label === 'check' && /^Only Reader/.test(it.why || '')).map((it) => ({ id: r.id, ...it })));

// re-run stability: decision status per pack slot, run 1 vs run 2
let slotsCompared = 0, slotFlips = 0, confirmedCompared = 0, confirmedFlips = 0;
const r2 = new Map(run2.map((r) => [r.id, r]));
for (const a of run1) {
  const b = r2.get(a.id);
  if (!b || !(a.ok.A && a.ok.B && b.ok.A && b.ok.B)) continue;
  for (const [slot, st] of Object.entries(a.status)) {
    if (!(slot in b.status)) continue;
    slotsCompared++;
    if (st !== b.status[slot]) slotFlips++;
    if (st === 'confirmed' || b.status[slot] === 'confirmed') { confirmedCompared++; if (st !== b.status[slot]) confirmedFlips++; }
  }
}

// stated vs not stated against the audit codes
const audit = parseCsv(readFileSync(new URL('./data/request_audit.csv', import.meta.url), 'utf8'));
const FIELDS = {
  deadline_concrete: { slot: 'deadline', stated: (s) => s === 'confirmed' },
  content_owner_stated: { slot: 'content', stated: (s) => s === 'confirmed' || s === 'unclear' },
  done_criteria_stated: { slot: 'done', stated: (s) => s === 'confirmed' || s === 'unclear' },
  platform_tech_stated: { slot: 'platform', stated: (s) => s === 'confirmed' || s === 'unclear' },
  features_stated: { slot: 'features', stated: (s) => s === 'confirmed' || s === 'unclear' },
};
const vsAudit = {};
for (const [field, f] of Object.entries(FIELDS)) {
  let n = 0, confirmedWhenNot = 0, notCount = 0, agreeN = 0, yes = 0, foundYes = 0;
  for (const r of run1) {
    const row = audit.find((x) => x.id === r.id);
    const st = r.status[f.slot];
    if (!row || st == null) continue;
    n++;
    const auditYes = row[field] === 'Y';
    const ours = f.stated(st);
    if (auditYes === ours) agreeN++;
    if (!auditYes) { notCount++; if (st === 'confirmed') confirmedWhenNot++; }
    if (auditYes) { yes++; if (ours) foundYes++; }
  }
  vsAudit[field] = { slot: f.slot, n, agreement: pct(agreeN, n), auditNotStated: notCount, confirmedAnyway: confirmedWhenNot, auditStated: yes, foundByBriefReady: foundYes };
}

const out = {
  date: live.date.slice(0, 10), engine: live.engine, requests: run1.length, runs: live.runs.length,
  models: { A: [...new Set(all.map((r) => r.models.A).filter(Boolean))], B: [...new Set(all.map((r) => r.models.B).filter(Boolean))] },
  reliability: { bothReaders: both.length, reads: all.length, pct: pct(both.length, all.length) },
  latencyMs: { p50: q(wait, 0.5), p90: q(wait, 0.9), max: Math.max(...wait) },
  labels: { ...labels, missing },
  perRequest: { confirmed: +(labels.confirmed / run1.length).toFixed(1), unclear: +(labels.unclear / run1.length).toFixed(1), check: +(labels.check / run1.length).toFixed(1), missing: +(missing / run1.length).toFixed(1) },
  agreement: { agreed, differ, single, agreedPct: pct(agreed, agreed + differ + single) },
  quotes: { verified, unverified, notClientLine: notClient, unverifiedPct: pct(unverified, verified + unverified) },
  singleReadingLines: singleChecks.length,
  rerun: { slotsCompared, slotFlips, slotFlipPct: pct(slotFlips, slotsCompared), confirmedCompared, confirmedFlips, confirmedFlipPct: pct(confirmedFlips, confirmedCompared) },
  vsAudit,
};
writeFileSync(file.replace(/\.json$/, '.score.json'), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') inQ = false; else cell += c; continue; }
    if (c === '"') inQ = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}
