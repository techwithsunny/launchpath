# Accessibility and performance gate

WP-7.2 turns the primary public journeys into a repeatable browser gate. Run it
with `pnpm browser:check`, or as part of `pnpm verify`.

## Automated coverage

- Axe scans the landing page, project index, Juniper overview, discovery,
  reconciliation, Northstar overview, Northstar activity, sandbox, tour, case
  study, and component room. Serious and critical violations fail the build.
- The private go-live rooms and workspace settings are scanned at 390 and 1280
  px with every form open, from saved fictional records. Any violation or
  sideways scroll fails the build.
- Keyboard tests cover tab selection, focus return after a modal dialog, error
  summary links, and guided-tour pause/resume behavior.
- Primary controls in the component room must have a 44 px minimum target.
- Representative pages must not overflow the viewport at 320, 390, or 640 px.
- Both seeded project overviews must stay below 1,200 DOM nodes, 80 resources, 4
  MB transferred, and a 5-second local navigation budget.

The limits are intentionally generous enough for a cold local development server
while still catching accidental dependency, image, DOM, or blocking-work growth.
They are guardrails, not production telemetry.

## Manual review record

The component room was reviewed at 1440×1000 and 390×844. The review confirmed
that the existing evidence hierarchy survives the stronger quiet-text contrast,
that status never depends on colour alone, and that the page has no horizontal
overflow. Error summaries expose a named alert and move focus to the associated
field; tabs, dialogs, drawers, and the tour remain keyboard operable.

Browser zoom, screen-reader reading order, forced-colour rendering, and reduced
motion should still be sampled on release candidates. Automated checks cannot
prove the usability of those experiences or replace assistive-technology review.

## CI operation

CI installs the pinned Chromium browser after package installation and runs the
browser gate after the deterministic unit and build checks. A failure retains a
Playwright trace and screenshot for diagnosis; generated artifacts remain
untracked.
