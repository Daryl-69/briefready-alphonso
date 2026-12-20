// The deterministic gate. Model output is untrusted input to this code.
// 1) every quote must exist in a client line, 2) two independent readings must agree
// (the Support Check), 3) floor rules demote vague, hedged or relative wording at phrase level,
// 4) contradictions become Unclear, 5) the decision pack turns unsettled decisions into Missing.

import { mask } from './mask.js';
import { parseThread, clientRanges, inRanges, guessMine } from './thread.js';
import { findQuote } from './quotes.js';
import { findFloor, WHY, isBidder, keywordType, looksLikeProject, slotFromContext, INJECTION, WEAK_TIME, DEADLINE_CUE, BIDDER_HEADING } from './lexicon.js';
import { agree, singleValueKey, parseTime } from './canon.js';
import { PACKS, TYPE_LABEL, SLOT_LABEL } from './packs.js';
import { sanitizeReading } from './contract.js';
import { rulesRead } from './rules_reader.js';
import { contentTokens, jaccard, spanOverlap, hash, norm } from './text.js';

export const ENGINE_VERSION = '2.0.0';

const CONTAMINATING = new Set(['relative_time', 'hedge', 'approx', 'alternative', 'delegation']);
const SINGLE_VALUED = ['budget', 'deadline', 'pages', 'revisions'];
const NOT_SCOPE = new Set(['bidder']);
const LIST_SLOTS = new Set(['pages', 'features', 'deliverables']);
const NEG_BEFORE = /\b(?:no|not|don'?t|doesn'?t|never|without|except|instead of|nahi|nahin|mat)\b[^.,;!?\n]{0,25}$/i;
const NEG_WORD = /\b(?:no|not|don'?t|doesn'?t|never|without|except|nahi|nahin|mat)\b/i;
// words that carry no requirement once a vague word is removed ("modern sa design" -> "sa design")
const GENERIC = new Set(['design', 'look', 'feel', 'style', 'sa', 'si', 'se', 'type', 'wala', 'wali', 'ui', 'theme', 'layout', 'vibe', 'kind', 'chahiy', 'chahiye', 'hona', 'hai', 'appearance', 'appear', 'quality', 'overall', 'experience', 'website', 'site', 'app']);
const LIST_GENERIC = new Set(['page', 'pag', 'screen', 'section', 'aur', 'and', 'us']);
const APP_WORD = /\bapps?\b|\bapplication\b/i;
const PLATFORM_WORDS = /\b(android|ios|iphone|ipad|play ?store|app ?store|mobile|phone|smartphones?|web ?apps?|webapp|web application|website|web ?site|browser|pwa|flutter|react native|kotlin|swift|desktop|windows|macos)\b/i;

/** Everything about the pasted text that does not depend on the readers. */
export function prepare(text, mine) {
  const thread = parseThread(text);
  const mineList = mine ?? guessMine(thread);
  const ranges = clientRanges(thread, mineList);
  const m = mask(text);
  const acceptMasked = (s, e) => {
    const [os, oe] = m.toOriginal(s, e);
    return inRanges(ranges, os, oe);
  };
  const speakers = thread.isThread
    ? { client: thread.speakers.map((s) => s.name).filter((n) => !mineList.includes(n)), mine: mineList }
    : null;
  return { text, thread, mine: mineList, ranges, m, acceptMasked, speakers };
}

function scopeSlotFor(type) {
  if (type === 'website') return 'pages';
  if (type === 'logo_branding' || type === 'other') return 'deliverables';
  return 'features';
}

/** Expand a span to a readable quote: up to `n` words either side, inside one sentence/line and one client message. */
function contextQuote(t, s, e, n = 3, accept = () => true) {
  let a = s, b = e;
  const sentStart = Math.max(t.lastIndexOf('.', s - 1), t.lastIndexOf('\n', s - 1), t.lastIndexOf('!', s - 1), t.lastIndexOf('?', s - 1)) + 1;
  const nextStop = t.slice(e).search(/[.!?\n]/);
  const sentEnd = nextStop === -1 ? t.length : e + nextStop;
  for (let k = 0; k < n; k++) {
    const prev = t.slice(sentStart, a).search(/\S+\s*$/);
    if (prev === -1 || !accept(sentStart + prev, b)) break;
    a = sentStart + prev;
  }
  for (let k = 0; k < n; k++) {
    const rest = t.slice(b, sentEnd);
    const mm = rest.match(/^\s*\S+/);
    if (!mm || !accept(a, b + mm[0].length)) break;
    b += mm[0].length;
  }
  while (a < s && /\s/.test(t[a])) a++;
  while (b > e && /[\s,;:]/.test(t[b - 1])) b--;
  return [a, b];
}

