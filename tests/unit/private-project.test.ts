import { describe, expect, it } from 'vitest';

import { evaluatePrivateProjectCreation } from '../../domain/private-project';

describe('private project creation policy', () => {
  it('requires both a fictional declaration and a published source version', () => {
    expect(
      evaluatePrivateProjectCreation({
        fictionalDeclaration: false,
        templateVersionPublished: true,
        targetGoLiveDate: '2026-12-01',
      }),
    ).toEqual({ allowed: false, reason: 'fictional-declaration-required' });
    expect(
      evaluatePrivateProjectCreation({
        fictionalDeclaration: true,
        templateVersionPublished: false,
        targetGoLiveDate: '2026-12-01',
      }),
    ).toEqual({ allowed: false, reason: 'published-template-required' });
  });

  it('never permits callers to choose canonical or non-fictional storage', () => {
    expect(
      evaluatePrivateProjectCreation({
        fictionalDeclaration: true,
        templateVersionPublished: true,
        targetGoLiveDate: null,
      }),
    ).toEqual({ allowed: true, canonical: false, fictional: true });
  });
});
