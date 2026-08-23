import { describe, expect, it } from 'vitest';

import { ProcessFixedWindowRateLimiter } from '../../adapters/security/process-rate-limiter';
import { createSecurityHeaders } from '../../modules/security/headers';
import {
  isTrustedMutationRequest,
  sandboxCookieName,
} from '../../modules/security/request-guard';

describe('security and privacy hardening', () => {
  it('accepts same-origin mutations and rejects missing or cross-site origins', () => {
    const base = {
      method: 'POST',
      requestOrigin: 'https://launchpath.example',
      origin: 'https://launchpath.example',
      secFetchSite: 'same-origin',
    } as const;
    expect(isTrustedMutationRequest(base)).toBe(true);
    expect(isTrustedMutationRequest({ ...base, origin: null })).toBe(false);
    expect(
      isTrustedMutationRequest({
        ...base,
        origin: 'https://attacker.example',
        secFetchSite: 'cross-site',
      }),
    ).toBe(false);
    expect(isTrustedMutationRequest({ ...base, origin: 'not a URL' })).toBe(
      false,
    );
    expect(
      isTrustedMutationRequest({ ...base, method: 'GET', origin: null }),
    ).toBe(true);
  });

  it('uses a __Host cookie in production and a local-only name in development', () => {
    expect(sandboxCookieName(true)).toBe('__Host-launchpath_demo_session');
    expect(sandboxCookieName(false)).toBe('launchpath_demo_session');
  });

  it('sets restrictive browser headers and excludes unsafe-eval in production', () => {
    const production = new Map(
      createSecurityHeaders(false).map(({ key, value }) => [key, value]),
    );
    expect(production.get('Content-Security-Policy')).toContain(
      "frame-ancestors 'none'",
    );
    expect(production.get('Content-Security-Policy')).not.toContain(
      "'unsafe-eval'",
    );
    expect(production.get('X-Content-Type-Options')).toBe('nosniff');
    expect(production.get('Referrer-Policy')).toBe('no-referrer');
    expect(production.get('Strict-Transport-Security')).toContain(
      'max-age=63072000',
    );
    expect(production.get('Permissions-Policy')).toContain('camera=()');
    expect(createSecurityHeaders(true)[0]?.value).toContain("'unsafe-eval'");
  });

  it('enforces a fixed request window without incrementing rejected attempts', () => {
    const limiter = new ProcessFixedWindowRateLimiter();
    expect(
      limiter.consume({ key: 'a', now: 0, limit: 2, windowMilliseconds: 1000 }),
    ).toMatchObject({ allowed: true, remaining: 1 });
    expect(
      limiter.consume({ key: 'a', now: 1, limit: 2, windowMilliseconds: 1000 }),
    ).toMatchObject({ allowed: true, remaining: 0 });
    expect(
      limiter.consume({ key: 'a', now: 2, limit: 2, windowMilliseconds: 1000 }),
    ).toMatchObject({ allowed: false, remaining: 0 });
    expect(
      limiter.consume({
        key: 'a',
        now: 1000,
        limit: 2,
        windowMilliseconds: 1000,
      }),
    ).toMatchObject({ allowed: true, remaining: 1 });
  });
});