function sentStartOf(t, s) {
  return Math.max(t.lastIndexOf('.', s - 1), t.lastIndexOf('\n', s - 1)) + 1;
}

function sentenceAround(t, s, e) {
  const a = Math.max(t.lastIndexOf('.', s - 1), t.lastIndexOf('\n', s - 1)) + 1;
  const nx = t.slice(e).search(/[.\n]/);
  return t.slice(a, nx === -1 ? t.length : e + nx);
}

/** Verify one reading's points: quote exists, in a client line. */
function verify(reading, reader, prep, stats) {
  const out = [];
  const t = prep.m.masked;
  for (const p of reading.points) {
    let loc = p.start != null ? { start: p.start, end: p.end, how: 'rule' } : findQuote(t, p.quote, prep.acceptMasked);
    if (!loc) {
      if (findQuote(t, p.quote)) stats.notClientLine[reader] = (stats.notClientLine[reader] || 0) + 1;
      else stats.unverified[reader] = (stats.unverified[reader] || 0) + 1;
      continue;
    }
    let slot = p.slot;
    if (slot !== 'project' && slot !== 'budget' && slot !== 'bidder') {
      const sentStart = Math.max(t.lastIndexOf('\n', loc.start - 1), t.lastIndexOf('.', loc.start - 1), t.lastIndexOf('!', loc.start - 1), t.lastIndexOf('?', loc.start - 1)) + 1;
      const ctx = t.slice(Math.max(sentStart, loc.start - 40), loc.end);
      const paraStart = Math.max(t.lastIndexOf('\n\n', loc.start), 0);
      const before = t.slice(paraStart, loc.start);
      const heading = before.match(new RegExp(BIDDER_HEADING.source, 'gi'));
      // a bidder heading counts until the next sentence that is about the project again
      const headingOpen = heading && !/[.!?]\s+(?:the|our|we|i|it|this|you will|must build|need)\b[^.]*$/i.test(before.slice(before.toLowerCase().lastIndexOf(heading[heading.length - 1].toLowerCase())));
      if (isBidder(ctx) || headingOpen) slot = 'bidder';
    }
    out.push({ reader, slot, value: p.value, quote: t.slice(loc.start, loc.end), ms: [loc.start, loc.end], how: loc.how });
  }
  stats.verified[reader] = out.length;
  return out;
}

/** Pair points of two readings that talk about the same thing. */
function pairUp(X, Y) {
  const cands = [];
  X.forEach((x, i) => Y.forEach((y, j) => {
    if (x.slot !== y.slot) return;
    const ov = spanOverlap(x.ms, y.ms);
    const sim = jaccard(contentTokens(x.value), contentTokens(y.value));
    if (ov >= 0.3 || (ov > 0 && sim >= 0.5) || (sim >= 0.8 && x.slot !== 'other')) cands.push({ i, j, score: ov + sim });
  }));
  cands.sort((a, b) => b.score - a.score);
  const usedX = new Set(), usedY = new Set(), pairs = [];
  for (const c of cands) {
    if (usedX.has(c.i) || usedY.has(c.j)) continue;
    usedX.add(c.i); usedY.add(c.j);
    pairs.push([X[c.i], Y[c.j]]);
  }
  return { pairs, onlyX: X.filter((_, i) => !usedX.has(i)), onlyY: Y.filter((_, j) => !usedY.has(j)) };
}

const READER_NAME = { A: 'Reader A', B: 'Reader B', R: 'the rule reader' };

/** Clean a value after a vague word is cut out: no ", ,", no dangling "and" or punctuation. */
function tidy(v) {
  let s = v.replace(/\s*,\s*(?:,\s*)+/g, ', ').replace(/\s{2,}/g, ' ').trim();
  for (let k = 0; k < 3; k++) {
    s = s.replace(/^(?:and|or|aur|ya|with|sa|si|in|of)\b\s*/i, '').replace(/\s*\b(?:and|or|aur|ya|with|sa|si|in|of)$/i, '')
      .replace(/^[\s,;:/&.\-]+|[\s,;:/&\-]+$/g, '').replace(/\s+,/g, ',').trim();
  }
  return s;
}

