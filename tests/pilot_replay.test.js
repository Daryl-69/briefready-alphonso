// BriefBench replay: the Round 1 pilot's recorded readings run through the shipped gate on every commit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadPilot, replay, overReads, confirmedClaim, quoteExists, FIELD_SLOT } from '../bench/pilot.js';

const pilot = loadPilot();
const results = replay(pilot);
const overs = overReads(pilot);

test('the pilot has 8 adjudicated over-reads', () => {
  assert.equal(overs.length, 8);
});

test('7 of 8 over-reads pass a plain quote-exists check (the problem)', () => {
  const passed = overs.filter((o) => quoteExists(results.get(o.id).text, o.quote)).length;
  assert.ok(passed >= 7, `only ${passed} passed`);
});

test('Support Check: 0 of 8 over-reads reach Confirmed', () => {
  const leaked = overs.filter((o) => confirmedClaim(results.get(o.id).analysis, o.slot, o.value, o.quote));
  assert.deepEqual(leaked.map((o) => `${o.id} ${o.field}: ${o.value}`), []);
});

test('the one agreed value judged "not supported" is not Confirmed', () => {
  const bad = pilot.agreedVals.filter((v) => pilot.agreedChk.get(v.n)?.verdict === 'not_supported');
  assert.equal(bad.length, 1);
  for (const v of bad) {
    const it = confirmedClaim(results.get(v.id).analysis, FIELD_SLOT[v.field] || 'other', String(v.claim), v.quote);
    assert.equal(it, null, `${v.id} ${v.field} "${v.claim}" was confirmed`);
  }
});

test('every analysis is well formed', () => {
  for (const [id, { analysis }] of results) {
    for (const it of analysis.items) {
      assert.ok(['confirmed', 'unclear', 'check', 'bidder'].includes(it.label), `${id} bad label ${it.label}`);
      if (it.label === 'confirmed') {
        assert.ok(it.readers.length === 2, `${id} confirmed with ${it.readers.length} reading(s)`);
        assert.ok(it.quote && analysis.masked.includes(it.quote), `${id} confirmed quote not in text`);
      }
    }
  }
});
