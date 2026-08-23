# WP-6.3 guided implementation tour

- Scope: `/tour` and the resumable dock mounted across the five real product
  routes in its itinerary.
- Mode: Learn without leaving the product. A reviewer opts into a five-minute
  route, follows one traceability chain and one blocker, pauses or skips freely,
  and retains normal navigation and focus throughout.
- Content proof: five one-minute steps move from project context to requirement
  lineage, migration reconciliation, Northstar's 81→59 cap, and the source
  activity record.
- Constraints: no data mutation, no spotlight overlay, no focus trap, no forced
  navigation; progress is versioned local browser state; malformed or stale
  progress fails closed; Alt+Arrow navigation and Escape pause are supported;
  reduced-motion preferences inherit the global no-motion contract.
- Direction: expose the whole numbered itinerary before opt-in, then reduce the
  experience to a compact dark evidence dock that explains the current product
  decision while the real page remains fully usable.
- Unresolved: narrated audio and analytics remain deliberately absent.
