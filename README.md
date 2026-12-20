# BriefReady: read twice, ask once

Paste a client's project request (one message, an email, or a whole WhatsApp chat) and get an editable draft brief:

- **Confirmed**: what the client actually said, with the quote. A line is Confirmed only when **two independent readings agree** on what the client's own words say.
- **Unclear**: vague, hedged or relative wording ("modern", "ASAP", "around 15k", "jaldi"), at phrase level.
- **Missing**: decisions the request never settles (revisions, handover, payment, pages, content, done...).
- **Check**: lines only one reading found, or where the readings differ. The freelancer decides; never sent to the client.

Then a deliverables checklist built only from Confirmed lines, "To be confirmed" for everything else, and a short client message with the top 5 questions, ordered by how often each gap caused a real dispute. Everything is editable and copyable.

Team Alphonso: Deep Dasgupta (team leader), Gaurav Tripathi.

Full documentation (architecture, decisions, models, data, tests, limits) is being written in this file as the Round 2 build lands.

## Run it locally

```bash
node --version          # 20 or later
cp .env.example .env    # add a free Gemini API key (https://aistudio.google.com/apikey)
node dev-server.mjs     # http://localhost:3000
npm test                # unit tests + BriefBench pilot replay
```

No dependencies to install. Rules-only mode works with no key at all.
