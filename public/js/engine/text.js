// Text helpers shared by the browser, the API and the tests. No dependencies.

const QUOTE_MAP = {
  '\u2018': "'", '\u2019': "'", '\u201A': "'", '\u201B': "'", '\u2032': "'", '`': "'", '\u00B4': "'",
  '\u201C': '"', '\u201D': '"', '\u201E': '"', '\u201F': '"', '\u2033': '"',
  '\u2010': '-', '\u2011': '-', '\u2012': '-', '\u2013': '-', '\u2014': '-', '\u2015': '-', '\u2212': '-',
  '\u00A0': ' ', '\u2007': ' ', '\u202F': ' ', '\t': ' ', '\r': ' ', '\n': ' ',
};
const ZERO_WIDTH = /[\u200B-\u200D\u2060\uFEFF]/;

/**
 * Normalise text for matching and keep a map back to the source.
 * Lowercases, unifies quotes and dashes, turns any whitespace run into one space.
 * map[i] is the index in `s` of normalised char i.
 * @param {string} s
 * @returns {{text: string, map: number[]}}
 */
export function normWithMap(s) {
  let out = '';
  const map = [];
  let lastSpace = true; // drop leading spaces
  for (let i = 0; i < s.length; i++) {
    let ch = s[i];
    if (ZERO_WIDTH.test(ch)) continue;
    if (ch === '\u2026') { // ellipsis -> "..."
      for (let k = 0; k < 3; k++) { out += '.'; map.push(i); }
      lastSpace = false;
      continue;
    }
    ch = QUOTE_MAP[ch] ?? ch;
    if (/\s/.test(ch)) {
      if (lastSpace) continue;
      out += ' '; map.push(i); lastSpace = true;
      continue;
    }
    out += ch.toLowerCase(); map.push(i); lastSpace = false;
  }
  if (out.endsWith(' ')) { out = out.slice(0, -1); map.pop(); }
  return { text: out, map };
}

export const norm = (s) => normWithMap(String(s ?? '')).text;

const STOP = new Set(('a an the and or but of to in on at for with by from as is are was were be been being it its this that these those ' +
  'i me my we our us you your he she they them their his her will would shall should can could may might must do does did done ' +
  'have has had having not no yes so if then than too very just also only about into over under up down out off per via etc ' +
  'please pls plz kindly need needs needed want wants wanted like some any all each every both more most such own same other ' +
  'there here what which who whom whose when where why how am get got make made let lets s t').split(' '));

/** Very light stemmer, good enough to match "orders"/"ordering"/"order". */
export function stem(w) {
  if (w.length <= 3) return w;
  for (const suf of ['ations', 'ation', 'ings', 'ing', 'edly', 'ed', 'ies', 'es', 's', 'ly']) {
    if (w.endsWith(suf) && w.length - suf.length >= 3) {
      const base = w.slice(0, -suf.length);
      return suf === 'ies' ? base + 'y' : base;
    }
  }
  return w;
}

/** Words of a string (lowercased), keeping currency signs and digits. */
export function words(s) {
  return norm(s).match(/[\p{L}\p{N}₹$€£]+(?:[.,]\d+)*/gu) ?? [];
}

/** Content tokens: stems of non-stopword words. */
export function contentTokens(s) {
  return words(s).filter((w) => !STOP.has(w)).map(stem);
}

export function jaccard(a, b) {
  const A = new Set(a), B = new Set(b);
  if (A.size === 0 && B.size === 0) return 1;
  let inter = 0;
  for (const x of A) if (B.has(x)) inter++;
  return inter / (A.size + B.size - inter);
}

/** Overlap of two [start, end) spans relative to the shorter one (0..1). */
export function spanOverlap(a, b) {
  const inter = Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
  if (inter <= 0) return 0;
  const shorter = Math.min(a[1] - a[0], b[1] - b[0]) || 1;
  return inter / shorter;
}

/** FNV-1a hash, hex. Used for cache keys and item ids, not for security. */
export function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5,
};

/** Escape a string for use inside a RegExp. */
export const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Trim a string to n chars on a word boundary. */
export function clip(s, n) {
  s = String(s ?? '').trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const sp = cut.lastIndexOf(' ');
  return (sp > n * 0.6 ? cut.slice(0, sp) : cut) + '…';
}
