// BriefReady UI. Every string from the client or a model is inserted as text, never as HTML.
import {
  analyze, compose, newDecisions, briefMarkdown, maskedForReaders, parseThread, guessMine,
  ENGINE_VERSION, SLOT_LABEL, TAG_LABEL, mask, hash,
} from './engine/index.js';
import { SAMPLES } from './samples.js';
import { icon } from './icons.js';

const MAX = 12000;
const $ = (s, el = document) => el.querySelector(s);
const PROPS = new Set(['value', 'checked', 'disabled', 'hidden', 'selected', 'open']);
/** replaceChildren that skips null/false (replaceChildren would print "null"). */
const fill = (el, ...kids) => el.replaceChildren(...kids.flat(3).filter((k) => k != null && k !== false));

function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (PROPS.has(k)) el[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat(3)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const LABEL = { confirmed: 'Confirmed', unclear: 'Unclear', missing: 'Missing', check: 'Check', bidder: 'Not scope' };
const tag = (kind, text) => h('span', { class: `tag t-${kind}` }, icon(kind === 'bidder' ? 'bidder' : kind), text ?? LABEL[kind]);
const prov = (t) => (t ? h('span', { class: `prov p-${t}` }, TAG_LABEL[t]) : null);
const slotName = (s) => SLOT_LABEL[s] || 'Other details';
const isPhone = () => window.matchMedia('(max-width: 899px)').matches;

function modelName(m) {
  if (!m) return 'unknown model';
  return m.replace(/^models\//, '').replace(/-/g, ' ').replace(/\b(gemini|gemma|flash|lite|pro|latest|it)\b/gi, (w) => (w.toLowerCase() === 'it' ? 'IT' : w[0].toUpperCase() + w.slice(1)))
    .replace(/Flash Lite/, 'Flash-Lite').replace(/\(pilot\)/, '(pilot)');
}

// ---------- storage (best effort; the app works without it) ----------
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode or full */ } },
};
const SESSION_KEY = 'briefready.session.v2';
const CACHE_KEY = 'briefready.cache.v2';
function cacheGet(key) { return (store.get(CACHE_KEY) || {})[key] || null; }
function cacheSet(key, val) {
  const c = store.get(CACHE_KEY) || {};
  c[key] = val;
  const keys = Object.keys(c);
  while (keys.length > 20) delete c[keys.shift()];
  store.set(CACHE_KEY, c);
}

// ---------- state ----------
const state = {
  text: '', mode: 'ai', mine: null, readings: {}, source: '', analysis: null, view: null,
  unmask: (s) => s, d: newDecisions(), tab: 'review', focus: null, busy: false,
  readerStatus: {}, errors: {}, force: false, editing: null,
};

const input = $('#input');
let recordedPromise = null;
async function loadRecorded(id) {
  recordedPromise ??= fetch('samples/recorded.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const rec = await recordedPromise;
  return rec?.samples?.[id] ? { readings: rec.samples[id], at: rec.recordedAt } : null;
}

// ---------- compose screen ----------
function initCompose() {
  fill($('#sample-chips'), ...SAMPLES.map((s) => h('button', {
    class: 'chip', type: 'button', 'aria-pressed': 'false', dataset: { sample: s.id },
    onclick: (e) => {
      input.value = s.text;
      state.mine = s.mine || null; state.minePicked = !!s.mine;
      document.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === e.currentTarget)));
      onInput();
      input.focus();
    },
  }, s.label)));

  fill($('#legend-list'), 
    h('li', null, tag('confirmed'), h('span', null, 'Both readings agree on the client\'s own words. Shown with a double underline.')),
    h('li', null, tag('unclear'), h('span', null, 'The client said it, but vaguely: "modern", "ASAP", "around 15k". Highlighted.')),
    h('li', null, tag('missing'), h('span', null, 'A decision the request never settles. There is nothing to quote, so it becomes a question.')),
    h('li', null, tag('check'), h('span', null, 'Only one reading found it, or the two differ. You decide; it is never sent to the client. Dashed underline.')),
  );
  fill($('#steps'), 
    step('shield', 'Mask', 'Emails, phone numbers, UPI IDs and links are replaced in your browser before anything is sent.'),
    step('doc', 'Read twice', 'Two different AI models read the request separately. Each must quote the client\'s exact words.'),
    step('confirmed', 'Check in code', 'Code, not AI, checks that every quote exists, that both readings agree, and flags vague, hedged or relative wording.'),
    step('send', 'Ask once', 'Open decisions become one short message, ordered by how often each gap started a real dispute.'),
  );

  input.addEventListener('input', onInput);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(); });
  document.querySelectorAll('input[name="mode"]').forEach((r) => r.addEventListener('change', () => { state.mode = r.value; renderDisclosure(); }));
  $('#analyze').addEventListener('click', () => run());
  fill($('#back'), icon('back'), 'New request');
  $('#back').addEventListener('click', () => { history.length > 1 && location.hash === '#brief' ? history.back() : showCompose(); });
  renderDisclosure();

  let saved = store.get(SESSION_KEY);
  if (saved && (!saved.at || Date.now() - saved.at > 7 * 864e5)) { try { localStorage.removeItem(SESSION_KEY); localStorage.removeItem(CACHE_KEY); } catch { /* ignore */ } saved = null; }
  if (saved?.text && saved.v === ENGINE_VERSION) {
    input.value = saved.text;
    state.mine = saved.mine || null;
    if (saved.mode) { state.mode = saved.mode; const r = $(`input[name="mode"][value="${saved.mode}"]`); if (r) r.checked = true; renderDisclosure(); }
    $('#resume-row').hidden = false;
  }
  $('#forget').addEventListener('click', () => {
    try { localStorage.removeItem(SESSION_KEY); localStorage.removeItem(CACHE_KEY); } catch { /* ignore */ }
    $('#resume-row').hidden = true; input.value = ''; onInput(); toast('Removed from this device');
  });
  $('#resume').addEventListener('click', () => {
    if (state.view) { showResult(); renderAll(false); }
    else if (saved?.text) resume(saved);
  });
  onInput();
}

