---
name: LaunchPath
description: A calm implementation ledger for connected delivery evidence.
colors:
  evergreen: '#155e41'
  evergreen-deep: '#0d4c33'
  mineral-canvas: '#f3f1ea'
  mineral-canvas-deep: '#e9e6dc'
  paper-surface: '#fbfaf6'
  white-surface: '#ffffff'
  ledger-ink: '#19221e'
  muted-ink: '#58635d'
  quiet-ink: '#748078'
  muted-on-dark: '#aab5af'
  ledger-line: '#c7cdc7'
  strong-line: '#929d96'
  focus-blue: '#075fc7'
  ready: '#176343'
  ready-soft: '#e2eee7'
  at-risk: '#8b5c08'
  at-risk-soft: '#f5ead0'
  blocked: '#a1382e'
  blocked-soft: '#f6e2df'
  decision: '#6049a3'
  decision-soft: '#ece7f7'
typography:
  display:
    fontFamily: 'Red Hat Display Variable, Arial Narrow, sans-serif'
    fontSize: 'clamp(3rem, 8.2vw, 6rem)'
    fontWeight: 690
    lineHeight: 0.94
    letterSpacing: '-0.04em'
  headline:
    fontFamily: 'Red Hat Display Variable, Arial Narrow, sans-serif'
    fontSize: 'clamp(2rem, 4vw, 3.5rem)'
    fontWeight: 650
    lineHeight: 1.02
    letterSpacing: '-0.035em'
  body:
    fontFamily:
      'Avenir Next, Avenir, Helvetica Neue, Helvetica, Arial, sans-serif'
    fontSize: '1rem'
    lineHeight: 1.55
  label:
    fontFamily:
      'Avenir Next, Avenir, Helvetica Neue, Helvetica, Arial, sans-serif'
    fontSize: '0.75rem'
    fontWeight: 750
    letterSpacing: '0.04em'
  title:
    fontFamily: 'Red Hat Display Variable, Arial Narrow, sans-serif'
    fontSize: 'clamp(1.5rem, 3vw, 2.4rem)'
    fontWeight: 680
    lineHeight: 1.05
  compact:
    fontFamily:
      'Avenir Next, Avenir, Helvetica Neue, Helvetica, Arial, sans-serif'
    fontSize: '0.875rem'
    lineHeight: 1.45
  small:
    fontFamily:
      'Avenir Next, Avenir, Helvetica Neue, Helvetica, Arial, sans-serif'
    fontSize: '0.75rem'
    lineHeight: 1.4
  micro:
    fontFamily:
      'Avenir Next, Avenir, Helvetica Neue, Helvetica, Arial, sans-serif'
    fontSize: '0.68rem'
    fontWeight: 750
    lineHeight: 1.3
rounded:
  small: '0.25rem'
  medium: '0.625rem'
  pill: '99rem'
spacing:
  xs: '0.25rem'
  sm: '0.5rem'
  md: '1rem'
  lg: '1.5rem'
  xl: '2rem'
  section: '3rem'
components:
  button-primary:
    backgroundColor: '{colors.evergreen}'
    textColor: '{colors.white-surface}'
    typography: '{typography.label}'
    rounded: '{rounded.small}'
    padding: '0.7rem 1rem'
    height: '2.85rem'
  button-secondary:
    backgroundColor: '{colors.paper-surface}'
    textColor: '{colors.ledger-ink}'
    typography: '{typography.label}'
    rounded: '{rounded.small}'
    padding: '0.7rem 1rem'
    height: '2.85rem'
  status-badge:
    backgroundColor: '{colors.paper-surface}'
    textColor: '{colors.muted-ink}'
    rounded: '{rounded.pill}'
    padding: '0.2rem 0.55rem'
    height: '1.65rem'
---

# Design System: LaunchPath

## Overview

**Creative North Star: “The Implementation Ledger”**

LaunchPath feels like a calm implementation room: organised enough for a project
lead to operate, plainspoken enough for a first-time reviewer to understand, and
disciplined enough that evidence outranks decoration. Warm mineral fields and
paper surfaces keep long working sessions quiet. Evergreen identifies meaningful
actions and traceability without turning every region into a branded panel.

The system shifts density by job. Public entry pages use decisive display scale
and one concrete product mechanism. Project pages use compact labels, ruled
records, detail panels, and tables only where comparison matters.

