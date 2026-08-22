import { describe, expect, it } from 'vitest';

import { parseDatabaseUrl } from '../../db/client';

describe('database URL boundary', () => {
  it('accepts PostgreSQL URLs and rejects other protocols', () => {
    expect(
      parseDatabaseUrl(
        'postgresql://launchpath:synthetic@localhost:54329/launchpath',
      ),
    ).toContain('postgresql://');
    expect(() => parseDatabaseUrl('https://example.com/database')).toThrow();
    expect(() => parseDatabaseUrl(undefined)).toThrow();
  });
});
