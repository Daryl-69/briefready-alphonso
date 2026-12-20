// Canonicalisers: turn a reader's value into something two readings can be compared on.
// Two readings "agree" only if they say the same thing, not just quote the same words.

import { contentTokens, jaccard, norm, NUMBER_WORDS } from './text.js';

const NUM_WORD_RE = new RegExp(`\\b(${Object.keys(NUMBER_WORDS).join('|')})\\b`, 'i');

/** First integer in a string ("five pages" -> 5, "5-6 pages" -> 5). */
export function firstNumber(s) {
  const t = norm(s);
  const d = t.match(/\d+(?:\.\d+)?/);
  if (d) return Number(d[0]);
  const w = t.match(NUM_WORD_RE);
  return w ? NUMBER_WORDS[w[1].toLowerCase()] : null;
}

/** Money: returns {amount, cur} in base units, or null. "15k" -> 15000, "1.5 lakh" -> 150000. */
export function parseMoney(s) {
  const t = norm(s).replace(/,(?=\d{2,3}\b)/g, '');
  const m = t.match(/(₹|rs\.?|inr|\$|usd|€|eur|£|gbp)?\s*(\d+(?:\.\d+)?)\s*(k|thousand|l|lakh|lakhs|lac|lacs|cr|crore|m|million)?\b\s*(₹|rs\.?|inr|\$|usd|€|eur|£|gbp|rupees?|dollars?)?/i);
  if (!m || (!m[1] && !m[3] && !m[4] && !/budget|price|cost|pay|₹|\$/.test(t))) return null;
  let amount = Number(m[2]);
  const mult = { k: 1e3, thousand: 1e3, l: 1e5, lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, cr: 1e7, crore: 1e7, m: 1e6, million: 1e6 }[(m[3] || '').toLowerCase()];
  if (mult) amount *= mult;
  const c = (m[1] || m[4] || '').toLowerCase();
  const cur = /\$|usd|dollar/.test(c) ? 'USD' : /€|eur/.test(c) ? 'EUR' : /£|gbp/.test(c) ? 'GBP' : 'INR';
  return { amount: Math.round(amount), cur };
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Date or duration: {kind:'date', md:'01-15'} | {kind:'dur', days:14} | null */
export function parseTime(s) {
  const t = norm(s);
  let m = t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*/);
  if (m) return { kind: 'date', md: `${String(MONTHS.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}` };
  m = t.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/);
  if (m) return { kind: 'date', md: `${String(MONTHS.indexOf(m[1]) + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}` };
  m = t.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);
  if (m) return { kind: 'date', md: `${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` };
  m = t.match(/\b(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?\b/); // Indian order: day/month
  if (m && Number(m[2]) <= 12) return { kind: 'date', md: `${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` };
  m = t.match(/\b(\d+|one|two|three|four|five|six|seven|eight|ten|a)\s*(day|week|month)s?\b/);
  if (m) {
    const n = m[1] === 'a' ? 1 : (Number(m[1]) || NUMBER_WORDS[m[1]]);
    return { kind: 'dur', days: n * { day: 1, week: 7, month: 30 }[m[2]] };
  }
  return null;
}

// Words that change what a value means. If one reading has one and the other doesn't, they disagree.
const QUALIFIERS = ['existing', 'old', 'current', 'previous', 'migrat', 'not', 'no', 'without', 'except', 'optional',
  'maybe', 'later', 'phase', 'future', 'instead', 'replac', 'remov'];
const PREFIX_Q = new Set(['migrat', 'replac', 'remov']);
const qualifierSet = (s) => {
  const ws = norm(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  return new Set(QUALIFIERS.filter((q) => ws.some((w) => (PREFIX_Q.has(q) ? w.startsWith(q) : w === q))));
};

/**
 * Do two readings of the same slot say the same thing?
 * @param {string} slot
 * @param {{value: string, quote: string}} a
 * @param {{value: string, quote: string}} b
 * @returns {{agree: boolean, how: string}}
 */
export function agree(slot, a, b) {
  const qa = qualifierSet(a.value), qb = qualifierSet(b.value);
  const sameQualifiers = qa.size === qb.size && [...qa].every((x) => qb.has(x));
  if (!sameQualifiers) return { agree: false, how: 'qualifier' };

  if (slot === 'budget') {
    const ma = parseMoney(a.value) || parseMoney(a.quote), mb = parseMoney(b.value) || parseMoney(b.quote);
    if (ma && mb) return { agree: ma.amount === mb.amount && ma.cur === mb.cur, how: 'money' };
  }
  if (slot === 'deadline') {
    const ta = parseTime(a.value), tb = parseTime(b.value);
    if (ta && tb) return { agree: ta.kind === tb.kind && (ta.md === tb.md && ta.days === tb.days), how: 'time' };
  }
  if (slot === 'pages' || slot === 'revisions') {
    const na = firstNumber(a.value), nb = firstNumber(b.value);
    if (na != null && nb != null) return { agree: na === nb, how: 'number' };
    if ((na == null) !== (nb == null)) return { agree: false, how: 'number' };
  }
  const ta = contentTokens(a.value), tb = contentTokens(b.value);
  const j = jaccard(ta, tb);
  if (j >= 0.5) return { agree: true, how: 'words' };
  // short values with the same core word ("online ordering" vs "online orders and ordering page")
  if (ta.length && tb.length && (ta.length <= 2 || tb.length <= 2)) {
    const small = ta.length <= tb.length ? ta : tb, big = new Set(ta.length <= tb.length ? tb : ta);
    if (small.every((x) => big.has(x)) && big.size - small.length <= 1) return { agree: true, how: 'words' };
  }
  return { agree: false, how: 'words' };
}

/** A value for "same slot, different values" contradiction checks (single-valued slots only). */
export function singleValueKey(slot, value, quote) {
  if (slot === 'budget') { const m = parseMoney(value) || parseMoney(quote); return m ? `${m.cur}${m.amount}` : null; }
  if (slot === 'deadline') { const t = parseTime(value); return t ? (t.md ? `d${t.md}` : `n${t.days}`) : null; }
  if (slot === 'pages') { const n = firstNumber(value); return n != null ? `p${n}` : null; }
  if (slot === 'revisions') { const n = firstNumber(value); return n != null ? `r${n}` : null; }
  return null;
}
