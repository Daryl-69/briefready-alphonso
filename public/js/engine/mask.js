// Masks contact details before any text leaves the browser.
// Emails, phone numbers, UPI IDs and links become tokens like "[email 1]".
// Names and street addresses are NOT masked (stated in the disclosure).

const UPI_HANDLES = 'okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl|kotak|hdfcbank|icici|sbi|axisbank|yesbank|barodampay|unionbank|freecharge|jupiteraxis|slc|pthdfc|ptsbi|ptyes|ptaxis|waicici|wahdfcbank|waaxis|wasbi|ikwik|airtel|jio|postbank|idfcfirst|indus|federal|rbl|aubank|dbs|hsbc|citi';

const PATTERNS = [
  { kind: 'email', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g },
  { kind: 'UPI', re: new RegExp(`\\b[A-Za-z0-9._-]{2,64}@(?:${UPI_HANDLES})\\b`, 'gi') },
  { kind: 'link', re: /\b(?:https?:\/\/|www\.)[^\s<>"'()]+[^\s<>"'().,!?;:]/gi },
  // bare domains: lowercase TLD only (so "ASP.NET" and "Hi.Me" stay text), and not a known library name
  { kind: 'link', re: /\b(?!(?:socket|asp|node|vue|next|nuxt|chart|three|d3|express|react|ember|backbone|angular|deno|bun)\.)[A-Za-z0-9][A-Za-z0-9-]{1,62}\.(?:com|in|net|org|co\.in|co|io|app|dev|shop|store|site|online|xyz|info|biz|me|ai)\b(?:\/[^\s<>"'()]*[^\s<>"'().,!?;:])?/g },
  { kind: 'phone', re: /(?<![\d₹$])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g },
  { kind: 'phone', re: /(?<![\d₹$])\+\d{1,3}[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,4}(?!\d)/g },
];

/**
 * @param {string} text original text
 * @returns {{masked: string, tokens: {token: string, kind: string, original: string}[],
 *   toOriginal: (s: number, e: number) => [number, number], unmask: (s: string) => string}}
 */
export function mask(text) {
  // collect non-overlapping matches, earlier patterns win
  const hits = [];
  const taken = (s, e) => hits.some((h) => s < h.e && e > h.s);
  for (const { kind, re } of PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      const s = m.index, e = m.index + m[0].length;
      if (!taken(s, e)) hits.push({ s, e, kind, value: m[0] });
    }
  }
  hits.sort((a, b) => a.s - b.s);

  const counters = {};
  const byValue = new Map();
  const tokens = [];
  let masked = '';
  const startMap = []; // masked index -> original start
  const endMap = []; // masked index -> original end (exclusive)
  let pos = 0;
  const copy = (from, to) => {
    for (let i = from; i < to; i++) { masked += text[i]; startMap.push(i); endMap.push(i + 1); }
  };
  for (const h of hits) {
    copy(pos, h.s);
    const key = h.kind + '|' + h.value.toLowerCase();
    let token = byValue.get(key);
    if (!token) {
      counters[h.kind] = (counters[h.kind] || 0) + 1;
      token = `[${h.kind} ${counters[h.kind]}]`;
      byValue.set(key, token);
      tokens.push({ token, kind: h.kind, original: h.value });
    }
    for (let k = 0; k < token.length; k++) { masked += token[k]; startMap.push(h.s); endMap.push(h.e); }
    pos = h.e;
  }
  copy(pos, text.length);

  const toOriginal = (s, e) => {
    if (masked.length === 0) return [0, 0];
    s = Math.max(0, Math.min(s, masked.length - 1));
    e = Math.max(s + 1, Math.min(e, masked.length));
    return [startMap[s], endMap[e - 1]];
  };
  const unmask = (s) => {
    let out = String(s ?? '');
    for (const t of tokens) out = out.split(t.token).join(t.original);
    return out;
  };
  return { masked, tokens, toOriginal, unmask };
}