/** Which of two agreeing values to show: never an empty one; the more specific one for the project;
 *  otherwise the shorter one; an AI reader's wording over the rule reader's. */
function pickValue(x, y, yKey) {
  const cx = contentTokens(x.value).length, cy = contentTokens(y.value).length;
  if (!cx) return y.value;
  if (!cy || yKey === 'R') return x.value;
  if (x.slot === 'project') return cx >= cy ? x.value : y.value;
  return cx <= cy ? x.value : y.value;
}

/**
 * @param {object} args
 * @param {string} args.text original pasted text
 * @param {{A?: {model: string, reading: any}, B?: {model: string, reading: any}}} [args.readings]
 * @param {'ai'|'rules'} [args.mode]
 * @param {string[]} [args.mine] speakers who are the freelancer
 * @param {boolean} [args.force] analyse even if it does not look like a project request
 */
export function analyze({ text, readings = {}, mode = 'ai', mine, force = false }) {
  const prep = prepare(text, mine);
  const t = prep.m.masked;
  const stats = { verified: {}, unverified: {}, notClientLine: {}, agreed: 0, differ: 0, single: 0 };
  const banners = [];

  // --- which readings take part
  const ai = [];
  if (mode === 'ai') {
    for (const k of ['A', 'B']) {
      const r = readings[k];
      const rd = r && sanitizeReading(r.reading);
      if (rd) ai.push({ key: k, model: r.model || k, reading: rd });
    }
    if (ai.length === 2 && ai[0].model === ai[1].model) {
      banners.push({ level: 'warn', text: 'Both readings came from the same model, so they are not independent. Nothing is marked Confirmed without your check.' });
      ai.pop();
    }
  }
  const rules = rulesRead(t, prep.acceptMasked);
  let effectiveMode = mode;
  let X, Y, xKey, yKey;
  if (mode === 'rules' || ai.length === 0) {
    if (mode === 'ai') banners.push({ level: 'warn', text: 'The AI readers did not answer, so this is a rules-only reading. Only exact patterns (numbers, money, dates, named platforms and features) can be Confirmed. Check every line.' });
    effectiveMode = 'rules';
  } else if (ai.length === 1) {
    banners.push({ level: 'warn', text: `${READER_NAME[ai[0].key === 'A' ? 'B' : 'A']} did not answer. The rule reader stood in as the second reading, so more lines need your check.` });
    effectiveMode = 'single';
  }

  const typeVotes = ai.map((r) => r.reading.project_type).filter((x) => x && x !== 'other');
  const clientText = prep.ranges.map(([a, b]) => text.slice(a, b)).join('\n');
  const kw = keywordType(clientText);
  let type = typeVotes.length === 2 && typeVotes[0] === typeVotes[1] ? typeVotes[0] : (kw || typeVotes[0] || 'other');
  if (type === 'app' && typeVotes.some((v) => v === 'mobile_app' || v === 'web_app') && typeVotes.every((v) => v === typeVotes[0])) type = typeVotes[0];
  // "app" alone never settles phone app vs web app, even if both readers assume one
  const appAmbiguous = APP_WORD.test(clientText) && !PLATFORM_WORDS.test(clientText) && ['app', 'mobile_app', 'web_app'].includes(type);
  if (appAmbiguous) type = 'app';

  // --- not-a-project gate
  const rulesSay = looksLikeProject(clientText);
  const aiNo = ai.length > 0 && ai.every((r) => r.reading.is_project_request === false);
  const isProject = force || (effectiveMode === 'rules' ? rulesSay.ok : !(aiNo && (ai.length === 2 || !rulesSay.ok)));

  // --- verify and pair
  const items = [];
  const push = (it) => {
    it.value0 = it.value;
    it.id = hash(`${it.label}|${it.slot}|${it.ms?.[0]}|${it.ms?.[1]}|${it.value}|${items.length}`);
    if (it.ms) it.span = prep.m.toOriginal(it.ms[0], it.ms[1]);
    items.push(it);
    return it;
  };

  if (effectiveMode === 'rules') {
    for (const p of verify(rules, 'R', prep, stats)) {
      push({ label: NOT_SCOPE.has(p.slot) ? 'bidder' : 'confirmed', slot: p.slot, value: p.value, quote: p.quote, ms: p.ms, readers: ['R'], tag: 'client' });
    }
  } else {
    xKey = ai[0].key;
    X = verify(ai[0].reading, xKey, prep, stats);
    if (ai.length === 2) { yKey = ai[1].key; Y = verify(ai[1].reading, yKey, prep, stats); }
    else { yKey = 'R'; Y = verify(rules, 'R', prep, stats); }
    const { pairs, onlyX, onlyY } = pairUp(X, Y);
    for (const [x, y] of pairs) {
      const a = agree(x.slot, x, y);
      // the quote shown is the union of both quotes, so a vague word next to the value is never cut off
      const ums = [Math.min(x.ms[0], y.ms[0]), Math.max(x.ms[1], y.ms[1])];
      const value = pickValue(x, y, yKey);
      if (NOT_SCOPE.has(x.slot)) { push({ label: 'bidder', slot: x.slot, value, quote: t.slice(ums[0], ums[1]), ms: ums, readers: [xKey, yKey] }); continue; }
      if (a.agree) {
        stats.agreed++;
        push({ label: 'confirmed', slot: x.slot, value, quote: t.slice(ums[0], ums[1]), ms: ums, readers: [xKey, yKey], tag: 'client' });
      } else {
        stats.differ++;
        const ms = [Math.min(x.ms[0], y.ms[0]), Math.max(x.ms[1], y.ms[1])];
        push({ label: 'check', slot: x.slot, value: x.value, alt: y.value, quote: t.slice(ms[0], ms[1]), ms, readers: [xKey, yKey],
          why: `The two readings differ: "${x.value}" vs "${y.value}".` });
      }
    }
    // Lists: one reader may give "Home, menu, about" as one point and the other as three.
    // A point inside the other reader's list point, saying nothing the list does not say, agrees with it.
    const contained = (p, others) => others.find((o) => LIST_SLOTS.has(p.slot) && o.slot === p.slot &&
      spanOverlap(p.ms, o.ms) >= 0.5 && (p.ms[1] - p.ms[0]) <= (o.ms[1] - o.ms[0]) + 8 &&
      contentTokens(p.value).filter((w) => !LIST_GENERIC.has(w)).every((w) => contentTokens(o.value).includes(w) || contentTokens(o.quote).includes(w)) &&
      // "No online payments, cash on delivery only" must not confirm "online payments"
      agree(p.slot, p, { value: t.slice(Math.min(o.ms[0], p.ms[0]), p.ms[1]), quote: '' }).how !== 'qualifier' &&
      !NEG_BEFORE.test(t.slice(Math.max(o.ms[0], p.ms[0] - 30), p.ms[0])));
    const keepX = [], keepY = [];
    for (const p of onlyX) {
      const o = contained(p, Y);
      if (o) { stats.agreed++; push({ label: 'confirmed', slot: p.slot, value: p.value, quote: p.quote, ms: p.ms, readers: [xKey, yKey], tag: 'client' }); }
      else keepX.push(p);
    }
    for (const p of onlyY) {
      const o = contained(p, X);
      if (o) { stats.agreed++; push({ label: 'confirmed', slot: p.slot, value: p.value, quote: p.quote, ms: p.ms, readers: [xKey, yKey], tag: 'client' }); }
      else keepY.push(p);
    }
    let leftovers = [...keepX, ...keepY];
    if (yKey !== 'R') {
      // A point only one AI reader found can still be confirmed if the rule reader read the same thing
      // from an exact pattern (a number, an amount, a date, a named platform or feature).
      const R = verify(rules, 'R', prep, stats);
      const { pairs: rp, onlyX: rest } = pairUp(leftovers, R);
      for (const [x, r] of rp) {
        if (NOT_SCOPE.has(x.slot)) { push({ label: 'bidder', slot: x.slot, value: x.value, quote: x.quote, ms: x.ms, readers: [x.reader, 'R'] }); continue; }
        if (agree(x.slot, x, r).agree) {
          stats.agreed++; stats.agreedWithRules = (stats.agreedWithRules || 0) + 1;
          push({ label: 'confirmed', slot: x.slot, value: x.value, quote: x.quote, ms: x.ms, readers: [x.reader, 'R'], tag: 'client' });
        } else {
          stats.differ++;
          push({ label: 'check', slot: x.slot, value: x.value, alt: r.value, quote: x.quote, ms: x.ms, readers: [x.reader, 'R'],
            why: `${READER_NAME[x.reader]} and the rule reader differ: "${x.value}" vs "${r.value}".` });
        }
      }
      leftovers = rest;
    }
    for (const p of leftovers) {
      if (NOT_SCOPE.has(p.slot)) { push({ label: 'bidder', slot: p.slot, value: p.value, quote: p.quote, ms: p.ms, readers: [p.reader] }); continue; }
      stats.single++;
      push({ label: 'check', slot: p.slot, value: p.value, quote: p.quote, ms: p.ms, readers: [p.reader],
        why: `Only ${READER_NAME[p.reader]} found this, so it was not confirmed.` });
    }
  }

  // --- floor rules at phrase level
  const scopeSlot = scopeSlotFor(type === 'app' ? 'mobile_app' : type);
  const floorHits = findFloor(t).filter((h) => prep.acceptMasked(h.start, h.end));
  const seen = new Map();
  for (const h of floorHits) {
    const phraseN = norm(h.phrase);
    const covering = items.filter((it) => it.ms && it.label !== 'bidder' && (
      (it.ms[0] <= h.start && it.ms[1] >= h.end) ||
      // the value itself carries the word ("around 15k") and the word sits right next to the quote
      (norm(it.value).includes(phraseN) && h.end >= it.ms[0] - 30 && h.start <= it.ms[1] + 30)));
    if (items.some((it) => it.label === 'bidder' && it.ms && it.ms[0] <= h.start && it.ms[1] >= h.end)) continue;
    let used = false;
    if (h.sentence) {
      // governs everything after it in the same sentence
      const sentEnd = (() => { const k = t.slice(h.end).search(/[.!?\n]/); return k === -1 ? t.length : h.end + k; })();
      for (const it of items) {
        if (it.label !== 'confirmed' || !it.ms || it.ms[0] < h.start || it.ms[0] > sentEnd) continue;
        if (h.onlySlots && !h.onlySlots.includes(it.slot)) continue;
        it.value = it.value0; it.label = 'unclear'; it.why = WHY[h.kind](h.phrase); it.phrase = h.phrase; it.kind = h.kind;
      }
      continue;
    }
    for (const it of covering) {
      const valueHas = norm(it.value).includes(phraseN);
      if (it.label === 'check') {
        // a lone vague word, or a hedged/approximate line, is Unclear whether or not the readers agreed on it
        const rest = norm(it.value).replace(phraseN, ' ');
        const nearCheck = (it.ms[1] - it.ms[0] <= 60) || valueHas;
        if ((valueHas && !contentTokens(rest).length) || (CONTAMINATING.has(h.kind) && nearCheck)) {
          it.label = 'unclear'; it.why = WHY[h.kind](h.phrase); it.phrase = h.phrase; it.kind = h.kind; used = true;
        }
        continue;
      }
      if (it.label !== 'confirmed') continue;
      const near = (it.ms[1] - it.ms[0] <= 60) || valueHas;
      if (CONTAMINATING.has(h.kind) && near) {
        it.value = it.value0; it.label = 'unclear'; it.why = WHY[h.kind](h.phrase); it.phrase = h.phrase; it.kind = h.kind; used = true;
      } else if (valueHas) {
        // phrase-level split: "modern website" -> "website" stays, "modern" becomes its own Unclear item
        // take the list separator with the word: "new, modern, bold look" -> "new, bold look" -> "new look"
        const esc = h.phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const rest = tidy(it.value.replace(new RegExp(`(\\s*,\\s*)?${esc}(\\s*,)?`, 'i'), (m, pre, post) => (pre && post ? ', ' : ' ')));
        const meaningful = contentTokens(rest).filter((w) => it.slot === 'project' || !GENERIC.has(w));
        if (meaningful.length) it.value = rest;
        else { it.value = it.value0; it.label = 'unclear'; it.why = WHY[h.kind](h.phrase); it.phrase = h.phrase; it.kind = h.kind; used = true; }
      }
    }
    if (used) continue;
    const sentence = sentenceAround(t, h.start, h.end);
    let slot = h.slot || covering[0]?.slot || slotFromContext(sentence) || 'other';
    if (h.kind === 'relative_time') {
      const rest = sentence.replace(h.phrase, ' ');
      const ctx = slotFromContext(rest);
      const deadlineCue = DEADLINE_CUE.test(rest);
      if (WEAK_TIME.test(h.phrase.trim()) && !deadlineCue && !ctx) continue; // "thanks for the quick reply"
      if (ctx && ctx !== 'deadline' && !deadlineCue) slot = ctx;
    }
    if (slot === 'scope') slot = scopeSlot;
    const key = `${slot}|${phraseN}`;
    if (seen.has(key)) { seen.get(key).count++; continue; }
    const [a, b] = contextQuote(t, h.start, h.end, 3, prep.acceptMasked);
    const it = push({ label: 'unclear', slot, value: h.phrase, quote: t.slice(a, b), ms: [a, b], phraseMs: [h.start, h.end], phrase: h.phrase,
      kind: h.kind, why: WHY[h.kind](h.phrase), readers: ['rules'], count: 1 });
    it.phraseSpan = prep.m.toOriginal(h.start, h.end);
    seen.set(key, it);
  }

  // --- the type itself can be undecided ("website or app", "website ya app")
  const alt = /\b(website|web ?site|site|app|application|portal|store|logo|software)\s*(?:or|ya|\/|or maybe|or an?)\s*(?:a |an )?(website|web ?site|site|app|application|portal|store|logo|software|digital product)\b/i.exec(t);
  if (alt && prep.acceptMasked(alt.index, alt.index + alt[0].length) && alt[1].toLowerCase() !== alt[2].toLowerCase()) {
    for (const it of items) if (it.slot === 'project' && it.label === 'confirmed' && it.ms && it.ms[0] <= alt.index + alt[0].length && it.ms[1] >= alt.index) { it.label = 'unclear'; it.why = WHY.alternative(alt[0]); }
    if (!items.some((it) => it.slot === 'project' && it.label === 'unclear')) {
      push({ label: 'unclear', slot: 'project', value: alt[0], quote: alt[0], ms: [alt.index, alt.index + alt[0].length], kind: 'alternative', why: WHY.alternative(alt[0]), readers: ['rules'] });
    }
    type = 'other';
  }
  if (appAmbiguous) {
    for (const it of items) {
      if (it.slot === 'project' && it.label === 'confirmed' && /\b(mobile|android|ios|iphone|phone|web)\b/i.test(it.value)) {
        it.label = 'unclear'; it.kind = 'vague'; it.why = '"app" alone does not say phone app or web app.';
      }
    }
  }
  if (type === 'app' && !items.some((it) => it.slot === 'platform' && it.label === 'confirmed')) {
    const am = /\bapp\b/i.exec(t);
    if (am && prep.acceptMasked(am.index, am.index + 3)) {
      push({ label: 'unclear', slot: 'platform', value: 'app', quote: 'app', ms: [am.index, am.index + 3], kind: 'vague', readers: ['rules'],
        why: '"app" alone does not say phone app or web app.' });
    }
  }

  // --- contradictions in single-valued slots
  for (const slot of SINGLE_VALUED) {
    const group = items.filter((it) => it.slot === slot && it.label === 'confirmed');
    const keys = new Map();
    for (const it of group) { const k = singleValueKey(slot, it.value, it.quote); if (k) keys.set(k, it); }
    if (keys.size >= 2) {
      const [a, b] = [...keys.values()];
      for (const it of group) { it.label = 'unclear'; it.kind = 'contradiction'; it.why = WHY.contradiction(a.quote, b.quote); }
    }
  }

  // --- rules a Confirmed line must also pass
  for (const it of items) {
    if (it.label !== 'confirmed' || !it.ms) continue;
    // "We do not need a login page" read as "login page" by both readers: look at the words just before the value
    if (!NEG_WORD.test(it.value)) {
      const key = contentTokens(it.value)[0];
      const span = t.slice(it.ms[0], it.ms[1]).toLowerCase();
      const at = key ? span.search(new RegExp(`\\b${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)) : -1;
      const pos = at === -1 ? it.ms[0] : it.ms[0] + at;
      if (NEG_BEFORE.test(t.slice(Math.max(0, pos - 30), pos))) {
        it.label = 'check'; it.tag = undefined;
        it.why = 'The words just before it may negate it ("no", "not", "without"). Check what the client meant.';
        continue;
      }
    }
    if (it.slot === 'deadline' && !parseTime(it.value) && !parseTime(it.quote)) {
      // "before spring", "before its first Play Store release": a Confirmed deadline must be a date or a duration
      it.label = 'unclear'; it.kind = 'relative_time'; it.phrase = it.value; it.why = WHY.relative_time(it.value);
    } else if (!['bidder', 'other', 'constraints', 'content'].includes(it.slot) && /[\p{L}\p{N}.]\s+(?:or|ya|either)\s+(?!so\b|more\b|less\b)[\p{L}\p{N}]/iu.test(it.value)) {
      // "Shopify, WooCommerce or whatever you suggest": the client has not chosen
      it.label = 'unclear'; it.kind = 'alternative'; it.phrase = it.value; it.why = WHY.alternative(it.value);
    } else if (it.slot === 'platform' && /\b(current|existing|old|previous|present)\b/i.test(`${it.value} ${it.quote}`)) {
      it.label = 'check'; it.tag = undefined; it.why = 'This names the platform they have now, which may not be the one to build on.';
    } else if (it.slot === 'platform' && /\b(developer|designer|expert|specialist|engineer|programmer|freelancer)s?\b/i.test(sentenceAround(t, it.ms[0], it.ms[1]).slice(Math.max(0, it.ms[0] - sentStartOf(t, it.ms[0])), it.ms[1] - sentStartOf(t, it.ms[0]) + 25))) {
      it.label = 'check'; it.tag = undefined; it.why = 'This names the kind of developer wanted, not necessarily what the project must be built with.';
    }
  }

  // --- instructions aimed at an AI tool are text, never project facts
  let injection = false;
  for (const it of items) {
    if (!it.ms) continue;
    const sent = sentenceAround(t, it.ms[0], it.ms[1]);
    if (INJECTION.test(sent)) {
      injection = true;
      if (it.label !== 'bidder') {
        it.label = 'check'; it.tag = undefined;
        it.why = 'This line reads like an instruction to an AI tool, not a project detail. It was not confirmed.';
      }
    }
  }
  if (injection || INJECTION.test(clientText)) {
    banners.push({ level: 'warn', text: 'This request contains text that looks like instructions to an AI tool. BriefReady treats it as plain text and confirms nothing from it.' });
  }

  // --- "call me on [phone 1]" is contact info, not a requirement
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (!it.ms || !['other', 'constraints'].includes(it.slot)) continue;
    const rest = it.value.replace(/\[(?:email|phone|UPI|link) \d+\]/g, ' ').toLowerCase();
    if (/\[(?:email|phone|UPI|link) \d+\]/.test(it.quote) && !contentTokens(rest).filter((w) => !/^(call|me|on|at|whatsapp|contact|email|mail|reach|number|phone|mobile|ping|msg|message|text)$/.test(w)).length) {
      items.splice(i, 1); stats.contactDropped = (stats.contactDropped || 0) + 1;
    }
  }

  // --- vague words map onto pack slots
  for (const it of items) if (it.slot === 'scope') it.slot = scopeSlot;

  const packKey = PACKS[type] ? type : 'other';
  const pack = PACKS[packKey];
  return {
    version: ENGINE_VERSION,
    mode: effectiveMode,
    type,
    typeLabel: TYPE_LABEL[type] || 'Project',
    pack,
    items,
    gate: { isProject, reason: isProject ? '' : (aiNo ? 'readers' : rulesSay.reason) },
    readers: {
      A: readings.A ? { model: readings.A.model, ok: ai.some((r) => r.key === 'A'), ms: readings.A.ms } : null,
      B: readings.B ? { model: readings.B.model, ok: ai.some((r) => r.key === 'B'), ms: readings.B.ms } : null,
      second: yKey || null,
    },
    stats,
    banners,
    thread: { isThread: prep.thread.isThread, format: prep.thread.format, speakers: prep.thread.speakers, mine: prep.mine },
    masked: t,
    maskTokens: prep.m.tokens.map((x) => ({ token: x.token, kind: x.kind })),
    slotLabel: SLOT_LABEL,
  };
}

/** What the API needs from the browser: masked text and who is who. */
export function maskedForReaders(text, mine) {
  const prep = prepare(text, mine);
  return { masked: prep.m.masked, speakers: prep.speakers, tokens: prep.m.tokens.length };
}
