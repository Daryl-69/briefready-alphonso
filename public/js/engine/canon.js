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

  const ta0 = contentTokens(a.value), tb0 = contentTokens(b.value);
  if (!ta0.length || !tb0.length) {
    // one reader gave an empty value ("I"): fall back to "same quote"
    const qa0 = norm(a.quote).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), qb0 = norm(b.quote).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    return { agree: !!qa0 && qa0 === qb0, how: 'quote' };
  }
  if (slot === 'project') {
    const ka = typeWords(a.value), kb = typeWords(b.value);
    if (ka.size && kb.size) return { agree: [...ka].some((x) => kb.has(x)), how: 'type' };
  }
  if (slot === 'content') {
    const ca = contentCanon(a), cb = contentCanon(b);
    if (ca.who && cb.who && ca.what.size && cb.what.size) return { agree: ca.who === cb.who && [...ca.what].some((x) => cb.what.has(x)), how: 'content' };
  }
  // "₹15,000 - ₹20,000" is not the same reading as "₹15,000"; "2-3 rounds" is not "2 rounds"
  const isRange = (x) => /\d[\d,.]*\s*(?:k|l|lakh)?\s*(?:-|to)\s*(?:₹|rs\.?|\$)?\s*\d/i.test(x);
  if (['budget', 'pages', 'revisions', 'deadline'].includes(slot) && isRange(a.value) !== isRange(b.value)) return { agree: false, how: 'range' };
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
  const ta = ta0, tb = tb0;
  const j = jaccard(ta, tb);
  if (j >= 0.5) return { agree: true, how: 'words' };
  if (slot === 'pages' || slot === 'features' || slot === 'deliverables') {
    // "Home" inside "Home, menu, about and contact": the shorter reading names part of the longer list
    const drop = new Set(['page', 'pag', 'screen', 'section', 'aur', 'us']);
    const sa = ta.filter((w) => !drop.has(w)), sb = tb.filter((w) => !drop.has(w));
    const [small, big] = sa.length <= sb.length ? [sa, new Set(sb)] : [sb, new Set(sa)];
    if (small.length && small.every((w) => big.has(w))) return { agree: true, how: 'list' };
  }
  // short values with the same core word ("online ordering" vs "online orders and ordering page")
  if (ta.length && tb.length && (ta.length <= 2 || tb.length <= 2)) {
    const small = ta.length <= tb.length ? ta : tb, big = new Set(ta.length <= tb.length ? tb : ta);
    if (small.every((x) => big.has(x)) && big.size - small.length <= 1) return { agree: true, how: 'words' };
  }
  return { agree: false, how: 'words' };
}

const TYPE_WORDS = { website: /\b(website|web ?site|site|landing page|web ?page|online (?:store|shop)|e-?commerce|store|shop)\b/i,
  app: /\b(app|application|apk)\b/i, webapp: /\b(web ?app|portal|dashboard|saas|crm|erp|system|software|platform)\b/i,
  logo: /\b(logo|branding|brand identity|visiting card|business card|flyer|poster|brochure|banner)\b/i };
function typeWords(v) { return new Set(Object.keys(TYPE_WORDS).filter((k) => TYPE_WORDS[k].test(v))); }

/** Content: who supplies it, and what (photos, text, logo, product data, menu, video). */
export function contentCanon({ value, quote }) {
  const s = `${value} || ${quote}`.toLowerCase();
  let who = null;
  if (/\b(client|customer|owner)\b.*\b(provid|send|give|shar|suppl|upload)|\b(i|we|i'll|we'll|i will|we will|i can|we can|my team)\b[^.]{0,30}\b(send|provide|give|share|supply|upload|arrange)\b|\bmain (bhej|de)\b/.test(s)) who = 'client';
  else if (/\b(freelancer|developer|designer|builder|you)\b[^.]{0,30}\b(writ|creat|arrang|sourc|provid|design|shoot)/.test(s)) who = 'freelancer';
  const what = new Set();
  if (/photo|image|picture|pic\b|pics\b/.test(s)) what.add('photos');
  if (/\btext\b|content|copy\b|copywrit|descriptions?/.test(s)) what.add('text');
  if (/\blogo\b/.test(s)) what.add('logo');
  if (/product (?:data|details|list|info)|catalog/.test(s)) what.add('products');
  if (/\bmenu\b/.test(s)) what.add('menu');
  if (/video/.test(s)) what.add('video');
  return { who, what };
}

/** A value for "same slot, different values" contradiction checks (single-valued slots only). */
export function singleValueKey(slot, value, quote) {
  if (slot === 'budget') { const m = parseMoney(value) || parseMoney(quote); return m ? `${m.cur}${m.amount}` : null; }
  if (slot === 'deadline') { const t = parseTime(value); return t ? (t.md ? `d${t.md}` : `n${t.days}`) : null; }
  if (slot === 'pages') { const n = firstNumber(value); return n != null ? `p${n}` : null; }
  if (slot === 'revisions') { const n = firstNumber(value); return n != null ? `r${n}` : null; }
  return null;
}
