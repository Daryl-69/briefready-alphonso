---
version: 1
slug: "public-index-html"
primary_target: "public/index.html"
related_targets: []
---

# Surface brief: BriefReady app (paste -> review -> brief -> questions)

Mode: Operate. Scope: public/index.html (composer and review screen). Code-led (Operate surface; no image generation used).

Audience and job: an Indian freelancer or studio lead turning one client message or WhatsApp thread into a brief and a short message of questions, on a laptop or a phone. Judges test the same flow.

Constraints: vanilla HTML/CSS/JS, no framework; every string from the client or the model is rendered as text, never HTML; works offline in rules-only mode; phone layout below 768px uses stacked tabs (Original / Review / Brief / Questions).

Unresolved: none blocking. The user did not confirm the pinned look for the app; it extends the team's Round 1 deck identity.

## Direction contract

THESIS: The client's own message is the document, and BriefReady marks it up the way a careful second reader would. It refuses the category default of a chat-style AI answer box or a dashboard of score cards: the original text stays on screen and every claim points back into it.

OWN-WORLD: The team deck's identity. Navy serif headings (Martel), Mukta for all UI text, a white working surface on a soft blue-grey ground (#EEF3FA), bordered panels with 1px #AEB9CC rules, and the four label pastels: green #E3F3EA / #1E7B4F Confirmed, amber #FFF0D2 / #8A5300 Unclear, red #FCE6E4 / #B3261E Missing with dashed borders (nothing to quote), purple #EFE8F8 / #6A3FA0 Check. Signature move: in the original text, words both readings confirmed carry a green double underline (read twice), words only one reading found carry a single dashed purple underline, and vague words get an amber highlighter.

STORY: The visitor pastes a request or picks a sample, and within seconds sees what the client said, what is vague and what is missing, each tied to the client's words. They settle the Check items, edit the brief and checklist, then copy the questions into WhatsApp.

FIRST VIEWPORT: Desktop: a slim top bar (BriefReady wordmark left; How it works, Trust report, Source code right). Left column, about 60%: the "Client's message" paste area at full height with sample chips above it and, below it, the privacy mode switch (Two AI readers / Rules only) with its one-line disclosure and the primary Analyze button. Right column: a legend panel showing "Build a modern website quickly" already marked up with the signature underlines, and the four labels explained in one line each. Phone: paste area first, then Analyze, samples, legend.

FORM: Operate tool shell (top bar, two work areas, standard tabs and form controls). seed: none (pinned, partial). The roll was skipped in an unattended run. Only the visual language is pinned, from the team's Round 1 deck: "Visual language should match the team's deck: serif navy headings, pastel label cards (green confirmed, amber unclear, red missing, purple check)". The first surface comes from the problem statement's own workflow (paste a request, get an editable brief). The user has not confirmed either for the app. Phone order: paste area, Analyze, then samples and legend.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
