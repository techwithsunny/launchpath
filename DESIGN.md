---
name: LaunchPath
description:
  An inspectable go-live prompt book where every claim waits for proof.
colors:
  backstage-midnight: '#151c3a'
  backstage-deep: '#0c1023'
  cool-canvas: '#e9edf5'
  cool-canvas-deep: '#dbe2ef'
  working-paper: '#f8f7f2'
  record-white: '#ffffff'
  muted-copy: '#536072'
  quiet-copy: '#3f4b61'
  rule: '#b6bfd0'
  strong-rule: '#77849b'
  action-coral: '#b92530'
  action-coral-hover: '#a9202a'
  action-coral-soft: '#ffe3dc'
  cue-yellow: '#f6d84a'
  decision-cobalt: '#2444c7'
  focus-blue: '#1e62ff'
  ready: '#08775a'
  ready-soft: '#dff3eb'
  risk: '#805600'
  risk-soft: '#fff0bd'
  blocked: '#b4232f'
  blocked-soft: '#ffe0e2'
  decision: '#284bd7'
  decision-soft: '#e4e9ff'
typography:
  display:
    fontFamily: 'Red Hat Display Variable, Arial Narrow, sans-serif'
    fontSize: 'clamp(3.4rem, 8.5vw, 6rem)'
    fontWeight: 780
    lineHeight: 0.9
    letterSpacing: '-0.04em'
  headline:
    fontFamily: 'Red Hat Display Variable, Arial Narrow, sans-serif'
    fontSize: 'clamp(2.4rem, 5vw, 4.5rem)'
    fontWeight: 760
    lineHeight: 0.96
    letterSpacing: '-0.038em'
  title:
    fontFamily: 'Red Hat Display Variable, Arial Narrow, sans-serif'
    fontSize: 'clamp(2.1rem, 4.2vw, 3.4rem)'
    fontWeight: 780
    lineHeight: 0.95
    letterSpacing: '-0.035em'
  body:
    fontFamily: 'Red Hat Display Variable, Arial Narrow, sans-serif'
    fontSize: '1rem'
    fontWeight: 400
    lineHeight: 1.55
  button:
    fontFamily: 'Red Hat Display Variable, Arial Narrow, sans-serif'
    fontSize: '1rem'
    fontWeight: 740
    lineHeight: 1.2
    letterSpacing: '-0.01em'
  navigation:
    fontFamily: 'Red Hat Display Variable, Arial Narrow, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 600
  label:
    fontFamily: 'Red Hat Display Variable, Arial Narrow, sans-serif'
    fontSize: '0.68rem'
    fontWeight: 760
    lineHeight: 1.2
    letterSpacing: '0.025em'
  cue:
    fontFamily: 'ui-monospace, SFMono-Regular, Consolas, monospace'
    fontSize: '0.66rem'
    fontWeight: 720
    letterSpacing: '0.04em'
rounded:
  square: '0'
  status: '0.2rem'
  small: '0.375rem'
  medium: '0.75rem'
spacing:
  space-1: '0.25rem'
  space-2: '0.5rem'
  space-3: '0.75rem'
  space-4: '1rem'
  space-5: '1.5rem'
  space-6: '2rem'
  space-7: '3rem'
  space-8: '4rem'
  space-9: '6rem'
