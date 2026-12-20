// Turns an analysis plus the freelancer's decisions into the brief, the checklist,
// the client questions and the two copy targets (client message and internal brief).

import { PACKS, WEIGHT, SLOT_LABEL, DISPUTE_SHARE, questionFor, unclearLead } from './packs.js';
import { hash } from './text.js';

export const TAG_LABEL = { client: 'Client said', checked: 'You checked', edited: 'You edited', added: 'You added' };

/** Empty decision state. */
export const newDecisions = () => ({ checks: {}, edits: {}, removed: [], added: [], questions: {}, ticked: {} });

/**
 * Apply the freelancer's decisions to the analysis.
 * @returns {object} view model
 */
export function compose(analysis, d = newDecisions(), unmask = (s) => s) {
  const removed = new Set(d.removed);
  const items = [];
  for (const base of analysis.items) {
    if (removed.has(base.id)) continue;
    const it = { ...base, quote: base.quote != null ? unmask(base.quote) : null, value: unmask(base.value), alt: base.alt != null ? unmask(base.alt) : base.alt };
    if (it.label === 'check') {
      const c = d.checks[it.id];
      if (c === 'drop') continue;
      if (c === 'keep') { it.label = 'confirmed'; it.tag = 'checked'; }
      if (typeof c === 'string' && c.startsWith('alt:')) { it.label = 'confirmed'; it.tag = 'checked'; it.value = it.alt; }
    }
    if (d.edits[it.id] != null && d.edits[it.id] !== it.value) {
      it.originalValue = it.value;
      it.value = d.edits[it.id];
      if (it.label === 'confirmed') it.tag = 'edited';
    }
    items.push(it);
  }
  for (const a of d.added) {
    items.push({ id: a.id, label: 'confirmed', slot: a.slot, value: a.value, quote: null, tag: 'added', readers: [] });
  }

  const pack = analysis.pack;
  const by = (slot) => items.filter((it) => it.slot === slot);
  const status = {};
  for (const slot of pack) {
    const g = by(slot);
    if (g.some((it) => it.label === 'confirmed' && it.tag !== 'added')) status[slot] = 'confirmed';
    else if (g.some((it) => it.tag === 'added')) status[slot] = 'assumed';
    else if (g.some((it) => it.label === 'unclear')) status[slot] = 'unclear';
    else if (g.some((it) => it.label === 'check')) status[slot] = 'check';
    else status[slot] = 'missing';
  }

  // Missing items, one per unsettled decision with nothing quotable
  const missing = pack.filter((s) => status[s] === 'missing').map((slot) => ({
    id: hash(`missing|${slot}`), label: 'missing', slot, value: 'Not stated',
    why: `The request does not say anything about ${SLOT_LABEL[slot].toLowerCase()}.`,
  }));

  // Questions: open decisions in dispute order; Unclear first among equals (the client raised it)
  const open = pack.filter((s) => ['missing', 'unclear', 'check'].includes(status[s]));
  const type = analysis.type;
  let cands = open.map((slot) => {
    const unclear = by(slot).find((it) => it.label === 'unclear');
    // "app" alone: phone or web changes the whole quote, so it is asked early
    const base = slot === 'platform' && type === 'app' ? 0.95 : (WEIGHT[slot] ?? 0.1);
    const w = base * (status[slot] === 'unclear' ? 1.25 : status[slot] === 'check' ? 0.8 : 1);
    const lead = !unclear ? null
      : unclear.kind === 'contradiction' ? unclear.why.replace('The request says both', 'You mentioned both')
      : unclearLead(unclear.quote && unclear.quote.length <= 50 ? unclear.quote : (unclear.phrase || unclear.value));
    return { key: slot, slots: [slot], w, phrase: unclear ? (unclear.phrase || unclear.value) : null, lead, status: status[slot] };
  });
  const bi = cands.findIndex((c) => c.key === 'budget'), pi = cands.findIndex((c) => c.key === 'payment');
  if (bi !== -1 && pi !== -1 && !cands[bi].phrase && !cands[pi].phrase) {
    const merged = { key: 'budget_payment', slots: ['budget', 'payment'], w: Math.max(cands[bi].w, cands[pi].w), phrase: null, lead: null, status: 'missing' };
    cands = cands.filter((_, i) => i !== bi && i !== pi).concat(merged);
  }
  cands.sort((a, b) => b.w - a.w || pack.indexOf(a.slots[0]) - pack.indexOf(b.slots[0]));
  const qtype = type === 'app' ? 'app' : type;
  const questions = cands.map((c, i) => {
    const tpl = questionFor(c.key, c.key === 'platform' && type === 'app' ? 'app' : qtype);
    const o = d.questions[c.key] || {};
    const text = o.text ?? ((c.lead ? c.lead + ' ' : '') + tpl.q);
    return {
      key: c.key, slots: c.slots, text, options: o.options ?? tpl.opts,
      include: o.include ?? i < 5, rank: i + 1, phrase: c.phrase, status: c.status,
      why: DISPUTE_SHARE[c.slots[0]] ? `${DISPUTE_SHARE[c.slots[0]]} of the 60 dispute stories we studied involved ${SLOT_LABEL[c.slots[0]].toLowerCase()}.` : '',
    };
  });

  const confirmed = items.filter((it) => it.label === 'confirmed' && it.slot !== 'project' && it.slot !== 'bidder');
  const assumptions = items.filter((it) => it.tag === 'added');
  const project = items.find((it) => it.slot === 'project' && it.label === 'confirmed');
  const headline = project ? project.value : analysis.typeLabel;

  // Deliverables checklist: confirmed pages, features and deliverables (pages lists split into lines)
  const checklist = [];
  for (const it of confirmed) {
    if (!['pages', 'features', 'deliverables'].includes(it.slot)) continue;
    const parts = it.slot === 'pages' && /,|\band\b|&/.test(it.value) && !/\d/.test(it.value)
      ? it.value.split(/\s*(?:,|\band\b|&)\s*/).filter(Boolean).map((p) => (/page$/i.test(p) ? p : `${p} page`))
      : [it.slot === 'pages' && !/\d/.test(it.value) ? it.value.replace(/\s*pages?$/i, '') + ' page' : it.value];
    parts.forEach((p, k) => {
      const id = `${it.id}:${k}`;
      checklist.push({ id, text: capital(p), tag: it.tag, ticked: !!d.ticked[id] });
    });
  }

  const tbc = pack.filter((s) => status[s] !== 'confirmed').map((slot) => {
    const u = by(slot).find((it) => it.label === 'unclear');
    const a = by(slot).find((it) => it.tag === 'added');
    const said = u ? (u.quote && u.quote.length <= 50 ? u.quote : (u.phrase || u.value)) : '';
    return { slot, label: SLOT_LABEL[slot], status: status[slot], note: a ? `my assumption: ${a.value}` : u ? `client wrote "${said}"` : '' };
  });

  const view = {
    items, missing, status, questions, confirmed, assumptions, checklist, tbc, headline,
    bidder: items.filter((it) => it.label === 'bidder'),
    unclear: items.filter((it) => it.label === 'unclear'),
    checks: items.filter((it) => it.label === 'check'),
    counts: {
      confirmed: confirmed.length,
      unclear: items.filter((it) => it.label === 'unclear').length,
      missing: missing.length,
      check: items.filter((it) => it.label === 'check').length,
    },
  };
  view.clientMessage = d.clientMessage ?? clientMessage(view);
  return view;
}

