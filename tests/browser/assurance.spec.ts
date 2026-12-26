import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const rooms = {
  decisions: 'Where intakes start',
  testing: 'Finish an intake',
  plan: 'Build finished',
  training: 'Intakes through the form',
  'go-live': 'out of 100',
};

test('a signer sees which known issues they accept', async ({ page }) => {
  await page.goto('/e2e-support/assurance-rooms/go-live?knownIssue=yes');
  await page.getByText('Sign or refuse').first().click();
  await expect(
    page.getByText('Signing accepts these known issues'),
  ).toBeVisible();
});

test('a refused change keeps what was typed and is announced', async ({
  page,
}) => {
  await page.goto('/e2e-support/assurance-rooms/decisions');
  const form = page.locator('main form').last();
  await form.evaluate((node) =>
    node.closest('details')?.setAttribute('open', ''),
  );
  const title = form.locator('input[type=text]').first();
  await title.fill('Kept text');
  await form.evaluate((node: HTMLFormElement) => {
    node.noValidate = true;
    node.requestSubmit();
  });
  const refusal = 'This change is not available to you.';
  await expect(page.getByRole('status').first()).toHaveText(refusal);
  await expect(form.getByText(refusal)).toBeVisible();
  await expect(title).toHaveValue('Kept text');
});

for (const [room, evidence] of Object.entries(rooms)) {
  test(`the ${room} room is usable on a phone and a laptop`, async ({
    page,
  }) => {
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/e2e-support/assurance-rooms/${room}`);
      await expect(page.getByText(evidence).first()).toBeVisible();
      // Open every form, so hidden fields are checked too.
      await page
        .locator('main details')
        .evaluateAll((items) =>
          items.forEach((item) => item.setAttribute('open', '')),
        );
      await expect(page.locator('main form').first()).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
      ).toBeLessThanOrEqual(0);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
  });

  test(`a viewer can read the ${room} room but not change it`, async ({
    page,
  }) => {
    await page.goto(`/e2e-support/assurance-rooms/${room}?role=viewer`);
    await expect(page.getByText(evidence).first()).toBeVisible();
    await expect(page.locator('main form')).toHaveCount(0);
  });
}