components:
  button-primary:
    backgroundColor: '{colors.action-coral}'
    textColor: '{colors.record-white}'
    typography: '{typography.button}'
    rounded: '{rounded.small}'
    padding: '0.7rem 1rem'
    height: '3rem'
  button-secondary:
    backgroundColor: '{colors.working-paper}'
    textColor: '{colors.backstage-midnight}'
    typography: '{typography.button}'
    rounded: '{rounded.small}'
    padding: '0.7rem 1rem'
    height: '3rem'
  navigation-current:
    backgroundColor: '{colors.cue-yellow}'
    textColor: '{colors.backstage-deep}'
    typography: '{typography.navigation}'
    rounded: '{rounded.small}'
    padding: '0.55rem 0.75rem'
    height: '2.4rem'
  status-badge-ready:
    backgroundColor: '{colors.ready-soft}'
    textColor: '{colors.ready}'
    typography: '{typography.label}'
    rounded: '{rounded.status}'
    padding: '0.28rem 0.55rem'
    height: '1.7rem'
  field:
    backgroundColor: '{colors.record-white}'
    textColor: '{colors.backstage-midnight}'
    typography: '{typography.body}'
    rounded: '{rounded.small}'
    padding: '0.7rem 0.8rem'
    height: '2.85rem'
  working-record:
    backgroundColor: '{colors.record-white}'
    textColor: '{colors.backstage-midnight}'
    typography: '{typography.body}'
    rounded: '{rounded.square}'
    padding: '1.5rem'
  cue-index-active:
    backgroundColor: '{colors.backstage-midnight}'
    textColor: '{colors.record-white}'
    typography: '{typography.cue}'
    rounded: '{rounded.square}'
    padding: '0.55rem 0.75rem'
    height: '3.25rem'
  cue-action:
    backgroundColor: '{colors.decision-cobalt}'
    textColor: '{colors.record-white}'
    typography: '{typography.button}'
    rounded: '{rounded.square}'
    padding: '0.75rem 0.9rem'
    height: '3rem'
---

# Design System: LaunchPath

## Overview

**Creative North Star: “The Go-Live Prompt Book”**

LaunchPath is a stage manager’s working prompt book for implementation delivery:
direct, inspectable, code-led, and operational. Midnight backstage chrome frames
cool working paper; coral calls the next action, yellow locates the cue, and
cobalt opens the evidence or decision attached to it. The interface makes
sequence and proof visible without adopting the familiar SaaS hero and card
parade.

The system is theatrical only in structure. Direct numbering, ruled spreads,
square records, and carbon-copy state fields help a reviewer follow discovery
through approval. Ordinary project work remains dense and still; the signature
prompt-book spread earns the expressive first viewport because it binds a claim,
evidence, state, and exact route in one interaction.

**Key Characteristics:**

- Midnight chrome around white and cool-paper working surfaces.
- Coral actions, yellow cue tabs, cobalt evidence and decision routes.
- Heavy condensed-feeling display type with literal monospace cue numbering.
- Square, tactile records whose rules and labels carry hierarchy.
- Status communicated through text, an authored mark, and colour.
- Structural lift for bounded working spreads; durable records remain flat.

## Colors

The palette behaves like backstage equipment around a marked-up working script:
dark framing, cool paper, fluorescent cue yellow, coral action, and cobalt
decision ink.

### Primary

- **Action Coral:** the strongest review action, progress state, wordmark block,
  selection, and input caret. Its deeper companion is the hover state; its soft
  carbon field supports related semantic state.

### Secondary

- **Cue Yellow:** current navigation, numbered cue tabs, book edges, build-call
  fields, and short operational callouts. It locates the reviewer rather than
  signaling status.

### Tertiary

- **Decision Cobalt:** evidence links and the action attached to the active cue.
  The separate semantic decision pair is reserved for “needs decision” status.

### Neutral

- **Backstage Midnight / Backstage Deep:** sticky chrome, project rails,
  technical headers, footers, and primary working ink.
- **Cool Canvas / Deep Cool Canvas:** the outer desk and quiet supporting
  regions.
- **Working Paper / Record White:** authored pages, records, fields, tables, and
  lifted working spreads.
- **Muted Copy / Quiet Copy:** secondary explanations and low-emphasis metadata.
- **Rule / Strong Rule:** one-pixel grouping, register lines, and hard
  boundaries.

### Semantic

- **Ready:** passing, complete, and currently cleared evidence.
- **Risk:** unresolved non-critical risk.
- **Blocked:** failed, unavailable, or required work that prevents progress.
- **Decision:** an explicit human choice is required.
- **Focus Blue:** keyboard focus only, kept distinct from product state.

