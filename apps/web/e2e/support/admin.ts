import { expect, type Page } from '@playwright/test';
import { TOTP } from 'otpauth';
import { linkIn, waitForEmail } from './mailbox.ts';

export const PASSWORD = 'correct horse battery';

/**
 * Opens one of the panel's pages and waits until it has settled. Its forms only notice typing
 * once they have loaded, which a test can outrun but a person can't.
 */
export async function open(page: Page, address: string): Promise<void> {
  await page.goto(address, { waitUntil: 'networkidle' });
}

/** Follows an invitation: sets a password, then connects an authenticator app. */
export async function acceptInvitation(page: Page, email: string): Promise<string> {
  const invitation = await waitForEmail(page.request, email, /invited/);
  await open(page, linkIn(invitation));
  await page.getByLabel('New Password').fill(PASSWORD);
  await page.getByLabel('Confirm Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Reset Password' }).click();

  await page.waitForURL(/\/admin\/setup-totp/);
  const secret = await page.locator('input[name=secret]').inputValue();
  await enterCode(page, secret);
  return secret;
}

export async function signIn(page: Page, email: string): Promise<void> {
  await open(page, '/admin/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Login' }).click();
}

export async function enterCode(page: Page, secret: string): Promise<void> {
  // The form sends itself once the last digit is in.
  await page.locator('input[name=token]').fill(new TOTP({ secret }).generate());
  await expect(page).not.toHaveURL(/totp/);
}

/** Payload's select: opens it by its field name and picks an option. */
export async function choose(page: Page, field: string, option: string): Promise<void> {
  await page.locator(`#field-${field} .rs__control`).click();
  await page.locator(`#field-${field}`).getByText(option, { exact: true }).last().click();
}

export async function save(page: Page): Promise<void> {
  await page.locator('#action-save').click();
  await expect(page.locator('.payload-toast-container')).toContainText(/success/i);
}

/**
 * Calls the panel's API from inside the page. Payload ignores the session of a request that
 * doesn't come from its own site, so a call from outside would prove nothing.
 */
export function callApi(page: Page, method: string, path: string, body?: object) {
  return page.evaluate(
    async ([verb, url, json]) => {
      const response = await fetch(url, {
        method: verb,
        ...(json && { body: json, headers: { 'content-type': 'application/json' } }),
      });
      return { status: response.status, text: await response.text() };
    },
    [method, path, body && JSON.stringify(body)] as const,
  );
}
