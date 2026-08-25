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