**The Three-Highlighter Rule.** Coral means act, yellow means locate, and cobalt
means inspect or decide; do not exchange their jobs.

**The Status Is Not Scenery Rule.** Semantic colours appear only with a visible
mark and text label.

## Typography

**Display Font:** Red Hat Display Variable (with Arial Narrow and sans-serif
fallbacks)

**Body Font:** Red Hat Display Variable (with Arial Narrow and sans-serif
fallbacks)

**Label/Mono Font:** System monospace for cue numbers and literal identifiers
only

**Character:** One variable grotesk carries the interface from forceful display
promises to compact working copy. Tight tracking and heavy weights give headings
stage-direction authority; tabular monospace makes cue numbers feel literal
rather than decorative.

### Hierarchy

- **Display** (780, `clamp(3.4rem, 8.5vw, 6rem)`, 0.9): one plainspoken
  first-viewport promise, balanced to roughly ten characters per line.
- **Headline** (760, `clamp(2.4rem, 5vw, 4.5rem)`, 0.96): major scene changes
  and evidence sections.
- **Title** (780, `clamp(2.1rem, 4.2vw, 3.4rem)`, 0.95): the current cue or
  working-record title.
- **Body** (regular, `1rem`, 1.55): explanations and record prose, usually
  constrained to 42–70 characters.
- **Button / Navigation** (600–740, `0.875rem–1rem`): direct actions and route
  labels.
- **Label** (760, `0.68rem`, 0.025em): uppercase status and short structural
  metadata.
- **Cue** (720, `0.66rem`, 0.04em): numbered cues, public-copy labels, and
  record coordinates.

**The Cue Is Literal Rule.** Monospace is reserved for sequence numbers, dates,
field names, checksums, and IDs; narrative and actions stay in Red Hat Display.

**The Plainspoken Scale Rule.** Large type makes one factual promise at a time
and never carries unsupported marketing language.

## Layout

The global header spans the viewport while its contents align to an 80rem frame.
Public prompt-book sections use an 88rem maximum width; complete project and
case-study working sheets use a 92rem maximum. The base spacing rhythm is
0.25/0.5/0.75/1/1.5/2/3/4/6rem, with generous gaps separating scenes and fine
rules organizing records inside them.

At 64rem, the first viewport becomes a split composition with a narrower promise
and a larger proof spread; project pages gain a 15.5rem midnight cue rail. Below
64rem the project rail becomes a modal drawer. At 48rem, reviewer routes and
safety/build bands can form two columns; below 48rem the prompt index becomes a
horizontal strip above the active sheet, route records become linear, and side
gutters tighten to 0.75rem.

The prompt-book interaction preserves the whole five-cue sequence while updating
the active claim, evidence, state, and exact route. Tables remain in labelled,
focusable horizontal-scroll regions rather than widening the page.

**The Sequence Stays Visible Rule.** Responsive layouts may restack the cue
book, but they never hide the index or separate the current proof from its
action.

## Elevation & Depth

Depth is structural and restrained. The active prompt-book spread and complete
project/case-study sheets may lift above the cool canvas with a bounded two-part
shadow; sticky chrome, menus, drawers, and the guided-review dock use the shared
raised shadow. Ordinary evidence records, status fields, tables, and list rows
remain flat, relying on paper tone, midnight headers, and one-pixel rules.

### Shadow Vocabulary

- **Raised chrome**
  (`0 2px 3px rgb(12 16 35 / 10%), 0 20px 48px rgb(12 16 35 / 14%)`): temporary
  menus, drawers, docks, and bounded overlays.
- **Prompt-book spread**
  (`0 3px 5px rgb(12 16 35 / 12%), 0 28px 72px rgb(12 16 35 / 18%)`): the
  signature active-proof object only.
- **Working sheet**
  (`0 3px 5px rgb(12 16 35 / 10%), 0 24px 60px rgb(12 16 35 / 12%)`): complete
  project and case-study sheets against the outer canvas.

**The Evidence Sits Still Rule.** Elevation identifies a bounded working object
or temporary context, never the importance of an ordinary record.

