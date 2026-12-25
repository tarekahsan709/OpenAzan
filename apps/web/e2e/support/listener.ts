import { expect, type Page } from '@playwright/test';

export async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/en');
  await page.getByRole('link', { name: 'Sign in with Amazon' }).click();
  await page.getByLabel('Sign in as').fill(email);
  await page.getByRole('button', { name: 'Allow' }).click();
}

export async function signUp(page: Page, email: string): Promise<void> {
  await signIn(page, email);
  await page.getByLabel('I agree').check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Step 1 of 4')).toBeVisible();
}

export async function deleteAccount(page: Page): Promise<void> {
  await page.getByText('Delete account').click();
  await page.getByLabel('I understand').check();
  await page.getByRole('button', { name: 'Delete my account' }).click();
  await expect(page.getByText('has been deleted')).toBeVisible();
}
