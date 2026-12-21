import test from 'node:test';
import assert from 'node:assert/strict';

process.env.GEMINI_API_KEY = 'k1,k2,k3';
const { readWith, restMs } = await import('../api/_lib/gemini.js');

const good = JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ is_project_request: true, project_type: 'website', points: [] }) }] } }] });

test('an exhausted key is skipped and remembered', async () => {
  const used = [];
  globalThis.fetch = async (url, init) => {
    const key = init.headers['x-goog-api-key'];
    used.push(key);
    if (key === 'k1') return new Response('{"error":{"details":[{"retryDelay":"40s"}]}}', { status: 429 });
    return new Response(good, { status: 200 });
  };
  const rand = Math.random;
  Math.random = () => 0; // start at k1
  try {
    const a = await readWith('A', 'need a website', null);
    assert.equal(a.ok, true);
    assert.deepEqual(used, ['k1', 'k2']);
    used.length = 0;
    const b = await readWith('A', 'need a website', null);
    assert.equal(b.ok, true);
    assert.deepEqual(used, ['k2'], 'k1 is resting, so the next request never touches it');
  } finally { Math.random = rand; }
});

test('all keys exhausted on one model moves to the fallback model', async () => {
  const seen = [];
  globalThis.fetch = async (url) => {
    seen.push(url);
    if (url.includes('gemini-3.1-flash-lite')) return new Response('{}', { status: 429 });
    return new Response(good, { status: 200 });
  };
  const r = await readWith('B', 'need a website', null);
  assert.equal(r.ok, true);
  assert.equal(seen.filter((u) => u.includes('gemini-3.1-flash-lite')).length, 3, 'every key tried before falling back');
});

test('rest length follows the quota message', () => {
  assert.equal(restMs('"retryDelay": "37s"'), 37000);
  assert.equal(restMs('GenerateRequestsPerDayPerProjectPerModel'), 3600000);
  assert.equal(restMs(''), 60000);
});

test('an overloaded model is left after two 503s', async () => {
  const seen = [];
  globalThis.fetch = async (url) => {
    seen.push(url);
    if (url.includes('gemini-3.5-flash-lite')) return new Response('{}', { status: 503 });
    return new Response(good, { status: 200 });
  };
  const r = await readWith('A', 'need a website', null);
  assert.equal(r.ok, true);
  assert.equal(seen.filter((u) => u.includes('gemini-3.5-flash-lite')).length, 2);
});

test('full Gemini 3 Flash gets minimal thinking, lite models are left alone', async () => {
  const bodies = {};
  globalThis.fetch = async (url, init) => {
    bodies[url.split('/models/')[1].split(':')[0]] = JSON.parse(init.body);
    return new Response(url.includes('gemini-3-flash-preview') ? good : '{}', { status: url.includes('gemini-3-flash-preview') ? 200 : 503 });
  };
  await readWith('B', 'need a website', null);
  assert.equal(bodies['gemini-3-flash-preview'].generationConfig.thinkingConfig.thinkingLevel, 'minimal');
  assert.equal(bodies['gemini-3.1-flash-lite'].generationConfig.thinkingConfig, undefined);
});
