# BriefReady: read twice, ask once

**Live:** https://briefready-alphonso.vercel.app · **Trust report:** https://briefready-alphonso.vercel.app/trust.html · **Demo video (2:43):** https://drive.google.com/file/d/1mKsqhygUNJtxEal1n-ahIx8C0EU8ZMl7/view?usp=sharing · Team Alphonso (Deep Dasgupta, team leader; Gaurav Tripathi)

Paste a client's project request (one message, an email, or a whole WhatsApp chat) and get an editable draft brief:

| Label | Meaning |
|---|---|
| **Confirmed** | The client said it, and **two independent readings agree** on what their words say. Always shown with the quote. |
| **Unclear** | The client said it vaguely: "modern", "ASAP", "around 15k", "jaldi", "may include", "X or Y". Flagged at phrase level, so in "5 modern pages" only "modern" is Unclear. |
| **Missing** | A decision the request never settles (revisions, handover, payment, pages, content, done, deadline...). Nothing to quote, so it becomes a question. |
| **Check** | Only one reading found it, or the readings differ. The freelancer decides; it is never sent to the client. |

From that it builds a deliverables checklist (Confirmed lines only), marks everything else "To be confirmed", and writes a short client message with the top 5 questions, ordered by how often each gap caused a real dispute. Everything is editable and copyable; nothing is sent automatically.

