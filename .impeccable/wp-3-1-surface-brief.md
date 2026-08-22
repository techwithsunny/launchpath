# WP-3.1 surface brief

## User and task

An implementation lead or technical reviewer needs to understand the exact
versioned migration targets, inspect safe synthetic inputs and their deliberate
edge cases, and trust that uploads are bounded, checksummed, expiring, and
filename-safe before mapping work begins.

## World and tone

Extend the Implementation Ledger as a migration specification room. It should
feel technical and calm: schema tables, upload limits, checksum evidence, and
plain safety language. Avoid a generic file manager, dropzone theatre, or fake
processing state in this read-only public build.

## Hierarchy

1. Data laboratory cover and synthetic-only state.
2. Configured upload boundary and limits.
3. Five published v1 target schema ledgers.
4. Five fixture-file metadata records with edge cases, checksums, and expiry.

## Responsive/accessibility contract

Tables live in labelled focusable scroll regions. Status uses text and marks.
Narrow layouts retain one reading order with no document overflow at 390px.
