---
name: BriefReady
description: The client's own message, marked up the way a careful second reader would.
colors:
  navy: "#1f2a44"
  navy-hover: "#2c3a5c"
  ink: "#26303f"
  muted: "#5b6475"
  line: "#aeb9cc"
  line-soft: "#d6deea"
  ground: "#eef3fa"
  surface: "#ffffff"
  wash: "#f6f9fd"
  link-blue: "#2b4c7e"
  blue-bg: "#e7eef9"
  blue-line: "#a9bcd9"
  ready-mint: "#8fd7b0"
  confirmed-green: "#1e7b4f"
  confirmed-bg: "#e3f3ea"
  confirmed-line: "#8cc7a7"
  unclear-amber: "#8a5300"
  unclear-bg: "#fff0d2"
  unclear-mark: "#ffe0a1"
  unclear-line: "#e9b44c"
  missing-red: "#b3261e"
  missing-bg: "#fce6e4"
  missing-line: "#e7a29c"
  check-purple: "#6a3fa0"
  check-bg: "#efe8f8"
  check-line: "#b9a1dc"
typography:
  headline:
    fontFamily: "Martel, Cambria, Georgia, serif"
    fontSize: "1.6rem"
    fontWeight: 800
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Martel, Cambria, Georgia, serif"
    fontSize: "1.15rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  title-sm:
    fontFamily: "Martel, Cambria, Georgia, serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.25
  figure:
    fontFamily: "Martel, Cambria, Georgia, serif"
    fontSize: "1.9rem"
    fontWeight: 800
    lineHeight: 1.1
  body:
    fontFamily: "Mukta, Segoe UI, Nirmala UI, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
    fontFeature: "tnum"
  document:
    fontFamily: "Mukta, Segoe UI, Nirmala UI, system-ui, sans-serif"
    fontSize: "1.02rem"
    fontWeight: 400
    lineHeight: 1.95
  label:
    fontFamily: "Mukta, Segoe UI, Nirmala UI, system-ui, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 600
    lineHeight: 1.6
rounded:
  xs: "4px"
  sm: "6px"
  lg: "10px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "18px"
  xl: "24px"
components:
  button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.navy}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "40px"
  button-hover:
    backgroundColor: "{colors.wash}"
  button-primary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.navy-hover}"
  button-link:
    textColor: "{colors.link-blue}"
    padding: "4px 6px"
    height: "28px"
  chip:
    backgroundColor: "{colors.wash}"
    textColor: "{colors.navy}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  chip-selected:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
  tag-confirmed:
    backgroundColor: "{colors.confirmed-bg}"
    textColor: "{colors.confirmed-green}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "1px 8px 1px 6px"
  tag-unclear:
    backgroundColor: "{colors.unclear-bg}"
    textColor: "{colors.unclear-amber}"
    rounded: "{rounded.pill}"
  tag-missing:
    backgroundColor: "{colors.missing-bg}"
    textColor: "{colors.missing-red}"
    rounded: "{rounded.pill}"
  tag-check:
    backgroundColor: "{colors.check-bg}"
    textColor: "{colors.check-purple}"
    rounded: "{rounded.pill}"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "20px 22px"
  item-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "8px 10px"
  topbar:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.surface}"
    height: "56px"
    padding: "0 24px"
---

# Design System: BriefReady

## Overview

**Creative North Star: "The Second Reader's Margin"**

BriefReady is a working tool, and its look is a careful colleague's markup on someone else's text. The client's message stays on screen as the document; everything the app says points back into it with an underline, a dashed underline or a highlighter stroke. The identity extends the team's Round 1 deck: navy serif headings, white bordered panels on a soft blue-grey ground, and four label pastels that each mean exactly one thing. The user has not yet confirmed this deck identity for the app, so treat the system as provisional where it goes beyond the deck.

Density is medium: an Operate shell with a slim navy top bar, two work areas side by side on desktop, and tabs that stack everything into one column on a phone. Panels are flat white cards with a 1px rule and a faint ambient shadow. Colour is almost all neutral; the pastels appear only where a claim is being labelled.

**Key Characteristics:**
- Navy serif (Martel) for headings, Mukta for every word of UI and every word of the client's text.
- White panels with 1px blue-grey rules on a pale blue-grey ground.
- Four state colours (Confirmed green, Unclear amber, Missing red, Check purple), each always paired with a word and a drawn icon.
- The signature: marks drawn on the client's own text (double green underline, dashed purple underline, amber highlighter).
- One drawn SVG icon set: 24px grid, 1.75 stroke, round caps.

## Colors

A quiet navy-and-paper palette with four meaning-bearing pastels; everything outside those four states is navy, ink or grey.

