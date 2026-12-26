import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('workspace settings are usable on a phone and a laptop', async ({
  page,
}) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/e2e-support/workspace-settings');
    await expect(
      page.getByRole('heading', { name: 'Close this workspace' }),
    ).toBeVisible();
    // Open every form, so hidden fields are checked too.
    await page
      .locator('main details')
      .evaluateAll((items) =>
        items.forEach((item) => item.setAttribute('open', '')),
      );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test('settings and invitations do nothing without a signed-in owner', async ({
  page,
}) => {
  await page.goto('/e2e-support/workspace-settings');
  await page.getByRole('button', { name: 'Rename' }).click();
  await expect(page.getByRole('status').first()).toHaveText(
    'This change is not available to you.',
  );
});
