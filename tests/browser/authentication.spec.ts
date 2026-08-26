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
