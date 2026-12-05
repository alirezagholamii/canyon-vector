import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('launches a flight and starts consuming fuel', async ({ page }) => {
  const start = page.getByRole('button', { name: 'Start flight' });
  const fuel = page.getByRole('meter');

  await expect(
    page.getByRole('img', { name: '3D canyon flight view' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Pause', exact: true }),
  ).toBeDisabled();
  await expect(fuel).toHaveAttribute('aria-valuenow', '100');

  await start.click();

  await expect(start).toBeHidden();
  await expect(page.getByText('IN FLIGHT', { exact: true })).toBeVisible();
  await expect(fuel).toHaveAttribute('aria-valuenow', /^\d{1,2}$/);
});

test('pauses with Escape and resumes from the overlay', async ({ page }) => {
  const resume = page.getByRole('button', { name: 'Resume flight' });
  await page.getByRole('button', { name: 'Start flight' }).click();
  await expect(page.getByText('IN FLIGHT', { exact: true })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByText('HOLDING', { exact: true })).toBeVisible();

  await resume.click();
  await expect(resume).toBeHidden();
  await expect(page.getByText('IN FLIGHT', { exact: true })).toBeVisible();
});

test('toggles sound with the toolbar and keyboard shortcut', async ({
  page,
}) => {
  const soundOn = page.getByRole('button', {
    name: 'Sound on',
    pressed: false,
  });
  const soundOff = page.getByRole('button', {
    name: 'Sound off',
    pressed: true,
  });

  await soundOn.click();
  await expect(soundOff).toBeVisible();

  await page.keyboard.press('m');
  await expect(soundOn).toBeVisible();
});