Try it without pasting anything: [WhatsApp chat in Hinglish](https://briefready-alphonso.vercel.app/?sample=bakery) · [the problem statement's example](https://briefready-alphonso.vercel.app/?sample=ps) · [app post](https://briefready-alphonso.vercel.app/?sample=gym&tab=questions) · [logo email](https://briefready-alphonso.vercel.app/?sample=logo) · [hidden instruction](https://briefready-alphonso.vercel.app/?sample=inject).

## Why two readings

In our Round 1 pilot on 60 real requests, one AI reader made 8 claims the text does not support. **All 8 pass a "the quote exists" check**, which is the check most tools rely on (a real quote read as something it does not say). Requiring two independent readings to agree stops all 8. That replay runs in CI on every commit (`tests/pilot_replay.test.js`).

Measured on the same 60 requests with the live readers (details on the [Trust report](https://briefready-alphonso.vercel.app/trust.html)):

- Lines shown as agreed that a blind reviewer judged **not supported**: BriefReady Confirmed **1.1%** (2 of 183) vs a one-prompt AI brief **2.9%** (7 of 241). Lines only one reader found were 6.8% not supported; BriefReady shows those as Check.
- After fixing the patterns that review found, the same 60 give 0.6% not supported and 4.1% partly (optimistic: the fixes came from those requests).
- Both readers answered on 119 of 120 reads; median time to result 1.2 s.
- 3.9% of decisions changed status on a second run. Confirmed lines are less stable (about 1 in 5 changed), so the app keeps a paste's readings on your device: same paste, same labels.

## How it works

```
paste ──► mask (browser) ──► Reader A ┐                      ┌─► Review: Confirmed / Unclear / Missing / Check
          speakers          Reader B ┴─► deterministic gate ─┼─► Brief + checklist (editable, provenance tags)
          (browser)         (Vercel fn)    (browser)          └─► Client message (top 5 questions, copy / WhatsApp)
```

1. **In the browser:** speaker attribution for WhatsApp exports, simple chats and quoted emails (only the client's lines can become "Client said"), and masking of emails, phone numbers, UPI IDs and links.
2. **Two readers** (`api/read.js`): two different Gemini free-tier models read the masked text separately and fill the same typed slots, each point with a verbatim quote. JSON schema output, validated and clipped on the server and again in the browser.
3. **The gate** (`public/js/engine/gate.js`, plain code, no AI): every quote must exist in a client line (exact, punctuation-blind, then key-token match); both readings must agree on what it says (canonical money, dates, counts, content ownership, list containment, qualifier words like "existing" or "no"); vague, hedged, relative and "X or Y" wording demotes a line at phrase level; contradictions become Unclear; a Confirmed deadline must be a date or a duration; bidder requirements ("show similar work", "Required expertise:") are kept out of the scope; text that talks to an AI ("ignore previous instructions...") can never produce a Confirmed line.
4. **Decision packs** (website, web app, mobile app, logo/design, other) turn unsettled decisions into Missing items, and the question order comes from our dispute audit (60 first-hand stories): revisions 25%, budget/payment 20%, handover 17%...
5. **Fallbacks:** if one AI reader fails, a deterministic rule reader stands in as the second reading for exact patterns (numbers, money, dates, named platforms and features); if both fail, or the user picks Rules only, nothing leaves the browser.

## Completed in Round 2

- Paste one request, email or WhatsApp export; speaker picker ("which one is you?").
- Masking of emails, phones, UPI IDs and links before anything is sent.
- Two independent AI readers with key rotation, model fallbacks and timeouts; Support Check in a deterministic gate.
- Phrase-level vague-word, hedge, relative-time, approximation, open-list and delegation rules, with Hinglish entries ("jaldi", "simple sa", "aap dekh lo").
- Contradiction detection, "X or Y" detection, bare "app" never settles phone vs web, bidder requirements kept out of scope, prompt-injection guard.
- Not-a-project gate (job adverts, recipes, chit-chat) with "Analyze anyway".
- Review screen: the original text marked up (double underline = read twice, dashed = one reading, highlight = vague), linked both ways to the items.
- Editable brief: edit, remove, add ("You added"), keep or discard Check items ("You checked"), provenance tags on every line, deliverables checklist, To be confirmed list.
- Client message: top 5 questions with A/B/C answers, "please confirm my assumptions", copy, open in WhatsApp, email.
- Copy or download the internal brief as Markdown (tags and quotes included).
- Rules-only offline mode; recorded sample readings so demos never depend on the free tier; per-device cache.
- Phone layout (Original / Review / Brief / Questions tabs).
- Trust report page; BriefBench replay in CI; live benchmark, one-prompt baseline and blind adjudication scripts in `bench/`.

## Technology

| Part | Choice |
|---|---|
| Front end | Static HTML, CSS and JavaScript ES modules. No framework, no build step, no runtime dependencies. Fonts: Martel and Mukta (Indian type foundries), self-hosted. |
| Engine | `public/js/engine/*.js`, about 1,700 lines of plain JS shared by the browser, the Vercel function and the tests. |
| API | One Vercel Node function, `api/read.js`: input limits (12,000 characters), same-origin check, soft rate limit, bodies never logged. |
| AI models | Gemini 3.5 Flash-Lite (Reader A) and Gemini 3.1 Flash-Lite (Reader B), Google AI Studio free tier, temperature 0, JSON schema output. Fallbacks: Gemma 4, then Gemini 3 Flash (minimal thinking). |
| Hosting | Vercel Hobby, deployed from `main`. Strict Content-Security-Policy (no third-party scripts, styles or fonts). |
| Tests | `node --test` (35 tests), GitHub Actions on every push. |
| Data | `bench/data/`: 60 real public requests (300-character excerpts, names redacted), the Round 1 pilot readings and adjudication, the 60-request audit codes. |

## Changes from the Round 1 plan

| Plan said | Built | Why |
|---|---|---|
| Next.js + TypeScript + Tailwind + Zod | Plain HTML/CSS/JS modules, hand-written validation | One engine file set runs unchanged in the browser, the function and the tests; nothing to install or build; small enough to load fast on a phone. |
| Reader B = Llama on Groq | Reader B = a second Gemini model (3.1 Flash-Lite) | One free key and one quota to manage; both answer in about 1-2 s. Trade-off: both readers are Google models, measured and stated on the Trust report. The provider layer can take a second provider. |
| Single-reader mode = floor rules only | A rule reader stands in as the second reading | Exact patterns can still be confirmed when one AI reader fails, so the demo does not collapse to "everything is Check". |
| Website + generic packs in Round 2, app and logo in Round 3 | Website, web app, mobile app, logo/design and generic packs now | They were cheap once the pack format existed. |
| Trust Report numbers from human double-coding | AI-run numbers now (live run, baseline, blind adjudication); human double-coding in Round 3 | The team has not double-coded yet; the page says so. |
| (not planned) | Prompt-injection guard, "X or Y", deadline-must-be-a-date, developer-role and bidder-heading rules | Found by the blind adjudication of our own live run. |

## Round 3 plan

1. **Content Plan (new):** what the client must send for each Confirmed page and feature, who sends it, and a launch date tied to the last item arriving ("You proposed" until the client agrees). It runs on rules, with no AI.
2. **Promise Check, two-way:** checks the freelancer's draft quote against the client's words in both directions. It flags skipped asks, extras, values the client never set, silent terms and payment tied to an undefined "done".
3. **Trust Report, final:** human double-coding of 60 fresh requests, receipts per label and field on the review screen, a comparison of one prompt, one reader and two readers, and a non-Google Reader B.

Chosen from 18 candidates after a scan of about 850 rival repos and two rounds of critique by separate AI reviewers. Two earlier picks were dropped because rival teams already ship them.

## Run it locally

```bash
node --version          # 20 or later
cp .env.example .env    # add a free Gemini API key (https://aistudio.google.com/apikey)
node dev-server.mjs     # http://localhost:3000
npm test                # unit tests + BriefBench pilot replay
```

No dependencies to install. Rules-only mode and the samples work with no key at all. To deploy your own copy on Vercel, import the repo and set `GEMINI_API_KEY` (comma-separated keys are rotated: a key that hits its quota rests for the wait Gemini asks for, or an hour on a daily limit, and requests go to the next key, then the next model).

## Privacy and safety

- Masking happens in the browser; only masked text reaches the API, and the function never logs request bodies.
- The disclosure next to the Analyze button says the masked text goes to Google's free Gemini API, which may use it to improve its products, and that names and addresses are not masked. Rules only mode sends nothing.
- Model output is untrusted input: validated, clipped, and checked against the text by code. Everything is rendered as text, never HTML; the CSP blocks third-party scripts.
- Nothing is sent to the client automatically. Check items need a human decision, and every line carries who it came from.

## Limits

- Benchmarks use 300-character excerpts and AI coders/adjudicators (stated wherever the numbers appear).
- Both live readers are Google models.
- Contradictions inside free-text lists are not detected.
- The free tier can run out during heavy use; the app falls back to rules-only and says so.

## Team

- **Deep Dasgupta** (team leader): product, research and the AI pipeline (readers, gate, BriefBench).
- **Gaurav Tripathi**: front end and evaluation (review screen, brief editor, phone layout, rules, Trust report).

Built with AI coding assistance (Claude Code); every claim about accuracy is measured and reproducible from `bench/`.
