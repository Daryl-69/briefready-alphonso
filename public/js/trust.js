// Renders data/trust.json. Text only, no HTML from data.
const $ = (s) => document.querySelector(s);
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) if (v != null) (k === 'class' ? (el.className = v) : el.setAttribute(k, v));
  for (const kid of kids.flat(3)) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}
const pct = (x) => (x == null ? 'n/a' : `${x}%`);
const sec = (title, ...body) => h('section', null, h('h2', null, title), ...body);
const table = (head, rows) => h('table', { class: 'data' }, h('thead', null, h('tr', null, head.map((c) => h('th', { scope: 'col' }, c)))),
  h('tbody', null, rows.map((r) => h('tr', null, r.map((c, i) => h('td', { class: i ? 'num' : null }, c))))));

async function main() {
  let d;
  try { d = await (await fetch('data/trust.json', { cache: 'no-store' })).json(); } catch { $('#trust-body').textContent = 'Could not load the numbers.'; return; }
  const out = [];
  $('#lede').textContent = `Measured on the first ~300 characters of 60 real client requests (the readers saw excerpts, not whole posts). Last updated ${d.updated}, engine ${d.engine}. Every number here can be re-run from the repository.`;

  const a = d.adjudication;
  if (a) {
    const s = a.sources;
    out.push(sec('Lines shown as agreed that the text does not support',
      h('p', null, 'A blind reviewer checked every line each tool presented as agreed, without knowing which tool made it.'),
      h('div', { class: 'compare' },
        h('div', { class: 'ours' }, h('span', { class: 'lbl' }, 'BriefReady Confirmed'), h('span', { class: 'big' }, pct(a.notSupportedPct.briefready_confirmed)),
          h('span', { class: 'sub' }, `not supported (${s.briefready_confirmed.not_supported} of ${s.briefready_confirmed.total}); ${pct(a.partlyPct.briefready_confirmed)} partly`)),
        h('div', null, h('span', { class: 'lbl' }, 'One-prompt AI brief'), h('span', { class: 'big' }, pct(a.notSupportedPct.baseline_confirmed)),
          h('span', { class: 'sub' }, `not supported (${s.baseline_confirmed.not_supported} of ${s.baseline_confirmed.total}); ${pct(a.partlyPct.baseline_confirmed)} partly`)),
        h('div', null, h('span', { class: 'lbl' }, 'Lines only one reader found'), h('span', { class: 'big' }, pct(a.notSupportedPct.single_reader)),
          h('span', { class: 'sub' }, `not supported (${s.single_reader.not_supported} of ${s.single_reader.total}). BriefReady shows these as Check, never Confirmed.`))),
      d.afterFix ? h('p', null, `After this review we fixed the patterns it found (vague-word removal leaving holes, "may include" lists, "WordPress developer" read as the platform). Re-run on the same 60 requests, ${pct(d.afterFix.notSupportedPct)} of ${d.afterFix.confirmed} Confirmed lines are not supported and ${pct(d.afterFix.partlyPct)} partly. That second figure is optimistic, because the fixes came from these same requests; Round 3 measures on a fresh set.`) : null,
      h('p', { class: 'muted' }, d.notes.adjudicator, ' ', d.notes.baseline)));
  }

  const p = d.pilot;
  if (p) {
    out.push(sec('The finding BriefReady is built on (checked on every commit)',
      h('p', null, `In the Round 1 pilot, one AI reader made ${p.overReads.total} claims the text does not support. With our quote checker, ${p.overReads.passQuoteExists} of ${p.overReads.total} still pass a "the quote exists" check, which is what most tools rely on. Replayed through the shipped gate, ${p.overReads.reachConfirmed} of ${p.overReads.total} reach Confirmed.`),
      table(['Pilot replay', 'Result'], [
        ['Over-reads that pass a quote-exists check', `${p.overReads.passQuoteExists} of ${p.overReads.total}`],
        ['Over-reads that reach Confirmed in BriefReady', `${p.overReads.reachConfirmed} of ${p.overReads.total}`],
        ['Agreed values the adjudicator judged not supported, still Confirmed', `${p.agreedValues.not_supported?.confirmed ?? 0} of ${p.agreedValues.not_supported?.total ?? 0}`],
      ]),
      h('p', { class: 'muted' }, 'Pilot readings came from two Claude models (same family). The replay is a test in CI: tests/pilot_replay.test.js.')));
  }

  const l = d.live;
  if (l) {
    out.push(sec('Live run on the same 60 requests',
      table(['Measure', 'Result'], [
        ['Both readers answered', `${l.reliability.bothReaders} of ${l.reliability.reads} reads (${pct(l.reliability.pct)})`],
        ['Time to result (slower reader)', `median ${(l.latencyMs.p50 / 1000).toFixed(1)} s, 90th percentile ${(l.latencyMs.p90 / 1000).toFixed(1)} s`],
        ['Per request', `${l.perRequest.confirmed} confirmed, ${l.perRequest.unclear} unclear, ${l.perRequest.check} to check, ${l.perRequest.missing} missing`],
        ['Points both readers agreed on', `${pct(l.agreement.agreedPct)} (${l.agreement.agreed}); ${l.agreement.single} found by one reader, ${l.agreement.differ} read differently`],
        ['Quotes that did not exist in the text', `${l.quotes.unverified} of ${l.quotes.verified + l.quotes.unverified} (${pct(l.quotes.unverifiedPct)}), dropped`],
        ['Decisions whose status changed on a second run', `${l.rerun.slotFlips} of ${l.rerun.slotsCompared} (${pct(l.rerun.slotFlipPct)})`],
        ['Confirmed decisions that changed on a second run', `${l.rerun.confirmedFlips} of ${l.rerun.confirmedCompared} (${pct(l.rerun.confirmedFlipPct)})`],
      ]),
      h('p', null, `The free models are not fully repeatable even at temperature 0, so a Confirmed line can turn into a Check on a second run. That is why BriefReady keeps the readings of a paste on your device: the same paste gives the same labels there.`),
      h('p', { class: 'muted' }, d.notes.readers)));

    const va = l.vsAudit;
    const name = { deadline_concrete: 'A real deadline', content_owner_stated: 'Who supplies content', done_criteria_stated: 'What counts as done', platform_tech_stated: 'Platform or tech', features_stated: 'Features' };
    out.push(sec('Against our audit of the same requests',
      h('p', null, 'Our 60-request audit coded which decisions each full request states. BriefReady read only the first ~300 characters, so it misses things stated later; the column that matters is what it confirmed where the audit found nothing.'),
      table(['Decision', 'Audit: not stated', 'BriefReady confirmed anyway', 'Audit: stated', 'BriefReady found'],
        Object.entries(va).map(([k, v]) => [name[k] || k, v.auditNotStated, v.confirmedAnyway, v.auditStated, v.foundByBriefReady])),
      h('p', { class: 'muted' }, 'The audit was coded by an AI session (a blind second coder agreed 88% of the time, kappa 0.60). Human double-coding is planned for Round 3.')));
  }

  out.push(sec('Limits', h('ul', null,
    h('li', null, 'Excerpts of about 300 characters, not whole requests.'),
    h('li', null, 'Both live readers are Google models (different versions). The Round 1 plan named a Llama reader on Groq; the provider layer supports a second provider when a key is added.'),
    h('li', null, 'Adjudication and audit coding were done by AI sessions. Nobody has double-coded these by hand yet.'),
    h('li', null, 'Contradictions inside free-text lists are not detected.'))));

  out.push(sec('Re-run it', h('pre', null, 'npm test                      # unit tests + pilot replay\nnode bench/replay_pilot.mjs\nnode bench/run_live.mjs 2      # needs GEMINI_API_KEY\nnode bench/score_live.mjs bench/results/live_<date>.json\nnode bench/build_trust.mjs')));

  $('#trust-body').replaceChildren(...out);
}
main();