const capital = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const LETTERS = ['A', 'B', 'C', 'D'];

/** Plain text for WhatsApp or email. No tags, no internal notes. */
export function clientMessage(view) {
  const qs = view.questions.filter((q) => q.include);
  const lines = [];
  lines.push('Hi! Thanks for sending the details. Before I send you a quote, could you answer a few quick questions?');
  if (qs.length) lines.push('You can reply with just the number and letter, like 1A, 2C.');
  lines.push('');
  qs.forEach((q, i) => {
    lines.push(`${i + 1}. ${q.text}`);
    q.options.forEach((o, k) => lines.push(`   ${LETTERS[k]}) ${o}`));
    lines.push('');
  });
  if (view.assumptions.length) {
    lines.push('Please also confirm my assumptions:');
    for (const a of view.assumptions) lines.push(`- ${SLOT_LABEL[a.slot] || 'Detail'}: ${a.value}`);
    lines.push('');
  }
  lines.push('Thank you!');
  return lines.join('\n');
}

/** Markdown brief for the freelancer or the team. Tags and quotes included. */
export function briefMarkdown(view, original, meta = {}) {
  const L = [];
  const date = meta.date || new Date().toISOString().slice(0, 10);
  L.push(`# Project brief (draft): ${capital(view.headline)}`);
  L.push('');
  L.push(`Made with BriefReady on ${date}. A line tagged "Client said" quotes the client and was read the same way by two independent readings. Nothing else is presented as agreed.`);
  L.push('');
  L.push('## Confirmed');
  if (!view.confirmed.length) L.push('- Nothing is confirmed yet.');
  const slots = [...new Set(view.confirmed.map((c) => c.slot))];
  for (const slot of slots) {
    for (const c of view.confirmed.filter((x) => x.slot === slot)) {
      const q = c.quote ? ` (quote: "${c.quote}")` : '';
      L.push(`- **${SLOT_LABEL[slot] || 'Detail'}:** ${c.value}${q} [${TAG_LABEL[c.tag] || 'Client said'}]`);
    }
  }
  L.push('');
  L.push('## Deliverables checklist');
  if (!view.checklist.length) L.push('- [ ] To be confirmed');
  for (const c of view.checklist) L.push(`- [${c.ticked ? 'x' : ' '}] ${c.text}`);
  L.push('');
  L.push('## To be confirmed');
  if (!view.tbc.length) L.push('- Nothing open.');
  for (const t of view.tbc) L.push(`- **${t.label}:** To be confirmed${t.note ? ` (${t.note})` : ''}`);
  if (view.unclear.length) {
    L.push('');
    L.push('## Unclear wording');
    for (const u of view.unclear) L.push(`- "${u.quote || u.value}": ${u.why}`);
  }
  if (view.assumptions.length) {
    L.push('');
    L.push('## My assumptions (not agreed yet)');
    for (const a of view.assumptions) L.push(`- ${SLOT_LABEL[a.slot] || 'Detail'}: ${a.value} [You added]`);
  }
  if (view.bidder.length) {
    L.push('');
    L.push('## Requirements for the freelancer (not part of the scope)');
    for (const b of view.bidder) L.push(`- ${b.value}`);
  }
  L.push('');
  L.push('## Questions for the client');
  view.questions.filter((q) => q.include).forEach((q, i) => L.push(`${i + 1}. ${q.text}`));
  L.push('');
  L.push('## Original request');
  for (const line of String(original).split('\n')) L.push(`> ${line}`);
  return L.join('\n');
}