function step(ic, title, body) {
  return h('li', null, h('h3', null, icon(ic), title), h('p', null, body));
}

function renderDisclosure() {
  const ai = state.mode === 'ai';
  fill($('#disclosure'), icon('shield'), h('span', null, ai
    ? 'Emails, phone numbers, UPI IDs and links are masked in your browser first. The masked text goes to Google\'s free Gemini API, which may use it to improve its products. Names and addresses are not masked. For confidential work, choose Rules only.'
    : 'Nothing leaves your browser. Only exact patterns (numbers, money, dates, named platforms and features) can be Confirmed, so more items will need your check.'));
}

function onInput() {
  const t = input.value;
  const count = $('#count');
  count.textContent = `${t.length.toLocaleString('en-IN')} / 12,000 characters`;
  count.classList.toggle('over', t.length > MAX);
  if (t.trim()) $('#compose-error').textContent = '';
  const th = parseThread(t);
  const box = $('#speakers');
  const show = th.isThread || th.format === 'email';
  box.hidden = !show;
  if (!show) { state.mine = null; return; }
  const names = th.speakers.map((s) => s.name);
  if (state.mine && !state.mine.every((n) => names.includes(n))) state.mine = null;
  // emails: the quoted part is usually the freelancer's earlier message; chats: the user must say who they are
  if (!state.mine && th.format === 'email') { state.mine = guessMine(th); state.minePicked = true; }
  if (!state.mine) { state.mine = th.speakers.filter((sp) => /^(me|you|freelancer)$/i.test(sp.name)).map((sp) => sp.name); state.minePicked = state.mine.length > 0; }
  $('#speakers p').textContent = th.format === 'email'
    ? 'Email with quoted text detected. Tick the parts written by you, so only the client\'s words count.'
    : 'Chat detected. Tick your own name, so only the client\'s lines count.';
  fill($('#speaker-list'), ...th.speakers.map((s) => h('label', null,
    h('input', { type: 'checkbox', checked: state.mine.includes(s.name), onchange: (e) => {
      state.mine = e.target.checked ? [...new Set([...state.mine, s.name])] : state.mine.filter((n) => n !== s.name);
      state.minePicked = true; $('#compose-error').textContent = '';
    } }),
    `${s.name} is me`, h('span', { class: 'count' }, ` (${s.count} ${s.count === 1 ? 'message' : 'messages'})`))),
    th.format === 'email' ? null : h('button', { class: 'btn link', type: 'button', onclick: () => {
      state.mine = []; state.minePicked = true; $('#compose-error').textContent = '';
      document.querySelectorAll('#speaker-list input').forEach((c) => { c.checked = false; });
      toast('All lines count as the client\'s');
    } }, 'None of these is me'));
}

function showError(msg) { $('#compose-error').textContent = msg; input.focus(); }

// ---------- run ----------
let runSeq = 0;
async function run(opts = {}) {
  const myRun = ++runSeq;
  const text = input.value;
  if (!text.trim()) return showError('Paste a client message first, or pick a sample.');
  if (text.length > MAX) return showError(`That is ${text.length.toLocaleString('en-IN')} characters. Trim it to 12,000 or fewer; keep the client's messages.`);
  state.text = text;
  state.d = newDecisions();
  state.focus = null; state.editing = null; state.force = !!opts.force; state.errors = {};
  state.mode = $('input[name="mode"]:checked')?.value || 'ai';
  const th = parseThread(text);
  if (th.isThread && th.format !== 'email' && th.speakers.length >= 2 && !state.minePicked) {
    return showError('Tick your own name in the chat first, so your lines are not counted as the client\'s.');
  }
  const mine = th.isThread || th.format === 'email' ? (state.mine ?? []) : [];
  state.mineUsed = mine;
  state.readings = {}; state.source = '';
  showResult();
  setTab('review');

  if (state.mode === 'ai') {
    const { masked, speakers } = maskedForReaders(text, mine);
    const key = `${ENGINE_VERSION}:${hash(masked + '|' + JSON.stringify(speakers))}`;
    const sample = SAMPLES.find((s) => s.text === text);
    const sampleMine = sample ? (sample.mine ?? (parseThread(sample.text).format === 'email' ? guessMine(parseThread(sample.text)) : [])) : null;
    const rec = sample && !opts.live && JSON.stringify(mine) === JSON.stringify(sampleMine) ? await loadRecorded(sample.id) : null;
    const cached = !opts.live && cacheGet(key);
    if (myRun !== runSeq) return; // a newer run started while this one waited
    if (rec) { state.readings = rec.readings; state.source = 'recorded'; state.recordedAt = rec.at; }
    else if (cached) { state.readings = cached; state.source = 'cache'; }
    else {
      state.busy = true;
      renderLoading();
      if (masked.length > MAX) { state.busy = false; showCompose(); return showError('After masking, the text is over 12,000 characters. Trim it a little.'); }
      const readings = await readBoth(masked, speakers);
      if (myRun !== runSeq) return; // the user started something else meanwhile
      state.readings = readings;
      state.busy = false;
      if (state.readings.A && state.readings.B) cacheSet(key, state.readings);
      state.source = 'live';
    }
  }
  finish(true);
}

function finish(animate) {
  state.unmask = mask(state.text).unmask;
  state.analysis = analyze({ text: state.text, readings: state.readings, mode: state.mode, mine: state.mineUsed, force: state.force });
  recompute();
  renderAll(animate);
  saveSession();
}

