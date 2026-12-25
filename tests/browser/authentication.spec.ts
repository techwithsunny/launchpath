import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('public review remains available when private authentication is unconfigured', async ({
  page,
}) => {
  await page.goto('/auth/sign-in');
  await expect(
    page.getByRole('heading', { name: 'Open the working copy.' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Enter workspace' }),
  ).toBeDisabled();

  await page.goto('/projects');
  await expect(
    page.getByRole('heading', { name: 'Demo implementation projects' }),
  ).toBeVisible();
});

test('a private workspace fails closed without an authentication connection', async ({
  page,
}) => {
  await page.goto('/workspaces');
  await expect(
    page.getByRole('heading', { name: 'The working room is not connected.' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Return to sign in' }),
  ).toHaveAttribute('href', '/auth/sign-in');
});

test('anonymous and canonical public pages never expose private upload intake', async ({
  page,
}) => {
  const response = await page.request.post('/api/private-uploads', {
    data: { type: 'blob.generate-client-token' },
    headers: {
      origin: 'http://127.0.0.1:3100',
      'sec-fetch-site': 'same-origin',
    },
  });
  expect(response.status()).toBe(503);
  await expect(response.json()).resolves.toEqual({
    code: 'storage-unconfigured',
    error: 'Private upload storage is not configured.',
  });

  await page.goto('/projects/juniper-metrics/data-migration');
  await expect(page.locator('input[type="file"]')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Upload private CSV' }),
  ).toHaveCount(0);
});

test('private upload intake is one column on mobile and expands only above 48rem', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/projects');
  await page.evaluate(() => {
    const intake = document.createElement('section');
    intake.className = 'private-upload-intake';
    intake.innerHTML =
      '<div>Fictional upload guidance</div><form aria-label="Synthetic CSV upload"></form>';
    document.body.append(intake);
  });
  const intake = page.locator('.private-upload-intake');
  await expect(intake).toBeVisible();
  await expect
    .poll(() =>
      intake.evaluate(
        (element) =>
          getComputedStyle(element).gridTemplateColumns.split(' ').length,
      ),
    )
    .toBe(1);

  await page.setViewportSize({ width: 900, height: 800 });
  await expect
    .poll(() =>
      intake.evaluate(
        (element) =>
          getComputedStyle(element).gridTemplateColumns.split(' ').length,
      ),
    )
    .toBe(2);
});

test('private integration evidence remains readable and linked on narrow screens', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/e2e-support/integration-workbench');
  await expect(
    page.getByText('Authenticated owner fixture / Integration evidence room'),
  ).toBeVisible();
  const facts = page.locator('.integration-plan-facts');
  const checks = page.locator('.integration-check-grid');
  await expect(facts).toBeVisible();
  await expect(checks).toBeVisible();
  await expect
    .poll(() =>
      checks.evaluate(
        (element) =>
          getComputedStyle(element).gridTemplateColumns.split(' ').length,
      ),
    )
    .toBe(1);
  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);

  await page.getByText('Edit checklist metadata', { exact: true }).click();
  await expect(
    page.locator('.private-integration-card').getByLabel('Integration name'),
  ).toHaveValue('Fictional RelayCRM delivery contract');
  await page
    .getByText(/Immutable history on this page/u, { exact: false })
    .click();
  await expect(
    page
      .locator('.integration-run-history')
      .getByText(/fixture-v1:connectivity:matched/u),
  ).toBeVisible();
  await expect(page.getByText('Payload schema', { exact: true })).toBeVisible();
  await expect(page.getByText('Critical', { exact: true })).toBeVisible();
  await expect(page.getByText(/Type contract: \/v1\/events/u)).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Integration run history pages' }),
  ).toBeVisible();

  const controls = page.locator(
    '#main-content button, #main-content input, #main-content textarea, #main-content select, #main-content summary',
  );
  for (const control of await controls.all()) {
    if (!(await control.isVisible())) continue;
    const box = await control.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations
      .filter(({ impact }) => ['serious', 'critical'].includes(impact ?? ''))
      .map(({ id }) => id),
  ).toEqual([]);
});

test('simulated import and interim export boundaries remain prominent on narrow screens', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 850 });
  await page.goto('/e2e-support/import-export-workbench');
  await expect(
    page.getByText('Authenticated owner fixture / Controlled lifecycle'),
  ).toBeVisible();
  await expect(page.getByText('No live calls', { exact: true })).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Interim exports' })
      .getByText('Fictional data only', { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/not the M11 implementation handover brief/u),
  ).toBeVisible();
  await expect(page.getByText('11 rows ready to simulate')).toBeVisible();
  await expect(
    page.getByText('integration evidence', { exact: true }),
  ).toBeVisible();
  const buttons = page.locator('.lifecycle-workbench button');
  await expect(buttons.first()).toBeVisible();
  for (const box of await buttons.evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect()),
  )) {
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
  }
  const dimensions = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(
    results.violations
      .filter(({ impact }) => ['serious', 'critical'].includes(impact ?? ''))
      .map(({ id }) => id),
  ).toEqual([]);
});

test('private workbenches print the same text on the server and in the browser', async ({
  browser,
}) => {
  const context = await browser.newContext({
    locale: 'de-DE',
    timezoneId: 'America/Los_Angeles',
  });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const path of [
    '/e2e-support/integration-workbench',
    '/e2e-support/import-export-workbench',
  ]) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  expect(errors).toEqual([]);
  await context.close();
});