## Shapes

The form language is square, clipped, and tactile. Most records and navigation
rows have square corners; controls use a small 0.375rem radius, medium utility
surfaces may use 0.75rem, and rectangular status badges use a tighter 0.2rem
corner. Borders are one pixel and gain authority through darker colour, not
greater thickness. The prompt book adds a narrow black binding, round punched
holes, ruled paper, and hard rectangular cue tabs; these literal construction
details are the signature silhouette.

**The Working Edge Rule.** Rounded containers and pill badges soften the
prompt-book world; keep durable records square and reserve small radii for touch
controls.

## Components

### Buttons

- **Shape:** tactile rectangles with small corners (0.375rem), a 3rem minimum
  height, and 0.7rem × 1rem padding.
- **Primary:** coral with white type; a dark-midnight primary is allowed only
  when coral would sit on cue yellow.
- **Secondary:** transparent working paper with a midnight border and ink.
- **Hover / focus / active:** lift by one pixel only on hover-capable pointers,
  use a 3px focus-blue outline with 3px offset, and compress to 0.975 scale
  while pressed.

### Navigation

The global header is sticky midnight chrome. Links are quiet blue-grey at rest,
white on hover, and cue yellow with deep-midnight text when current. The project
navigation uses numbered cue labels in a fixed 15.5rem rail at wide widths and a
native modal drawer on narrow screens. Planned destinations remain labelled
text, never dead links.

### Status badges

Badges are compact rectangular records with uppercase text, tabular numbers, a
one-pixel current-colour border, a semantic soft field, and an authored SVG mark
inside a solid roundel. Every state remains redundant through mark, label, and
colour.

### Inputs / Fields

Fields use record white, a strong one-pixel rule, small corners (0.375rem),
0.7rem × 0.8rem padding, and a 2.85rem minimum height. The coral caret signals
editability. Invalid fields shift the rule to blocked red and pair it with a
visible text message connected through `aria-describedby`.

### Working Records / Containers

Durable records are flat white rectangles with strong rules and no radius or
shadow. A midnight header may invert the title and place secondary copy in a
cool blue-grey. Internal padding follows the 1.5rem step. Project covers and
case-study covers are white working sheets with an inset yellow top edge; ruled
backgrounds may expose blue carbon-copy lines where the paper metaphor clarifies
reading order.

### Prompt-Book Cue Spread

The signature component is a three-part spread: a narrow midnight binding, a
yellow cue index, and a ruled white active sheet. The selected tab reverses to
midnight; the sheet combines the cue number, semantic status, coral “stand by”
instruction, proof claim, evidence and rule registers, and a full-width cobalt
route action. Changing a tab updates all of those details together while the
complete sequence remains available. On narrow screens the index becomes a
horizontal strip above the sheet without changing the semantic order.

### Tables

Tables use record-white bodies, midnight header rows, strong ruled boundaries,
and tabular numerals. Keep row height at 3.25rem and preserve a labelled
horizontal-scroll container when comparison cannot fit.

## Do's and Don'ts

### Do:

- **Do** attach every implementation claim to its current evidence, state, and
  exact route.
- **Do** use direct cue numbers and ruled records to make sequence inspectable.
- **Do** reserve coral for action, yellow for location, and cobalt for evidence
  or decisions.
- **Do** keep canonical projects visibly fictional and read-only, and keep
  planned states visibly planned.
- **Do** preserve visible focus, reduced-motion behavior, narrow-screen reading
  order, and status redundancy.
- **Do** let bounded working spreads lift while ordinary evidence records stay
  flat.

### Don't:

- **Don't** fall back to a conventional SaaS hero followed by a parade of
  rounded cards.
- **Don't** use decorative gradients, glass effects, pill-shaped containers, or
  soft ambient decoration.
- **Don't** hide the full implementation sequence when a cue changes.
- **Don't** use semantic colour without a mark and label, or use status colours
  as decoration.
- **Don't** imply that narrative, AI, or an aggregate score can override
  deterministic readiness policy.