function resume(saved) {
  state.text = saved.text; input.value = saved.text;
  state.mode = saved.mode || 'ai';
  state.mineUsed = saved.mineUsed || [];
  state.readings = saved.readings || {};
  state.source = saved.source || 'cache';
  state.force = !!saved.force;
  state.d = Object.assign(newDecisions(), saved.d || {});
  showResult();
  setTab('review');
  finish(false);
}

async function readBoth(masked, speakers) {
  const out = {};
  state.readerStatus = { A: 'busy', B: 'busy' };
  renderReaders();
  await Promise.all(['A', 'B'].map(async (k) => {
    try {
      const r = await fetch('api/read', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reader: k, text: masked, speakers }), signal: AbortSignal.timeout(32000),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.reading) { out[k] = { model: j.model, reading: j.reading, ms: j.ms }; state.readerStatus[k] = 'ok'; }
      else { state.readerStatus[k] = 'fail'; state.errors[k] = j.error || `HTTP ${r.status}`; }
    } catch (e) {
      state.readerStatus[k] = 'fail'; state.errors[k] = e.name === 'TimeoutError' ? 'timeout' : 'network';
    }
    renderReaders();
  }));
  return out;
}

function recompute() {
  state.view = compose(state.analysis, state.d, state.unmask);
}

let saveTimer = 0;
function saveSession() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => store.set(SESSION_KEY, {
    v: ENGINE_VERSION, at: Date.now(), text: state.text, mode: state.mode, mine: state.mine, mineUsed: state.mineUsed,
    readings: state.readings, source: state.source, d: state.d, force: state.force,
  }), 250);
}

// ---------- views ----------
function showResult() {
  $('#compose').hidden = true;
  $('#result').hidden = false;
  if (location.hash !== '#brief') history.pushState({ v: 'brief' }, '', '#brief');
  window.scrollTo({ top: 0 });
}
function showCompose() {
  $('#result').hidden = true;
  $('#compose').hidden = false;
  if (location.hash === '#brief') history.replaceState(null, '', location.pathname + location.search);
  $('#resume-row').hidden = !state.view;
  input.focus();
}
window.addEventListener('popstate', () => { if (location.hash !== '#brief') showCompose(); else if (state.view) { $('#compose').hidden = true; $('#result').hidden = false; } });

