import { describe, expect, it } from 'vitest';

import { isoTimestamp } from '../../domain/contracts';
import { deterministicId, FixedClock } from '../../domain/determinism';

describe('deterministic seed utilities', () => {
  it('creates a stable namespaced ID from a natural key', () => {
    expect(deterministicId<'customer'>('customer', 'Juniper Metrics')).toBe(
      'customer_ac6cf0ac23c47205',
    );
    expect(deterministicId<'customer'>('customer', ' JUNIPER METRICS ')).toBe(
      'customer_ac6cf0ac23c47205',
    );
  });

  it('uses an injected fixed clock instead of wall-clock time', () => {
    const timestamp = isoTimestamp('2026-08-22T12:00:00.000Z');
    const clock = new FixedClock(timestamp);

    expect(clock.now()).toBe(timestamp);
    expect(clock.now()).toBe(timestamp);
  });
});
