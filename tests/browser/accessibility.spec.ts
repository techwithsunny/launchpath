import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const primaryRoutes = [
  '/',
  '/projects',
  '/projects/juniper-metrics',
  '/projects/juniper-metrics/discovery',
  '/projects/juniper-metrics/data-migration/reconciliation',
  '/projects/northstar-freight',
  '/projects/northstar-freight/activity',
  '/sandbox',
  '/tour',
  '/about',
  '/about/interface',
  '/auth/sign-in',
  '/workspaces',
] as const;

for (const route of primaryRoutes) {
  test(`${route} has no serious automated accessibility violation`, async ({
    page,
  }) => {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    const serious = results.violations.filter(({ impact }) =>
      ['serious', 'critical'].includes(impact ?? ''),
    );
    expect(
      serious.map(({ id, impact, nodes }) => ({
        id,
        impact,
        targets: nodes.map(({ target }) => target),
      })),
    ).toEqual([]);
  });
}

test('component interactions preserve keyboard focus and announce errors', async ({
  page,
}) => {
  await page.goto('/about/interface');
  const firstTab = page.getByRole('tab', { name: 'Summary' });
  await firstTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Evidence' })).toBeFocused();
  await expect(page.getByRole('tabpanel', { name: 'Evidence' })).toBeVisible();

  const dialogTrigger = page.getByRole('button', {
    name: 'Open confirmation dialog',
  });
  await dialogTrigger.focus();
  await dialogTrigger.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialogTrigger).toBeFocused();

  const summary = page.getByRole('alert', { name: '1 issue needs attention' });
  await expect(summary).toContainText('Reason');
});

test('guided route remains keyboard operable without trapping focus', async ({
  page,
}) => {
  await page.goto('/tour');
  await page
    .getByRole('button', { name: 'Start the five-minute route' })
    .click();
  await expect(page).toHaveURL(/\/projects\/juniper-metrics$/);
  await page.keyboard.press('Alt+ArrowRight');
  await expect(page).toHaveURL(/\/projects\/juniper-metrics\/discovery$/);
  await page.keyboard.press('Escape');
  await expect(
    page.getByRole('button', { name: 'Resume guided tour' }),
  ).toBeVisible();
});

test('primary controls meet a 44px touch-target floor', async ({ page }) => {
  await page.goto('/about/interface');
  const controls = page.locator(
    '#main-content button, #main-content input, #main-content textarea, #main-content select, #main-content a.button, .global-header summary',
  );
  for (const control of await controls.all()) {
    if (!(await control.isVisible())) continue;
    const box = await control.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});

for (const width of [320, 390, 640]) {
  test(`primary pages do not overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const route of [
      '/projects/northstar-freight',
      '/sandbox',
      '/about',
      '/auth/sign-in',
      '/workspaces',
    ]) {
      await page.goto(route);
      const dimensions = await page.evaluate(() => ({
        clientWidth: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(dimensions.scrollWidth).toBeLessThanOrEqual(
        dimensions.clientWidth,
      );
    }
  });
}