function renderLoading() {
  fill($('#summary'), );
  fill($('#banners'), );
  fill($('#doc'), document.createTextNode(state.text));
  fill($('#doc-key'), );
  fill($('#tab-review'), 
    h('p', { class: 'tab-intro' }, 'Two readers are reading the masked request on their own. This usually takes 2 to 5 seconds.'),
    h('div', { class: 'skeleton', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i')));
  fill($('#tab-brief'), );
  fill($('#tab-questions'), );
  renderReaders();
}

function renderAll(animate) {
  renderSummary();
  renderReaders();
  renderBanners();
  renderDoc(animate);
  renderReview();
  renderBrief();
  renderQuestions();
  renderTabBadges();
}

function renderSummary() {
  const c = state.view.counts;
  const pill = (kind, n, label) => { const el = tag(kind, `${n} ${label}`); if (!n) el.classList.add('zero'); return el; };
  fill($('#summary'), pill('confirmed', c.confirmed, 'confirmed'), pill('unclear', c.unclear, 'unclear'),
    pill('missing', c.missing, 'missing'), pill('check', c.check, 'to check'));
}

function renderReaders() {
  const el = $('#readers');
  const dot = (s) => h('span', { class: `dot ${s === 'busy' ? 'busy' : s === 'ok' ? '' : 'off'}`, 'aria-hidden': 'true' });
  if (state.busy) {
    fill(el, dot(state.readerStatus.A), `Reader A ${state.readerStatus.A === 'ok' ? 'done' : state.readerStatus.A === 'fail' ? 'failed' : 'reading'}`,
      dot(state.readerStatus.B), `Reader B ${state.readerStatus.B === 'ok' ? 'done' : state.readerStatus.B === 'fail' ? 'failed' : 'reading'}`);
    return;
  }
  if (!state.analysis) { fill(el, ); return; }
  if (state.mode === 'rules') { fill(el, icon('shield'), 'Rules only. Nothing left your browser.'); return; }
  const A = state.readings.A, B = state.readings.B;
  const part = (r, k) => h('span', { class: 'reader' }, dot(r ? 'ok' : 'off'),
    r ? `${k}: ${modelName(r.model)}${r.ms ? ` (${(r.ms / 1000).toFixed(1)} s)` : ''}` : `${k}: no answer`);
  const bits = [part(A, 'Reader A'), part(B, 'Reader B')];
  if (state.source === 'recorded') bits.push(h('button', { class: 'btn link', type: 'button', onclick: () => run({ live: true }) }, icon('reset'), 'Run live'));
  if (state.source === 'cache') bits.push(h('span', null, ' (saved on this device)'), h('button', { class: 'btn link', type: 'button', onclick: () => run({ live: true }) }, icon('reset'), 'Read again'));
  fill(el, ...bits);
}

function renderBanners() {
  const out = [];
  const an = state.analysis;
  if (!an.gate.isProject) {
    out.push(h('div', { class: 'banner' }, icon('info'), h('span', null,
      an.gate.reason === 'job_ad' ? 'This looks like a job advert for an employee, not a project request.'
        : an.gate.reason === 'recipe' ? 'This looks like a recipe, not a project request.'
          : 'This does not look like a project request.', ' Nothing below should be used as a brief.'),
    h('button', { class: 'btn small', type: 'button', onclick: () => run({ force: true }) }, 'Analyze anyway')));
  }
  if (state.mode === 'ai' && state.source === 'live' && (!state.readings.A || !state.readings.B)) {
    const errs = Object.values(state.errors).map(String);
    const why = errs.some((e) => e === 'no_key')
      ? 'The AI readers are not switched on for this deployment yet (no API key), so this is a rules-only reading. The samples show recorded two-reader results.'
      : errs.some((e) => /rate|429|unavailable|timeout/i.test(e)) ? 'The free AI tier is busy right now.' : 'An AI reader could not be reached.';
    out.push(h('div', { class: 'banner' }, icon('unclear'), h('span', null, `${why} Try again in a minute, or use Rules only.`),
      h('button', { class: 'btn small', type: 'button', onclick: () => run({ live: true }) }, icon('reset'), 'Try again')));
  }
  for (const b of an.banners) out.push(h('div', { class: 'banner' }, icon('unclear'), h('span', null, b.text)));
  if (state.source === 'recorded') {
    out.push(h('div', { class: 'banner info' }, icon('info'), h('span', null,
      `Sample request: these two readings were recorded from the live models${state.recordedAt ? ` on ${new Date(state.recordedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}, so the sample opens instantly. The checks below run live in your browser.`)));
  }
  fill($('#banners'), ...out);
}

// The original text, marked up: double underline = read twice, dashed = one reading, highlight = vague.
function renderDoc(animate) {
  const text = state.text;
  const marks = [];
  for (const it of state.view.items) {
    if (!it.span) continue;
    const [s, e] = it.phraseSpan || it.span;
    if (e > s) marks.push({ s, e, label: it.label, id: it.id });
  }
  const mine = [];
  const th = parseThread(text);
  if (th.isThread || th.format === 'email') {
    const mset = new Set(state.mineUsed || []);
    for (const seg of th.segments) if (seg.speaker && mset.has(seg.speaker)) mine.push([seg.start, seg.end]);
  }
  const cuts = new Set([0, text.length]);
  for (const m of marks) { cuts.add(m.s); cuts.add(m.e); }
  for (const [a, b] of mine) { cuts.add(a); cuts.add(b); }
  const pts = [...cuts].filter((x) => x >= 0 && x <= text.length).sort((a, b) => a - b);
  const nodes = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (b <= a) continue;
    const chunk = text.slice(a, b);
    const cover = marks.filter((m) => m.s <= a && m.e >= b);
    const isMine = mine.some(([x, y]) => x <= a && y >= b);
    if (isMine && mine.some(([x]) => x === a)) nodes.push(h('span', { class: 'mine-note' }, 'your line'));
    if (!cover.length) { nodes.push(isMine ? h('span', { class: 'mine' }, chunk) : document.createTextNode(chunk)); continue; }
    const has = (l) => cover.some((m) => m.label === l);
    const cls = has('unclear') ? 'm-unclear' : has('confirmed') ? 'm-confirmed' : has('check') ? 'm-check' : 'm-bidder';
    const ids = cover.map((m) => m.id);
    const label = has('unclear') ? 'Unclear' : has('confirmed') ? 'Confirmed' : has('check') ? 'Check' : 'Not scope';
    nodes.push(h('span', {
      class: `mk ${cls}${isMine ? ' mine' : ''}${ids.includes(state.focus) ? ' is-focus' : ''}`, dataset: { ids: ids.join(' ') },
      title: label, role: 'button', tabindex: '0',
      onclick: (e) => focusItem(e.currentTarget.dataset.ids.split(' ')[0], 'doc'),
      onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); focusItem(e.currentTarget.dataset.ids.split(' ')[0], 'doc'); } },
    }, chunk));
  }
  // merge neighbours with the same look so underlines run unbroken
  const merged = [];
  for (const n of nodes) {
    const prev = merged[merged.length - 1];
    if (prev && n.nodeType === 1 && prev.nodeType === 1 && n.classList.contains('mk') && prev.classList.contains('mk') && n.className === prev.className) {
      prev.textContent += n.textContent;
      prev.dataset.ids = [...new Set([...(prev.dataset.ids || '').split(' '), ...(n.dataset.ids || '').split(' ')])].join(' ');
      continue;
    }
    merged.push(n);
  }
  nodes.length = 0; nodes.push(...merged);
  const doc = $('#doc');
  doc.classList.remove('drawn');
  fill(doc, ...nodes);
  if (animate) requestAnimationFrame(() => doc.classList.add('drawn'));
  fill($('#doc-key'), 
    h('span', null, h('span', { class: 'm-confirmed' }, 'read twice')),
    h('span', null, h('span', { class: 'm-check' }, 'one reading')),
    h('span', null, h('span', { class: 'm-unclear' }, 'vague')),
    mine.length ? h('span', null, h('span', { class: 'mine' }, 'your own lines (not counted)')) : null);
}

function focusItem(id, from) {
  state.focus = id;
  document.querySelectorAll('.doc .mk').forEach((m) => m.classList.toggle('is-focus', (m.dataset.ids || '').split(' ').includes(id)));
  if (from === 'doc') {
    if (state.tab !== 'review') setTab('review');
    const card = document.getElementById(`item-${id}`);
    document.querySelectorAll('.item.is-focus').forEach((c) => c.classList.remove('is-focus'));
    if (card) { card.classList.add('is-focus'); card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); card.focus({ preventScroll: true }); }
  } else {
    if (isPhone()) setTab('original');
    const mk = [...document.querySelectorAll('.doc .mk')].find((m) => (m.dataset.ids || '').split(' ').includes(id));
    if (mk) mk.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}

// ---------- review tab ----------
function renderReview() {
  const v = state.view;
  const groups = [];
  const qRank = rankMap();
  if (v.checks.length) {
    groups.push(group('check', 'Needs your check', v.checks.length,
      'Only one reading found these, or the two readings differ. Keep, swap or discard each one. They are never sent to the client.',
      v.checks.map((it) => card(it, 'check', qRank))));
  }
  groups.push(group('unclear', 'Unclear wording', v.unclear.length, 'The client said these, but in words that can mean different things.',
    v.unclear.map((it) => card(it, 'unclear', qRank))));
  groups.push(group('missing', 'Missing decisions', v.missing.length, 'Decisions the request never settles. Each one becomes a question for the client.',
    v.missing.length ? [h('div', { class: 'rows missing-rows' }, v.missing.map((it) => {
      const r = qRank.get(it.slot);
      return h('div', { class: 'row missing-row' }, h('div', { class: 'k' }, slotName(it.slot)),
        h('div', { class: 'v' }, h('span', null, 'Not stated')),
        h('div', { class: 'ops' }, h('button', { class: 'btn link', type: 'button', onclick: () => setTab('questions') }, r ? `Question ${r}` : 'Not asked yet')));
    }))] : []));
  const bySlot = new Map();
  for (const it of v.confirmed) { if (!bySlot.has(it.slot)) bySlot.set(it.slot, []); bySlot.get(it.slot).push(it); }
  groups.push(group('confirmed', 'Confirmed', v.confirmed.length, 'Read the same way by two independent readings, quoting the client\'s own words.',
    [...bySlot].map(([slot, list]) => list.length === 1 ? card(list[0], 'confirmed', qRank) : slotCard(slot, list))));
  if (v.bidder.length) {
    groups.push(group('bidder', 'Requirements for the freelancer', v.bidder.length, 'About who should bid, not about the project. Kept out of the scope.',
      v.bidder.map((it) => card(it, 'bidder', qRank))));
  }
  fill($('#tab-review'), ...groups);
}

function rankMap() {
  const m = new Map();
  let n = 0;
  for (const q of state.view.questions) if (q.include) { n++; for (const s of q.slots) m.set(s, n); }
  return m;
}

function group(kind, title, n, lead, cards) {
  return h('section', { class: 'group', 'aria-label': title },
    h('h3', null, tag(kind, title), h('span', { class: 'n' }, String(n))),
    h('p', { class: 'lead' }, lead),
    cards.length ? h('div', { class: 'items' }, cards) : h('p', { class: 'empty' }, kind === 'confirmed' ? 'Nothing is confirmed yet. That is normal for a short request.' : 'None.'));
}

function readersText(it) {
  const r = it.readers || [];
  if (it.tag === 'added') return null;
  if (r.includes('A') && r.includes('B')) return h('span', { class: 'meta' }, icon('confirmed'), 'read twice');
  if (r.includes('R') && r.length === 2) return h('span', { class: 'meta' }, icon('confirmed'), `Reader ${r[0]} + rule reader`);
  if (r.length === 1 && r[0] === 'R') return h('span', { class: 'meta' }, 'rule reader');
  if (r.length === 1 && (r[0] === 'A' || r[0] === 'B')) return h('span', { class: 'meta' }, `Reader ${r[0]} only`);
  if (r[0] === 'rules') return h('span', { class: 'meta' }, 'word rules');
  return null;
}

function card(it, kind, qRank) {
  const actions = [];
  if (kind === 'check') {
    actions.push(h('button', { class: 'btn small', type: 'button', onclick: () => decide(it.id, 'keep') }, icon('confirmed'), 'Keep'));
    if (it.alt) actions.push(h('button', { class: 'btn small', type: 'button', onclick: () => decide(it.id, 'alt:1') }, 'Use the other reading'));
    actions.push(h('button', { class: 'btn small danger', type: 'button', onclick: () => decide(it.id, 'drop') }, icon('close'), 'Discard'));
  }
  if ((kind === 'unclear' || kind === 'missing') && state.view.status[it.slot] !== 'confirmed') {
    const r = qRank.get(it.slot);
    actions.push(h('span', { class: 'why' }, r ? `Asked as question ${r}.` : 'Not in the client message yet.'));
    actions.push(h('button', { class: 'btn link', type: 'button', onclick: () => setTab('questions') }, 'See questions'));
  }
  if (it.span) actions.push(h('button', { class: 'btn link', type: 'button', onclick: () => focusItem(it.id, 'card') }, icon('locate'), 'Show in text'));
  return h('article', { class: `item i-${kind}${state.focus === it.id ? ' is-focus' : ''}`, id: `item-${it.id}`, tabindex: '-1' },
    h('div', { class: 'item-head' }, h('span', { class: 'slot' }, slotName(it.slot)), kind === 'confirmed' ? prov(it.tag) : null, readersText(it)),
    kind === 'missing' ? h('p', { class: 'value' }, 'Not stated')
      : same(it.value, it.quote) ? h('p', { class: 'quote' }, it.quote)
        : h('p', { class: 'value' }, it.value, it.alt && kind === 'check' ? h('span', { class: 'why' }, ` / other reading: ${it.alt}`) : null),
    it.quote && kind !== 'missing' && !same(it.value, it.quote) ? h('p', { class: 'quote' }, it.quote) : null,
    it.why ? h('p', { class: 'why' }, it.why) : null,
    actions.length ? h('div', { class: 'item-actions' }, actions) : null);
}

const squash = (x) => String(x || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const same = (a, b) => !!a && !!b && squash(a) === squash(b);

function slotCard(slot, list) {
  const quotes = [...new Set(list.filter((it) => !same(it.value, it.quote)).map((it) => it.quote).filter(Boolean))];
  return h('article', { class: `item i-confirmed${list.some((it) => it.id === state.focus) ? ' is-focus' : ''}`, id: `item-${list[0].id}`, tabindex: '-1' },
    h('div', { class: 'item-head' }, h('span', { class: 'slot' }, slotName(slot)), readersText(list[0])),
    h('ul', { class: 'values' }, list.map((it) => h('li', { id: `item-${it.id}`, tabindex: '-1' }, h('span', null, it.value), prov(it.tag),
      it.span ? h('button', { class: 'btn link', type: 'button', 'aria-label': `Show "${it.value}" in the text`, onclick: () => focusItem(it.id, 'card') }, icon('locate')) : null))),
    quotes.map((q) => h('p', { class: 'quote' }, q)));
}

function decide(id, what) {
  state.d.checks[id] = what;
  update();
  toast(what === 'drop' ? 'Discarded' : 'Kept as "You checked"');
}

function update() {
  recompute();
  renderSummary();
  renderDoc(false);
  renderReview();
  renderBrief();
  renderQuestions();
  renderTabBadges();
  saveSession();
}

// ---------- brief tab ----------
function renderBrief() {
  const v = state.view;
  const slots = [...new Set(v.confirmed.map((c) => c.slot))];
  const rows = [];
  for (const slot of slots) for (const c of v.confirmed.filter((x) => x.slot === slot)) rows.push(briefRow(c));

  const title = h('input', { type: 'text', class: 'brief-title', value: state.d.headline ?? `Project brief (draft): ${cap(v.headline)}`, 'aria-label': 'Brief title',
    oninput: (e) => { state.d.headline = e.target.value; saveSession(); } });

  const tbc = v.tbc.map((t) => h('div', { class: 'row tbc' },
    h('div', { class: 'k' }, t.label),
    h('div', { class: 'v' }, t.status === 'assumed' ? 'Assumed, to confirm' : 'To be confirmed', t.note ? h('small', null, t.note) : null),
    h('div', { class: 'ops' }, t.status === 'assumed' ? null : h('button', { class: 'btn link', type: 'button', onclick: () => prefillAdd(t.slot) }, icon('plus'), 'Add my assumption'))));

  const slotSel = h('select', { id: 'add-slot', 'aria-label': 'Which part of the brief' },
    [...new Set([...state.analysis.pack, 'pages', 'features', 'deliverables', 'constraints', 'other'])].map((s) => h('option', { value: s }, slotName(s))));
  const addIn = h('input', { type: 'text', id: 'add-value', placeholder: 'e.g. Live by 31 January', 'aria-label': 'Your detail',
    onkeydown: (e) => { if (e.key === 'Enter') addDetail(); } });
  const checklist = v.checklist.length
    ? h('ul', { class: 'check-list' }, v.checklist.map((c) => h('li', { class: c.ticked ? 'done' : '' }, h('label', null,
      h('input', { type: 'checkbox', checked: c.ticked, onchange: (e) => { state.d.ticked[c.id] = e.target.checked; update(); } }),
      h('span', null, c.text), prov(c.tag)))))
    : h('p', { class: 'empty' }, 'No confirmed deliverables yet. Pages, features and deliverables appear here once they are confirmed.');

  fill($('#tab-brief'), 
    h('div', { class: 'brief-head' }, title, h('p', { class: 'tab-intro' }, 'Built only from Confirmed lines. Click any line to edit it; anything you add is tagged and sent to the client as an assumption to confirm.')),
    h('section', { class: 'group' }, h('h3', null, 'Confirmed requirements'),
      rows.length ? h('div', { class: 'rows' }, rows) : h('p', { class: 'empty' }, 'Nothing confirmed yet.')),
    h('section', { class: 'group' }, h('h3', null, 'Deliverables checklist'), checklist),
    h('section', { class: 'group' }, h('h3', null, 'To be confirmed'), tbc.length ? h('div', { class: 'rows' }, tbc) : h('p', { class: 'empty' }, 'Every decision in the checklist is settled.')),
    h('section', { class: 'group', id: 'add-section' }, h('h3', null, 'Add a detail you know'),
      h('div', { class: 'add-form' }, slotSel, addIn, h('button', { class: 'btn', type: 'button', onclick: addDetail }, icon('plus'), 'Add'),
        h('p', { class: 'hint' }, 'Tagged "You added". It stays out of "Client said" and goes into the client message under "Please confirm my assumptions".'))),
    v.bidder.length ? h('section', { class: 'group' }, h('h3', null, 'Requirements for the freelancer (not scope)'),
      h('div', { class: 'rows' }, v.bidder.map((b) => h('div', { class: 'row' }, h('div', { class: 'k' }, 'Bidder requirement'), h('div', { class: 'v' }, b.value), h('div'))))) : null,
    h('details', { class: 'orig' }, h('summary', null, 'Original request'), h('pre', null, state.text)),
    h('div', { class: 'copybar' },
      h('button', { class: 'btn primary', type: 'button', onclick: () => copyText(currentMarkdown(), 'Brief') }, icon('copy'), 'Copy brief'),
      h('button', { class: 'btn', type: 'button', onclick: downloadBrief }, icon('download'), 'Download .md'),
      h('span', { class: 'note' }, 'Markdown with tags and quotes, for you or your team.')));
}

function briefRow(c) {
  const editing = state.editing === c.id;
  if (editing) {
    const inp = h('input', { type: 'text', value: c.value, 'aria-label': `Edit ${slotName(c.slot)}`,
      onkeydown: (e) => { if (e.key === 'Enter') save(); if (e.key === 'Escape') { state.editing = null; renderBrief(); } } });
    const save = () => {
      const val = inp.value.trim();
      if (val) {
        if (c.tag === 'added') { const a = state.d.added.find((x) => x.id === c.id); if (a) a.value = val; }
        else state.d.edits[c.id] = val;
      }
      state.editing = null; update();
    };
    queueMicrotask(() => { inp.focus(); inp.select(); });
    return h('div', { class: 'row' }, h('div', { class: 'k' }, slotName(c.slot)), h('div', { class: 'v' }, inp, c.quote ? h('small', null, `Client's words: "${c.quote}"`) : null),
      h('div', { class: 'ops' }, h('button', { class: 'btn small primary', type: 'button', onclick: save }, 'Save'),
        h('button', { class: 'btn small', type: 'button', onclick: () => { state.editing = null; renderBrief(); } }, 'Cancel')));
  }
  return h('div', { class: 'row' },
    h('div', { class: 'k' }, slotName(c.slot)),
    h('div', { class: 'v' }, h('span', null, c.value), c.quote ? h('small', null, `"${c.quote}"`) : null, c.originalValue ? h('small', null, `Was: ${c.originalValue}`) : null),
    h('div', { class: 'ops' }, prov(c.tag),
      h('button', { class: 'btn link', type: 'button', 'aria-label': `Edit ${slotName(c.slot)}`, onclick: () => { state.editing = c.id; renderBrief(); } }, icon('edit')),
      h('button', { class: 'btn link danger', type: 'button', 'aria-label': `Remove ${slotName(c.slot)}`, onclick: () => removeLine(c) }, icon('close'))));
}

function removeLine(c) {
  if (c.tag === 'added') state.d.added = state.d.added.filter((a) => a.id !== c.id);
  else state.d.removed.push(c.id);
  update();
  toast('Removed from the brief');
}

function prefillAdd(slot) {
  const sel = $('#add-slot');
  if (sel) { sel.value = slot; $('#add-value').focus(); $('#add-section').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}

function addDetail() {
  const slot = $('#add-slot').value;
  const value = $('#add-value').value.trim();
  if (!value) { $('#add-value').focus(); return; }
  state.d.added.push({ id: `add-${Date.now().toString(36)}`, slot, value });
  update();
  toast('Added as "You added"');
}

function currentMarkdown() {
  const md = briefMarkdown(state.view, state.text);
  return state.d.headline ? md.replace(/^# .*$/m, () => `# ${state.d.headline}`) : md;
}

function downloadBrief() {
  const blob = new Blob([currentMarkdown()], { type: 'text/markdown;charset=utf-8' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `brief-${new Date().toISOString().slice(0, 10)}.md` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- questions tab ----------
function renderQuestions() {
  queueMicrotask(() => autosizeAll($('#tab-questions')));
  const v = state.view;
  let n = 0;
  const cards = v.questions.map((q) => {
    const rank = q.include ? ++n : null;
    const setQ = (patch) => { state.d.questions[q.key] = { ...(state.d.questions[q.key] || {}), ...patch }; };
    const text = h('textarea', { class: 'q-text', rows: '2', value: q.text, 'aria-label': `Question about ${slotName(q.slots[0]).toLowerCase()}`,
      oninput: (e) => { autosize(e.target); setQ({ text: e.target.value }); softUpdate(); } });
    const opts = h('div', { class: 'opts' }, q.options.map((o, k) => h('label', null, `${'ABC'[k]})`,
      h('textarea', { class: 'opt', rows: '1', value: o, 'aria-label': `Option ${'ABC'[k]}`, oninput: (e) => {
        autosize(e.target);
        const options = [...(state.d.questions[q.key]?.options || q.options)]; options[k] = e.target.value; setQ({ options }); softUpdate();
      } }))));
    if (!q.include) {
      return h('div', { class: 'q off compact' }, h('div', { class: 'q-head' },
        h('label', { class: 'ask' }, h('input', { type: 'checkbox', checked: false, onchange: (e) => { setQ({ include: e.target.checked }); update(); } }), 'Ask'),
        h('span', { class: 'slot' }, slotName(q.slots[0])), h('span', { class: 'q-line' }, q.text),
        h('span', { class: 'status' }, tag(q.status === 'unclear' ? 'unclear' : q.status === 'check' ? 'check' : 'missing'))));
    }
    return h('div', { class: `q${q.include ? '' : ' off'}` },
      h('div', { class: 'q-head' },
        h('span', { class: 'rank', 'aria-hidden': 'true' }, rank ? `${rank}.` : ''),
        h('label', { class: 'ask' }, h('input', { type: 'checkbox', checked: q.include, onchange: (e) => { setQ({ include: e.target.checked }); update(); } }), 'Ask'),
        h('span', { class: 'slot' }, slotName(q.slots[0]) + (q.slots.length > 1 ? ` and ${slotName(q.slots[1]).toLowerCase()}` : '')),
        h('span', { class: 'status' }, tag(q.status === 'unclear' ? 'unclear' : q.status === 'check' ? 'check' : 'missing'))),
      text, opts, q.why ? h('p', { class: 'why' }, q.why) : null);
  });

  const msg = h('textarea', { class: 'message', id: 'message', value: v.clientMessage, 'aria-label': 'Message to the client',
    oninput: (e) => { state.d.clientMessage = e.target.value; $('#reset-msg').hidden = false; refreshLinks(e.target.value); saveSession(); } });
  const waHref = `https://wa.me/?text=${encodeURIComponent(v.clientMessage)}`;
  const mailHref = `mailto:?subject=${encodeURIComponent('A few questions before I quote')}&body=${encodeURIComponent(v.clientMessage)}`;
  fill($('#tab-questions'), 
    h('p', { class: 'tab-intro' }, 'Ordered by how often each gap started a real dispute in the 60 freelancer stories we studied. The first five are ticked. Edit anything before you send it.'),
    h('section', { class: 'group' }, h('h3', null, 'Questions in the message'),
      cards.filter((_, i) => v.questions[i].include).length ? cards.filter((_, i) => v.questions[i].include) : h('p', { class: 'empty' }, v.questions.length ? 'No questions ticked. Tick one below.' : 'No open decisions. You can send the brief for sign-off.')),
    v.questions.some((q) => !q.include) ? h('section', { class: 'group' }, h('h3', null, 'More questions you could ask'),
      h('p', { class: 'lead' }, 'Lower in the dispute ranking. Tick one to add it to the message.'),
      cards.filter((_, i) => !v.questions[i].include)) : null,
    h('section', { class: 'group' }, h('h3', null, 'Message to the client'),
      h('p', { class: 'lead' }, 'Plain text, ready for WhatsApp or email. Tags and internal notes are left out.'),
      msg,
      h('div', { class: 'copybar' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => copyText($('#message').value, 'Message') }, icon('copy'), 'Copy message'),
        h('a', { class: 'btn', id: 'wa', href: waHref, target: '_blank', rel: 'noopener' }, icon('send'), 'Open in WhatsApp'),
        h('a', { class: 'btn', id: 'mail', href: mailHref }, icon('mail'), 'Email'),
        h('button', { class: 'btn link', id: 'reset-msg', type: 'button', hidden: state.d.clientMessage == null,
          onclick: () => { delete state.d.clientMessage; update(); } }, icon('reset'), 'Rebuild from the questions'))));
}

// Grow a textarea to its content (fallback for browsers without CSS field-sizing, e.g. iOS Safari).
const fieldSizing = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('field-sizing', 'content');
function autosize(el) {
  if (fieldSizing || !el) return;
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + 2}px`;
}
function autosizeAll(root) {
  if (fieldSizing) return;
  requestAnimationFrame(() => root.querySelectorAll('textarea.q-text, textarea.opt').forEach(autosize));
}

function refreshLinks(m) {
  const wa = $('#wa'), mail = $('#mail');
  if (wa) wa.href = `https://wa.me/?text=${encodeURIComponent(m)}`;
  if (mail) mail.href = `mailto:?subject=${encodeURIComponent('A few questions before I quote')}&body=${encodeURIComponent(m)}`;
}

// Update the generated message while the user types in a question, without re-rendering the input they are in.
function softUpdate() {
  recompute();
  const msg = $('#message');
  if (msg && state.d.clientMessage == null) msg.value = state.view.clientMessage;
  const m = $('#message')?.value ?? '';
  const wa = $('#wa'), mail = $('#mail');
  if (wa) wa.href = `https://wa.me/?text=${encodeURIComponent(m)}`;
  if (mail) mail.href = `mailto:?subject=${encodeURIComponent('A few questions before I quote')}&body=${encodeURIComponent(m)}`;
  saveSession();
}

// ---------- tabs ----------
function setTab(name) {
  if (name === 'original' && !isPhone()) name = 'review';
  state.tab = name;
  document.querySelectorAll('#tabs [role="tab"]').forEach((t) => {
    const on = t.dataset.tab === name;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
  });
  for (const p of ['review', 'brief', 'questions']) $(`#tab-${p}`).hidden = name !== p && !(name === 'original' && p === 'review');
  $('#result-grid').classList.toggle('show-original', name === 'original');
  if (name === 'questions') autosizeAll($('#tab-questions'));
}

function renderTabBadges() {
  const v = state.view;
  const badge = (n) => h('span', { class: 'badge' }, String(n));
  fill($('#t-review'), 'Review', v.checks.length ? badge(`${v.checks.length} to check`) : null);
  fill($('#t-brief'), 'Brief');
  fill($('#t-questions'), 'Questions', badge(v.questions.filter((q) => q.include).length));
}

function initTabs() {
  const tabs = [...document.querySelectorAll('#tabs [role="tab"]')];
  tabs.forEach((t) => t.addEventListener('click', () => setTab(t.dataset.tab)));
  $('#tabs').addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const vis = tabs.filter((t) => t.offsetParent !== null);
    let i = vis.indexOf(document.activeElement);
    if (i === -1) return;
    i = e.key === 'Home' ? 0 : e.key === 'End' ? vis.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + vis.length) % vis.length;
    vis[i].focus(); setTab(vis[i].dataset.tab); e.preventDefault();
  });
  window.matchMedia('(max-width: 899px)').addEventListener('change', () => { if (state.tab === 'original') setTab('review'); });
}

// ---------- copy and toast ----------
async function copyText(text, what) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = h('textarea', { value: text, class: 'offscreen', 'aria-hidden': 'true' });
    document.body.append(ta); ta.select();
    try { document.execCommand('copy'); } catch { /* ignore */ }
    ta.remove();
  }
  toast(`${what} copied`);
}

let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  fill(t, icon('confirmed'), msg);
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

initCompose();
initTabs();
if (location.hash === '#brief') history.replaceState(null, '', location.pathname + location.search);

// Demo links: ?sample=bakery&tab=brief opens a sample straight into its result (handy for judges and tests).
const params = new URLSearchParams(location.search);
const demo = SAMPLES.find((s) => s.id === params.get('sample'));
if (demo) {
  input.value = demo.text;
  state.mine = demo.mine || null; state.minePicked = !!demo.mine;
  if (params.get('mode') === 'rules') { state.mode = 'rules'; $('input[name="mode"][value="rules"]').checked = true; renderDisclosure(); }
  onInput();
  history.replaceState(null, '', location.pathname); // a later reload must not re-run the sample over your own work
  const t = params.get('tab');
  run().then(() => { if (['review', 'brief', 'questions', 'original'].includes(t)) setTab(t); });
}
