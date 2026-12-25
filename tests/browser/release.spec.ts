import { expect, test } from '@playwright/test';

test('release metadata and discovery endpoints agree', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'http://localhost:3000',
  );
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    'href',
    '/manifest.webmanifest',
  );
  const socialImage = page.locator('meta[property="og:image"]');
  await expect(socialImage).toHaveAttribute('content', /opengraph-image/);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
    'href',
    /icon\.svg/,
  );

  const robotsResponse = await request.get('/robots.txt');
  expect(robotsResponse.ok()).toBe(true);
  expect(await robotsResponse.text()).toContain('Disallow: /api/');

  const sitemapResponse = await request.get('/sitemap.xml');
  expect(sitemapResponse.ok()).toBe(true);
  const sitemapBody = await sitemapResponse.text();
  expect(sitemapBody).toContain('/projects/juniper-metrics');
  expect(sitemapBody).toContain('/projects/northstar-freight');

  const manifestResponse = await request.get('/manifest.webmanifest');
  expect(manifestResponse.ok()).toBe(true);
  expect(await manifestResponse.json()).toMatchObject({
    short_name: 'LaunchPath',
  });

  const socialImageUrl = await socialImage.getAttribute('content');
  expect(socialImageUrl).not.toBeNull();
  const parsedSocialImage = new URL(socialImageUrl ?? 'http://localhost/');
  const socialResponse = await request.get(
    `${parsedSocialImage.pathname}${parsedSocialImage.search}`,
  );
  expect(socialResponse.ok()).toBe(true);
  expect(socialResponse.headers()['content-type']).toContain('image/png');
  expect((await socialResponse.body()).byteLength).toBeGreaterThan(10_000);
});

test('project pages link only to pages that exist', async ({ page }) => {
  test.slow();
  const links = new Set<string>();
  for (const slug of ['juniper-metrics', 'northstar-freight']) {
    await page.goto(`/projects/${slug}`);
    const paths = await page
      .locator('main a[href^="/projects/"]')
      .evaluateAll((anchors) =>
        anchors.map((anchor) => (anchor as HTMLAnchorElement).pathname),
      );
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) links.add(path);
  }
  const missing: string[] = [];
  for (const link of links) {
    // The page may start streaming before it finds nothing, so a 200 is not enough.
    const response = await page.goto(link);
    await page.waitForLoadState('networkidle');
    const notFound = page.getByRole('heading', { name: /not found/i });
    if (!response?.ok() || (await notFound.count()) > 0) missing.push(link);
  }
  expect(missing).toEqual([]);
});
