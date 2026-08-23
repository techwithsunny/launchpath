import { expect, test } from '@playwright/test';

const seededRoutes = [
  '/projects/juniper-metrics',
  '/projects/northstar-freight',
] as const;

for (const route of seededRoutes) {
  test(`${route} stays within the seeded-project browser budget`, async ({
    page,
  }) => {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
    const profile = await page.evaluate(() => {
      const resources = performance.getEntriesByType(
        'resource',
      ) as PerformanceResourceTiming[];
      const navigation = performance.getEntriesByType('navigation')[0] as
        PerformanceNavigationTiming | undefined;
      return {
        domNodes: document.querySelectorAll('*').length,
        resourceCount: resources.length,
        transferBytes: resources.reduce(
          (total, resource) => total + resource.transferSize,
          0,
        ),
        durationMilliseconds: navigation?.duration ?? 0,
      };
    });
    expect(profile.domNodes).toBeLessThanOrEqual(1_200);
    expect(profile.resourceCount).toBeLessThanOrEqual(80);
    expect(profile.transferBytes).toBeLessThanOrEqual(4 * 1024 * 1024);
    expect(profile.durationMilliseconds).toBeLessThanOrEqual(5_000);
  });
}

test('synthetic uptime journey reaches deterministic readiness', async ({
  page,
}) => {
  await page.goto('/');
  await page.locator('a[href="/projects/juniper-metrics"]').first().click();
  await expect(page).toHaveURL(/\/projects\/juniper-metrics$/);
  await page
    .locator('a[href="/projects/juniper-metrics/go-live"]')
    .first()
    .click();
  await expect(page).toHaveURL(/\/projects\/juniper-metrics\/go-live$/);
  await expect(
    page.getByRole('heading', { level: 1, name: '91' }),
  ).toBeVisible();
  await expect(page.getByText('Final readiness score')).toBeVisible();
});