**Key characteristics:**

- Warm mineral canvas, dark ledger ink, one evergreen action colour.
- Fine rules and tonal fields before shadows.
- Large, compressed display copy paired with workhorse body text.
- Status always expressed through text, a mark, and colour.
- Planned states remain visibly planned; no placeholder metrics.

## Colors

The palette is restrained: neutral mineral and paper fields carry most of the
interface, with evergreen reserved for action and traceability.

### Primary

- **Evergreen** (`#155e41`): primary actions, active evidence marks, and
  important links.
- **Deep Evergreen** (`#0d4c33`): primary-action hover state.

### Neutral

- **Mineral Canvas** (`#f3f1ea`): page background.
- **Deep Mineral** (`#e9e6dc`): quiet sections, planned states, and table
  headers.
- **Paper Surface** (`#fbfaf6`): panels, menus, and records.
- **Ledger Ink** (`#19221e`): primary text and dark safety fields.
- **Muted Ink** (`#58635d`): explanations and secondary navigation.
- **Muted on Dark** (`#aab5af`): secondary copy on the dark ledger field.
- **Ledger Rule** (`#c7cdc7`) and **Strong Rule** (`#929d96`): grouping and
  structural boundaries.

### Semantic

- **Ready** (`#176343` / `#e2eee7`): completed controls with passing evidence.
- **At Risk** (`#8b5c08` / `#f5ead0`): unresolved non-critical risk.
- **Blocked** (`#a1382e` / `#f6e2df`): failed or unavailable required work.
- **Needs Decision** (`#6049a3` / `#ece7f7`): explicit human decision required.
- **Focus Blue** (`#075fc7`): keyboard focus only; it stays visually distinct
  from product state.

**The One Accent Rule.** Evergreen is the single product accent. Semantic
colours communicate state, never decoration.

## Typography

**Display Font:** Red Hat Display Variable (with Arial Narrow fallback)  
**Body Font:** Avenir Next (with Helvetica/Arial fallback)

**Character:** Red Hat Display gives public promises and section headings a
compact operational authority. The body stack stays quiet and familiar for
project work, tables, and long explanations.

### Hierarchy

- **Display** (690, `clamp(3rem, 8.2vw, 6rem)`, 0.94): one plainspoken
  first-viewport promise.
- **Headline** (650, `clamp(2rem, 4vw, 3.5rem)`, 1.02): major section
  transitions.
- **Page title** (680, `clamp(2.15rem, 4.6vw, 4rem)`, 1): application page
  identity.
- **Body** (regular, `1rem`, 1.55): explanations limited to roughly 70
  characters per line.
- **Label** (700–750, `0.68rem–0.8125rem`): compact metadata, status, and table
  headings; uppercase only for short structural labels.
- **Title** (680, `clamp(1.5rem, 3vw, 2.4rem)`, 1.05): project record sections.
- **Compact / Small / Micro** (`0.875rem` / `0.75rem` / `0.68rem`): dense
  records, dates, status, and structural metadata.

**The Plainspoken Scale Rule.** Large type makes one factual promise at a time.
It does not carry unsupported claims or decorative slogans.

## Layout

The shared container is at most 80rem and keeps 1rem side gutters on narrow
screens, increasing to 2rem from 42rem upward. Public sections use generous
vertical rhythm and vary between narrative rows, dark safety fields, and compact
build records. Operative pages pair a 13.5rem project rail with a flexible
content column from 58rem upward; below that breakpoint the rail becomes a modal
drawer.

Use the 0.25/0.5/0.75/1/1.5/2/3/4/6rem spacing rhythm. Text measures stay at
60–70ch. Tables scroll within a clearly labelled focusable region rather than
widening the document.

## Elevation & Depth

LaunchPath is flat by default. Rules and tonal layers express hierarchy. One low
ambient shadow (`0 1px 2px rgb(25 34 30 / 8%), 0 10px 32px rgb(25 34 30 / 7%)`)
is reserved for temporary menus, modal surfaces, and the landing page’s evidence
spine.

**The Evidence Sits Still Rule.** Durable project records remain flat. Elevation
belongs to temporary context or the single first-viewport demonstration.

## Shapes

Controls use small 0.25rem corners; panels use either square corners or a quiet
0.625rem radius where form controls need softness. Status badges are pills
because they are compact inline labels, not containers. Important authored
surfaces may clip one corner to recall a turned record page. Borders stay one
pixel; strong rules change colour, not thickness.

