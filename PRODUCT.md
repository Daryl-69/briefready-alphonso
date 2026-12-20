# Product

<!-- impeccable:product-schema 1 -->

Written from the hackathon brief and the team's Round 1 research, not from an interview (the user asked for an unattended build). Facts marked (inferred) were not confirmed by the user.

## Platform

web

## Stack

delegated: static HTML, CSS and JavaScript ES modules with no framework and no build step, plus one Vercel Node function (`api/read.js`). The same engine modules run in the browser, the function and the test runner. Chosen for phone load speed and a zero-dependency repo (inferred).

## Users

- Solo freelancers in India (web, app and design work), often students or early in their careers. Client requests arrive on WhatsApp, Instagram DMs, email or marketplace chat and are read on a phone, between "request received" and "quote sent".
- Small studio leads (2 to 10 people) who turn client messages into a brief their team builds from.
- The client is an indirect user: they receive a short message of questions and answer it.
- Hackathon judges test the product during judging (they may paste their own requests).

## Product Purpose

Paste one client request or chat thread and get an editable draft brief that separates what the client actually said (Confirmed, with the quote) from unclear wording and missing decisions, plus a deliverables checklist and a short, prioritised message of questions for the client. Success: the freelancer sends the right questions before quoting, and nothing the tool assumed is presented as agreed.

## Positioning

"Read twice. Ask once." A line is Confirmed only when two independent readings of the request agree on what the client's own words say, not just when a quote exists. In the team's pilot, 7 of 8 over-reads by one AI reader passed a quote-exists check; requiring agreement blocked all 8. Questions are ordered by how often each gap caused real disputes (60 first-hand stories). Bidder requirements ("show similar work") are kept out of the scope.

## Operating Context

- Input is pasted text, often long, informal, Hinglish, or a WhatsApp export with timestamps and two speakers.
- Output is copied back into WhatsApp, email or the team's tools. No integrations.
- Used on phones as often as laptops (inferred from the WhatsApp setting).

## Capabilities and Constraints

- Labels: Confirmed, Unclear, Missing, Check (freelancer only). Provenance tags: Client said, You checked, You edited, You added.
- Free-tier APIs only (Gemini free tier). Rules-only mode sends nothing out of the browser.
- Emails, phone numbers, UPI IDs and links are masked in the browser before any text is sent. Names and addresses are not masked.
- Never present an assumption as a fact.

## Brand Commitments

- Name: BriefReady. Team: Alphonso.
- Label colours shared with the team's Round 1 deck: green Confirmed, amber Unclear, red Missing, purple Check, navy headings (inferred binding from the team's deck style).

## Evidence on Hand

- 60-request audit and 60-story dispute audit (research folder of the team's working directory; summary numbers in `bench/` and the Trust Report page).
- Round 1 pilot readings and AI adjudication in `bench/data/pilot/`.
- No user testimonials, customers or interviews exist yet. Do not invent any.

## Product Principles

1. Quote or ask: every Confirmed line shows the client's words; anything else is To be confirmed.
2. The freelancer decides: nothing is sent automatically, and every assumption is tagged.
3. Show the mechanism: a judge should see why a line is Confirmed (two readings) within seconds.
4. Works on a phone, works without the AI.

## Accessibility & Inclusion

WCAG AA contrast; labels carry a word and an icon, never colour alone; keyboard and tap reach every item; Hinglish input is expected.