### Primary
- **Deck Navy** (#1f2a44): headings, the top bar, primary buttons, selected chips and tabs, the brief's field keys. The one colour of authority.
- **Pressed Navy** (#2c3a5c): primary button hover only.
- **Link Blue** (#2b4c7e) with **Blue Wash** (#e7eef9) and **Blue Rule** (#a9bcd9): links, link-buttons, focus rings and the focused-item glow, and the info banner.
- **Ready Mint** (#8fd7b0): the "Ready" half of the wordmark and the toast icon, both on navy. Never used on white.

### Secondary (state labels)
Each state has a text colour, a pastel background and a rule colour, used together.
- **Confirmed Green** (#1e7b4f / #e3f3ea / #8cc7a7): read the same way by both readers and quoted from the client.
- **Unclear Amber** (#8a5300 / #fff0d2 / #e9b44c), plus **Highlighter** (#ffe0a1) for vague words in the text and for text selection.
- **Missing Red** (#b3261e / #fce6e4 / #e7a29c): decisions the message never settles. Always with a dashed border, because there is nothing to quote.
- **Check Purple** (#6a3fa0 / #efe8f8 / #b9a1dc): found by only one reader; the person should check it.

### Neutral
- **Ink** (#26303f): body text.
- **Muted Slate** (#5b6475): secondary text, hints, counts, the bidder's own lines.
- **Rule** (#aeb9cc): panel, button and input borders.
- **Soft Rule** (#d6deea): inner dividers, item cards, quote boxes.
- **Ground** (#eef3fa): page background.
- **Surface** (#ffffff): panels, inputs, cards.
- **Wash** (#f6f9fd): tab strips, quotes, chips, table headers, legend example.

### Named Rules
**The One Meaning Rule.** Green, amber, red and purple belong to the four labels and nothing else. A chart or decoration never borrows them. Green alone extends to "settled or safe" states in the build: pressed toggles, ticked checklist boxes, the ready-to-send message field, and the check icons in the privacy disclosure and how-it-works steps.

**The Word-and-Icon Rule.** A state colour never appears alone: every tag carries its word and its drawn icon, and Missing adds a dashed border so the state survives without colour.

## Typography

**Display Font:** Martel (with Cambria, Georgia, serif), self-hosted at 700 and 800.
**Body Font:** Mukta (with Segoe UI, Nirmala UI, system-ui), self-hosted at 400 to 700, chosen for Devanagari-friendly Hinglish client text.
**Label/Mono Font:** ui-monospace / Cascadia Code / Consolas, on the Trust report only for code.

**Character:** A sturdy Indian-designed serif for the deck's voice, and a plain humanist sans that reads mixed English and Hinglish chat without fuss. Tabular figures are on everywhere.

### Hierarchy
- **Headline** (Martel 800, 1.6rem, 1.25): page h1; drops to 1.35rem under 520px.
- **Title** (Martel 700, 1.15rem, 1.25): panel and section headings (h2), the editable brief title; 1.2rem on the Trust report.
- **Title Small** (Martel 700, 1rem): h3 group and step headings.
- **Figure** (Martel 800, 1.9rem, 1.1): the comparison numbers on the Trust report.
- **Body** (Mukta 400, 16px, 1.55): all UI. Prose blocks cap at 70 to 72ch.
- **Document** (Mukta 400, 1.02rem, 1.95): the client's original text; the tall leading makes room for the underline marks.
- **Label** (Mukta 600, 0.78 to 0.85rem): tags, provenance badges, counts, item metadata. Never uppercase, never tracked out.

### Named Rules
**The Serif Speaks For Us Rule.** Martel is used for headings, the wordmark, the legend example and big figures. Client text, values and controls are always Mukta.

## Layout

A centred 1320px container with 24px padding (16px on phones), under a 56px navy top bar. The composer is a two-column grid (1.55fr / min 300px 1fr, 24px gap); the result view is two columns (1fr / 1.12fr, 20px gap) with the original-text panel sticky at 16px from the top. The Trust report is a single 920px reading column.

Spacing runs in small steps: 6, 8, 10, 12, 14, 18, 22, 24px, with 10 to 12px inside cards and 18 to 22px inside panels.

Breakpoints: at 899px both grids collapse to one column, the work panel moves first, and an "Original" tab appears in the tab strip to swap in the client's text; brief rows drop their key column onto its own line. At 720px the Trust report's comparison grid stacks. At 520px headings shrink, the how-it-works steps go to one column and panel padding tightens to 16px.

## Elevation & Depth

Flat, bordered paper. Depth comes from the 1px rule against the pale ground; the only shadow is a faint ambient one on top-level panels and the toast. Focus and selection are shown with a soft blue ring, not lift.

### Shadow Vocabulary
- **Panel ambient** (`box-shadow: 0 1px 2px rgba(31,42,68,.06), 0 6px 18px -10px rgba(31,42,68,.25)`): top-level panels and the toast only.
- **Focus glow** (`box-shadow: 0 0 0 3px rgba(43,76,126,.18)`): focused inputs; at .25 alpha for the item linked from the text.

### Named Rules
**The Rule-Not-Lift Rule.** Cards inside panels have borders, never shadows. Hover changes a border colour, never elevation.

## Shapes

Gently rounded: 10px for panels, 6px for buttons, inputs, cards and banners, 4px for provenance badges and quotes, full pills for tags, chips and value tokens. Borders are 1px solid everywhere except Missing (dashed red) and the one-reader mark (dashed purple underline). Segmented controls join square inner edges.

## Components

### Buttons
- **Shape:** gently rounded (6px), 40px tall, Mukta 600.
- **Default:** white with a Rule border and navy text; hover washes to #f6f9fd with a navy border; active goes Blue Wash.
- **Primary:** solid Deck Navy, white text; hover Pressed Navy. One per view (Analyze, or the main copy action).
- **Small** (32px, 0.9rem), **Ghost** (transparent), **Link** (borderless Link Blue, 28px, Blue Wash on hover), **Danger** (turns Missing red only on hover).
- **Pressed toggle:** aria-pressed buttons go Confirmed green on green wash.
- Colour transitions at .15s ease-out; focus is a 2px Link Blue outline at 2px offset.

### Chips
- **Style:** sample-request chips are Wash pills with a Rule border and navy text; hover Blue Wash with a navy border; selected is solid navy.
- **Value tokens:** confirmed values in the brief are green-wash pills with a green rule and an inline "show in text" link-button.

### Tags (state labels)
- **Style:** pill, 0.8rem Mukta 600, 15px drawn icon then the word, pastel background, coloured text and rule from the label's triplet. Missing uses a dashed border.
- **Provenance badges:** smaller 4px-radius outline badges (Client said, Checked, Edited, Added) in the matching text colour on white.

### Cards / Containers
- **Panel:** white, 1px Rule, 10px radius, ambient shadow, 18 to 22px padding.
- **Item card:** white, 1px Soft Rule, 6px radius, 10px 12px padding, no shadow; its border and a faint tint take the state colour (Unclear amber, Check purple, Missing dashed red, Confirmed green rule only). The item linked from the text gets the blue focus glow.
- **Quote box:** Wash, Soft Rule, 4px radius, the client's words in curly quotes with muted quote marks.
- **Rows table:** brief fields in a 6px bordered stack, 170px navy key column, Soft Rule dividers.

### Inputs / Fields
- **Style:** white, 1px Rule, 6px radius, 8px 10px padding; textareas grow with `field-sizing: content`.
- **Focus:** border goes Link Blue with the 3px blue focus glow; no outline.
- **Error:** Missing red text at 600; over-limit counts turn red.

### Navigation
- **Top bar:** 56px solid navy, Martel 800 wordmark (white "Brief", mint "Ready"), Mukta 500 links in #dfe6f2 with 6px-radius white-alpha hover and current states.
- **Tabs:** Wash strip, Mukta 600 muted labels, a 3px navy underline on the selected tab, count badges as small Soft Rule pills.
- **Mode switch:** a joined two-segment control; the checked segment is solid navy.

### Text Marks (signature)
The client's text is the canvas. Words both readers confirmed get a 1.5px green double underline that draws in left to right over .5s (cubic-bezier(.16,1,.3,1)) when motion is allowed. Words only one reader found get a 2px dashed purple underline. Vague words get an amber highlighter with a 3px radius. The bidder's own lines are muted and struck through. Marks are clickable and jump to their item.

## Do's and Don'ts

### Do:
- **Do** keep the client's original text visible next to every finding, and point each finding back into it.
- **Do** pair every state colour with its word and its drawn icon; give Missing a dashed border.
- **Do** use Martel only for headings, the wordmark and big figures; keep client text and controls in Mukta.
- **Do** draw new icons in the existing set's grammar: 24px grid, 1.75 stroke, round caps, inline SVG.
- **Do** keep cards flat with 1px rules; reserve the ambient shadow for top-level panels and the toast.
- **Do** respect reduced motion: the underline draw, shimmer and reader pulse all switch off.

### Don't:
- **Don't** use amber or purple for anything except their labels, red outside Missing and error text, or green outside labels and settled states.
- **Don't** show a state by colour alone.
- **Don't** add shadows or lift to cards inside panels; hover changes borders only.
- **Don't** set labels in uppercase or tracked-out small caps.
- **Don't** put the mint "Ready" colour on a light background.
