// Replays the Round 1 pilot (60 real requests, two recorded readings, AI-adjudicated)
// through the shipped gate. Used by tests/pilot_replay.test.js and bench/replay_pilot.mjs.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { analyze } from '../public/js/engine/index.js';
import { contentTokens, jaccard, spanOverlap, norm } from '../public/js/engine/text.js';
import { findQuote } from '../public/js/engine/quotes.js';

const dir = join(dirname(fileURLToPath(import.meta.url)), 'data', 'pilot');
const load = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8'));

export const FIELD_SLOT = {
  project_type: 'project', page_count: 'pages', pages: 'pages', features: 'features', content_owner: 'content',
  deadline: 'deadline', budget: 'budget', design_direction: 'design', platform: 'platform', done_criteria: 'done',
  revisions: 'revisions', hosting_domain: 'handover', other_requirements: 'other',
};

const valueText = (field, v) => {
  if (v == null) return '';
  if (field === 'page_count') return `${v} pages`;
  if (Array.isArray(v)) return v.join(', ');
  return String(v).replace(/^other:/, '').replace(/_/g, ' ');
};

/** Pilot form -> reader contract ({is_project_request, project_type, points}). */
export function toReading(form) {
  const points = [];
  for (const [field, slot] of Object.entries(FIELD_SLOT)) {
    const f = form[field];
    if (f == null) continue;
    if (field === 'other_requirements') {
      for (const o of f) if (o && o.quote) points.push({ slot: 'other', value: valueText(field, o.value), quote: o.quote });
      continue;
    }
    if (!f.quote) continue;
    if (Array.isArray(f.value) && (field === 'features' || field === 'pages')) {
      for (const v of f.value) points.push({ slot, value: valueText(field, v), quote: f.quote });
    } else {
      points.push({ slot, value: valueText(field, f.value), quote: f.quote });
    }
  }
  const pt = form.project_type?.value;
  return { is_project_request: true, project_type: ['website', 'web_app', 'mobile_app'].includes(pt) ? pt : (pt === 'design' ? 'logo_branding' : 'other'), points };
}

export function loadPilot() {
  const requests = load('requests_for_readers.json');
  const A = new Map(load('reader_a.json').map((r) => [r.id, r]));
  const B = new Map(load('reader_b.json').map((r) => [r.id, r]));
  const dis = load('disagreements.json');
  const adj = new Map(load('adjudication.json').map((a) => [a.n, a]));
  const agreedVals = load('agreed_values.json');
  const agreedChk = new Map(load('agreed_check.json').map((a) => [a.n, a]));
  return { requests, A, B, dis, adj, agreedVals, agreedChk };
}

/** Run the gate on every pilot request with the recorded readings. */
export function replay(pilot = loadPilot()) {
  const results = new Map();
  for (const r of pilot.requests) {
    const readings = {
      A: { model: 'claude-haiku (pilot)', reading: toReading(pilot.A.get(r.id)) },
      B: { model: 'claude-sonnet (pilot)', reading: toReading(pilot.B.get(r.id)) },
    };
    results.set(r.id, { text: r.text, analysis: analyze({ text: r.text, readings, mode: 'ai' }) });
  }
  return results;
}

/** Is a claim (slot, value, quote) shown as Confirmed in an analysis? */
export function confirmedClaim(analysis, slot, value, quote) {
  const loc = findQuote(analysis.masked, quote);
  for (const it of analysis.items) {
    if (it.label !== 'confirmed' || it.slot !== slot || !it.ms) continue;
    const ov = loc ? spanOverlap(it.ms, [loc.start, loc.end]) : 0;
    const sim = jaccard(contentTokens(it.value), contentTokens(value));
    if (ov > 0 && (sim >= 0.5 || norm(it.value) === norm(value))) return it;
  }
  return null;
}

/** The 8 over-reads the AI adjudicator found in the pilot, as (id, slot, value, quote). */
export function overReads(pilot = loadPilot()) {
  const out = [];
  for (const d of pilot.dis) {
    const a = pilot.adj.get(d.n);
    if (!a?.over_read) continue;
    const wrong = a.verdict === '1' ? d.reading_2 : d.reading_1;
    if (!wrong) continue;
    const slot = FIELD_SLOT[d.field] || 'other';
    const v = Array.isArray(wrong.value) ? wrong.value.map((x) => valueText(d.field, x)).join(', ') : valueText(d.field, wrong.value);
    out.push({ n: d.n, id: d.id, field: d.field, slot, value: v, quote: wrong.quote });
  }
  return out;
}

/** Would a single reader + "quote exists" check have shown this claim as fact? */
export function quoteExists(text, quote) {
  return !!findQuote(text, quote);
}
