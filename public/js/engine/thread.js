// Speaker attribution for pasted chats and emails.
// Only lines written by the client may become "Client said".

const WA_IOS = /^\u200e?\[(\d{1,4}[\/.-]\d{1,2}[\/.-]\d{1,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap]\.?\s?[Mm]\.?)?)\]\s*([^:\n]{1,40}?):\s?/;
const WA_ANDROID = /^\u200e?(\d{1,4}[\/.-]\d{1,2}[\/.-]\d{1,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s?[APap]\.?\s?[Mm]\.?)?)\s+[-–]\s+([^:\n]{1,40}?):\s?/;
const WA_PREFIX = /^\u200e?\[?\d{1,4}[\/.-]\d{1,2}[\/.-]\d{1,4},?\s+\d{1,2}:\d{2}/;
const SIMPLE = /^([A-Za-z][\w.'-]*(?: [A-Za-z][\w.'-]*){0,2}):\s+(?=\S)/;

// Words that start "Label: value" lines in a normal request; never treat them as speakers.
const LABELS = new Set(('budget deadline pages page timeline time features feature requirements requirement note notes ps p.s project scope ' +
  'platform design content payment location contact phone email name website url link price cost duration delivery date language ' +
  'languages skills tags category subject re to from cc bcc hi hello hey dear thanks thank regards step phase item example eg ie about ' +
  'home services service goal goals objective objectives description details detail summary overview type budget range tech stack ' +
  'stack deliverables deliverable target audience users hosting domain colors colours colour color style references reference logo ' +
  'pricing timeframe deadline? important update edit sections section menu gallery admin app apps web mobile android ios option options ' +
  'q a question answer answers yes no ok okay').split(' '));

/**
 * @typedef {{speaker: string|null, start: number, end: number, headerEnd: number}} Segment
 * @param {string} text
 * @returns {{isThread: boolean, speakers: {name: string, count: number}[], segments: Segment[], format: string}}
 */
export function parseThread(text) {
  const lines = [];
  let off = 0;
  for (const raw of text.split('\n')) {
    lines.push({ raw, start: off, end: off + raw.length });
    off += raw.length + 1;
  }

  // 1) WhatsApp export formats
  let format = '';
  let waCount = 0;
  for (const l of lines) if (WA_IOS.test(l.raw) || WA_ANDROID.test(l.raw)) waCount++;
  const segments = [];
  if (waCount >= 2) {
    format = 'whatsapp';
    let cur = null;
    for (const l of lines) {
      const m = WA_IOS.exec(l.raw) || WA_ANDROID.exec(l.raw);
      if (m) {
        cur = { speaker: m[3].replace(/^\u200e/, '').trim(), start: l.start, headerEnd: l.start + m[0].length, end: l.end };
        segments.push(cur);
      } else if (WA_PREFIX.test(l.raw)) {
        cur = null; // system line ("Messages and calls are end-to-end encrypted"): belongs to no one
      } else if (cur) {
        cur.end = l.end; // continuation line of a multi-line message
      }
    }
  } else {
    // 2) simple "Name: message" chats (needs 2+ real names, not field labels)
    const simple = lines.map((l) => {
      const m = SIMPLE.exec(l.raw);
      if (!m) return null;
      const name = m[1].trim();
      if (LABELS.has(name.toLowerCase())) return null;
      return { name, len: m[0].length };
    });
    const names = new Set(simple.filter(Boolean).map((x) => x.name.toLowerCase()));
    const speakerLines = simple.filter(Boolean).length;
    if (names.size >= 2 && speakerLines >= 3) {
      format = 'chat';
      let cur = null;
      lines.forEach((l, i) => {
        const s = simple[i];
        if (s) {
          cur = { speaker: s.name, start: l.start, headerEnd: l.start + s.len, end: l.end };
          segments.push(cur);
        } else if (cur) {
          cur.end = l.end;
        } else if (l.raw.trim()) {
          cur = { speaker: null, start: l.start, headerEnd: l.start, end: l.end };
          segments.push(cur);
        }
      });
    }
  }

  // 3) email quoting: lines starting with ">" are earlier messages
  if (!format) {
    const quoted = lines.filter((l) => /^\s*>/.test(l.raw)).length;
    const nonBlank = lines.filter((l) => l.raw.trim()).length;
    if (quoted >= 1 && quoted < nonBlank) {
      format = 'email';
      let cur = null;
      for (const l of lines) {
        const who = /^\s*>/.test(l.raw) ? 'Quoted earlier message' : 'Email body';
        if (cur && cur.speaker === who) cur.end = l.end;
        else { cur = { speaker: who, start: l.start, headerEnd: l.start, end: l.end }; segments.push(cur); }
      }
    }
  }

  if (!format) {
    return { isThread: false, speakers: [], segments: [{ speaker: null, start: 0, end: text.length, headerEnd: 0 }], format: 'plain' };
  }
  const counts = new Map();
  for (const s of segments) if (s.speaker) counts.set(s.speaker, (counts.get(s.speaker) || 0) + 1);
  const speakers = [...counts].map(([name, count]) => ({ name, count }));
  return { isThread: speakers.length >= 2 || format === 'email', speakers, segments, format };
}

/**
 * Guess which speakers are the freelancer: in a chat the client usually writes first.
 * @returns {string[]}
 */
export function guessMine(thread) {
  if (!thread.isThread) return [];
  if (thread.format === 'email') return ['Quoted earlier message'];
  const first = thread.segments.find((s) => s.speaker)?.speaker;
  const named = thread.speakers.find((s) => /^(me|you|freelancer|developer|designer)$/i.test(s.name));
  if (named) return [named.name];
  return thread.speakers.map((s) => s.name).filter((n) => n !== first);
}

/**
 * Character ranges written by the client (all speakers not in `mine`), message headers excluded.
 * @returns {[number, number][]}
 */
export function clientRanges(thread, mine = []) {
  const mineSet = new Set(mine);
  if (!thread.isThread) return thread.segments.map((s) => [s.start, s.end]);
  return thread.segments
    .filter((s) => s.speaker && !mineSet.has(s.speaker))
    .map((s) => [s.headerEnd, s.end]);
}

export function inRanges(ranges, s, e) {
  return ranges.some(([a, b]) => s >= a && e <= b);
}
