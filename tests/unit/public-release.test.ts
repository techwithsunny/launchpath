import { describe, expect, it } from 'vitest';

import manifest from '../../app/manifest';
import robots from '../../app/robots';
import sitemap from '../../app/sitemap';
import { resolveSiteUrl } from '../../modules/release/site-url';
import { isAuthorizedCron } from '../../modules/security/cron-authorization';

describe('public release contracts', () => {
  it('requires a clean HTTPS production origin', () => {
    expect(
      resolveSiteUrl({
        NODE_ENV: 'production',
        NEXT_PUBLIC_SITE_URL: 'https://launchpath.example',
        VERCEL_ENV: 'production',
      } satisfies NodeJS.ProcessEnv).origin,
    ).toBe('https://launchpath.example');
    expect(() =>
      resolveSiteUrl({
        NODE_ENV: 'production',
        NEXT_PUBLIC_SITE_URL: 'http://launchpath.example',
        VERCEL_ENV: 'production',
      } satisfies NodeJS.ProcessEnv),
    ).toThrow();
    expect(() =>
      resolveSiteUrl({
        NODE_ENV: 'test',
        NEXT_PUBLIC_SITE_URL: 'https://user:secret@launchpath.example/private',
      } satisfies NodeJS.ProcessEnv),
    ).toThrow();
  });

  it('publishes canonical public routes while excluding API routes from crawlers', () => {
    const previous = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = 'https://launchpath.example';
    try {
      expect(robots()).toMatchObject({
        rules: { allow: '/', disallow: ['/api/'] },
        sitemap: 'https://launchpath.example/sitemap.xml',
      });
      const entries = sitemap();
      expect(entries).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            url: 'https://launchpath.example/projects/juniper-metrics',
          }),
          expect.objectContaining({
            url: 'https://launchpath.example/projects/northstar-freight',
          }),
        ]),
      );
      expect(entries.every(({ url }) => !url.includes('/api/'))).toBe(true);
    } finally {
      if (previous === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = previous;
    }
  });

  it('publishes an installable manifest and fails cron authorization closed', () => {
    expect(manifest()).toMatchObject({
      short_name: 'LaunchPath',
      start_url: '/',
      theme_color: '#0d654f',
    });
    expect(
      isAuthorizedCron(
        'Bearer fictional-cron-secret-123',
        'fictional-cron-secret-123',
      ),
    ).toBe(true);
    expect(
      isAuthorizedCron(
        'Bearer wrong-secret-value',
        'fictional-cron-secret-123',
      ),
    ).toBe(false);
    expect(isAuthorizedCron(null, undefined)).toBe(false);
  });
});
