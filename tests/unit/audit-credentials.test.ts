import { describe, expect, it } from 'vitest';

import { containsCredential } from '../../domain/audit-redaction';

describe('credential check', () => {
  it.each([
    'password: fictional',
    '{"password":"fictional"}',
    'API key: fictional-example',
    'access_key = fictional',
    'Authorization: Bearer fictional.token.value',
    // Joined here so secret scanners do not flag this file.
    ['sk', 'fictional_example'].join('-'),
    ['ghp', 'fictionalexample'].join('_'),
  ])('stops %s', (text) => {
    expect(containsCredential({ steps: ['Open it', text] })).toBe(true);
  });

  it.each([
    'Reset the password and check the email arrives.',
    'The token expires after an hour.',
    'The bearer of bad news is the risk owner.',
    'Every task-list is finished.',
  ])('allows %s', (text) => {
    expect(containsCredential({ steps: [text] })).toBe(false);
  });
});