## Components

### Buttons

- **Shape:** compact rectangle with 0.25rem corners and a 2.85rem minimum
  height.
- **Primary:** evergreen field, white text, 0.7rem × 1rem padding.
- **Secondary:** paper field with a strong ledger border.
- **Hover / focus:** one-pixel upward orientation cue on hover; a 3px blue
  outline with 3px offset for keyboard focus.

### Status badges

Every badge combines a short label, semantic foreground/background pair, and an
authored SVG mark. Never remove the label or expose status through colour alone.

### Project covers and milestone lines

Project covers pair one identity and objective with a ruled facts register. The
active blocker follows immediately so risk is never hidden below summary
metrics. Milestones form a horizontal ledger from 68rem upward and a linear
record below it; state remains redundant through label, mark, and colour.

### Audit ledgers

Audit history uses one chronological spine with numbered positions because the
sequence itself is evidence. Each event places accountable context beside a
white before/after register at wide widths and folds into the same semantic
reading order on narrow screens. Correlation IDs may use monospace because they
are literal identifiers; action labels and narrative remain in the primary type
system.

### Evidence dossiers

Discovery and other source-led records use a cover facts register followed by
ruled histories and linked outcome ledgers. Historical and clarification states
remain in the same logical order as current evidence. Outcome records place the
statement and acceptance evidence first, then use explicit backlinks to the
exact source record; coverage gaps use a marked semantic status rather than a
chart.

### Process folios

Current- and future-state processes use ordered lists with visible sequence
markers and the same ruled stage grammar. At wide widths the complete lanes sit
side by side; narrow layouts preserve current-before-future DOM order. Actor,
input, output, systems, pain, future note, and requirement links remain readable
without drag-and-drop, while removed stages move to an explicit revision record.

### Scope baseline books

Published scope uses a ruled cover register followed by an item ledger. Every
in-scope record exposes either an accountable owner or a visible exception and
links directly to its confirmed requirement. Approved changes use a compact
version bridge (source → resulting baseline) beside schedule, effort, risk,
owner, and signed approval evidence. Previous versions remain visible history;
published records never adopt editable or elevated treatment.

### Configuration decision registers

Decision records keep all options beside the selected path, rationale, owner,
due date, and current state. A ruled trace row connects requirements to scope to
the decision, with each source available as an exact link. Approved records end
with the append-only approval statement and actor; open records explicitly say
that approval history has not begun. Selected options may use the ready tonal
field, but the full record remains flat.

### Migration specification catalogues

Data migration begins with a cover register and one dark technical boundary band
for upload constraints. Published target objects use flat schema tables in
labelled, focusable horizontal-scroll regions; files use metadata ledgers for
shape, size, checksum, expiry, and deliberate edge cases. Monospace is reserved
for field names and checksum fragments. Raw contents and storage keys never
appear in the public catalogue.

### Panels and tables

Panels are paper surfaces with one-pixel ledger borders and 1.5rem internal
padding. Tables use tabular numerals, 3.25rem rows, quiet uppercase column
labels, and horizontal scrolling inside a labelled region.

### Inputs

Inputs use a white surface, strong one-pixel border, 0.25rem corner, and 2.85rem
minimum height. Errors change the border and show a text message with a visible
mark. Instructions and errors attach through `aria-describedby`.

### Navigation

Global navigation stays quiet until hover or the current-page state adds a paper
field. Project navigation is a fixed rail at larger widths and a native modal
drawer on narrow screens. Planned destinations are text, not dead links.

## Do's and Don'ts

### Do:

- **Do** lead project pages with phase, next decision, evidence, and blockers.
- **Do** use rules and spacing to establish hierarchy before adding a container.
- **Do** label every fictional, read-only, unavailable, and planned state
  honestly.
- **Do** preserve visible focus, reduced-motion behaviour, and status
  redundancy.
- **Do** make traceability links land on the exact source record in the same
  reading flow.

### Don't:

- **Don't** turn the shell into a generic card grid or analytics dashboard.
- **Don't** add vanity charts, fake live activity, decorative gradients, or
  glass surfaces.
- **Don't** use dense tables when a readable detail panel communicates the
  record better.
- **Don't** use semantic colours as decorative accents or hide gates behind a
  score.
