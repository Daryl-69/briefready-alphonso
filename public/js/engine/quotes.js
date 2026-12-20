// Quote check: a reader's quote must exist in the text it read.
// Tries an exact match (after normalising case, quotes and spaces), then a punctuation-blind
// match, then "key tokens": every word of the quote, in order, inside a short window.

import { normWithMap } from './text.js';

function strip(q) {
  return String(q ?? '')
    .trim()
    .replace(/^["'“”‘’«»\s]+|["'“”‘’«»\s]+$/g, '')
    .replace(/^(?:\.\.\.|…)\s*|\s*(?:\.\.\.|…)$/g, '')
    .trim();
}

function alnumWithMap(s) {
  let text = '';
  const map = [];
  let lastSpace = true;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (/[\p{L}\p{N}₹$%]/u.test(ch)) { text += ch; map.push(i); lastSpace = false; }
    else if (!lastSpace) { text += ' '; map.push(i); lastSpace = true; }
  }
  if (text.endsWith(' ')) { text = text.slice(0, -1); map.pop(); }
  return { text, map };
}

function allIndexes(hay, needle) {
  const out = [];
  if (!needle) return out;
  let i = hay.indexOf(needle);
  while (i !== -1) { out.push(i); i = hay.indexOf(needle, i + 1); }
  return out;
}

/**
 * @param {string} hay text the reader saw
 * @param {string} quote reader's quote
 * @param {(s: number, e: number) => boolean} [accept] only accept spans that pass (e.g. client lines)
 * @returns {{start: number, end: number, how: 'exact'|'loose'|'tokens'} | null}
 */
export function findQuote(hay, quote, accept = () => true) {
  const q = strip(quote);
  if (q.length < 2) return null;

  // 1) exact after normalisation
  const H = normWithMap(hay);
  const Q = normWithMap(q).text;
  for (const i of allIndexes(H.text, Q)) {
    const s = H.map[i], e = H.map[i + Q.length - 1] + 1;
    if (accept(s, e)) return { start: s, end: e, how: 'exact' };
  }

  // 2) punctuation-blind
  const HA = alnumWithMap(H.text);
  const QA = alnumWithMap(Q).text;
  if (QA.length >= 2) {
    for (const i of allIndexes(HA.text, QA)) {
      const s = H.map[HA.map[i]], e = H.map[HA.map[i + QA.length - 1]] + 1;
      if (accept(s, e)) return { start: s, end: e, how: 'loose' };
    }
  }

  // 3) key tokens in order inside a window not much longer than the quote
  const qt = QA.split(' ').filter((w) => w.length >= 2);
  if (qt.length < 3) return null;
  const words = [];
  const re = /[\p{L}\p{N}₹$%]+/gu;
  let m;
  while ((m = re.exec(HA.text))) words.push({ w: m[0], s: m.index, e: m.index + m[0].length });
  const maxSpan = QA.length * 1.5 + 20;
  for (let i = 0; i < words.length; i++) {
    if (words[i].w !== qt[0]) continue;
    let k = 1, j = i + 1;
    for (; j < words.length && k < qt.length; j++) {
      if (words[j].e - words[i].s > maxSpan) break;
      if (words[j].w === qt[k]) k++;
    }
    if (k === qt.length) {
      const last = words[j - 1];
      const s = H.map[HA.map[words[i].s]], e = H.map[HA.map[last.e - 1]] + 1;
      if (accept(s, e)) return { start: s, end: e, how: 'tokens' };
    }
  }
  return null;
}
