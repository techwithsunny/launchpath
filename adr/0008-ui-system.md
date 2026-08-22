# ADR 0008: UI system

- Status: Accepted
- Date: 2026-08-22
- Packet: WP-0.2

## Context

LaunchPath should feel like a calm implementation room, not a generic admin
template. Its status, evidence, data tables, forms, and overlays must remain
accessible at narrow widths, high zoom, and reduced motion.

## Decision

Build a small application-owned component system from semantic HTML, CSS custom
properties, and composable React primitives. Define typography, spacing, colour,
elevation, focus, status, and table tokens before feature styling. Status always
combines text or an icon with colour. Use Server Components by default.

Adopt focused headless primitives only when native HTML cannot provide the
required interaction robustly; Radix-style packages are candidates for dialogs
and complex overlays, not a blanket dependency. Use TanStack Table only for
grids that genuinely need its sorting or filtering model.

## Consequences

- Shared primitives remain visually specific to LaunchPath.
- Keyboard, focus, zoom, responsive layout, and reduced motion are component
  acceptance criteria.
- New UI dependencies need an explicit use case and exact pin.
- WP-1.1 will implement and browser-test the initial tokens and primitives.
