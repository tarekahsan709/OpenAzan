import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { deleteAccount, signIn, signUp } from './support/listener.ts';

const LISTENER = 'listener@example.com';
const PRETEND_AMAZON = 'http://localhost:4000';

/** One story in chapters: from the first visit to deleting the account, on a phone. */
test.describe.configure({ mode: 'serial' });

let page: Page;
test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext();
  page = await context.newPage();
});
test.afterAll(async () => {
  await page.context().close();
});

/** Looks at the page the way axe does, and keeps a picture of it. */
async function inspect(name: string): Promise<void> {
  await page.screenshot({ path: `test-results/pages/${name}.png`, fullPage: true });
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html}`)).toEqual([]);
}

test('a visitor signs in with Amazon and reads what we keep first', async () => {
  await page.goto('/en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /Hear the azan at home/,
  );
  await inspect('landing');

  await signIn(page, LISTENER);

  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await expect(page.getByText(LISTENER)).toBeVisible();
  await inspect('welcome');
  await page.getByLabel('I agree').check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Step 1 of 4')).toBeVisible();
});

test('the listener finds their city', async () => {
  await inspect('setup-city');
  await page.getByRole('searchbox', { name: 'City' }).fill('London');
  await page.getByRole('button', { name: /London.*England/ }).click();
  await expect(page.getByText('Step 2 of 4')).toBeVisible();
});

test('the listener connects Alexa, and is told when they cancel', async () => {
  await inspect('setup-link');
  await page.getByRole('link', { name: 'Connect Alexa' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('Step 2 of 4')).toBeVisible();

  await page.getByRole('link', { name: 'Connect Alexa' }).click();
  await page.getByLabel('Sign in as').fill(LISTENER);
  await page.getByRole('button', { name: 'Allow' }).click();
  await expect(page.getByText('Step 3 of 4')).toBeVisible();
});

test('the listener hears a test and names the Echo that played it', async () => {
  await inspect('setup-routine');
  await page.getByRole('button', { name: 'Play a test now' }).click();
  await expect(page.getByText('Listen to your Echo')).toBeVisible();

  await expect(page.getByText('Which Echo was that?')).toBeVisible({ timeout: 20_000 });
  await inspect('setup-name');
  await page.getByLabel('Name').fill('Kitchen');
  await page.getByRole('button', { name: 'Save name' }).click();
  await expect(page.getByText('You’re all set')).toBeVisible();
});

test('the home page shows the next azan and every Echo', async () => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /^(Fajr|Dhuhr|Asr|Maghrib|Isha) is at \d/,
  );
  await expect(page.getByRole('heading', { name: 'Kitchen' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'New Echo' })).toBeVisible();
  await inspect('home');
});

test('a second test right away is refused with a reason', async () => {
  await page.getByRole('button', { name: /Play a.* test/ }).click();
  await expect(page.getByText('still busy with the last azan')).toBeVisible();
});

test('the listener changes their prayers and language', async () => {
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await inspect('settings');

  await page.getByLabel('Fajr').uncheck();
  await page.getByRole('button', { name: 'Save prayers' }).click();
  await expect(page.getByText('Your changes are saved')).toBeVisible();
  await expect(page.getByLabel('Fajr')).not.toBeChecked();

  await page.getByRole('combobox').selectOption('ar');
  await page.getByRole('button', { name: 'Save language' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await inspect('settings-arabic');
  await page.goto('/ar/home');
  await inspect('home-arabic');
});

test('the listener disconnects Alexa and connects it again', async () => {
  await page.goto('/en/settings');
  await page.getByText('Disconnect Alexa').click();
  await page.getByRole('button', { name: 'Disconnect' }).click();
  await expect(page.getByText('Not connected, so no azan plays')).toBeVisible();

  await page.getByRole('link', { name: 'Connect again' }).click();
  await expect(page.getByText('Step 2 of 4')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Today in London' })).toBeVisible();
  await page.getByRole('link', { name: 'Connect Alexa' }).click();
  await page.getByLabel('Sign in as').fill(LISTENER);
  await page.getByRole('button', { name: 'Allow' }).click();
  await expect(page.getByText('Step 3 of 4')).toBeVisible();
});

test('the listener takes their data and leaves', async () => {
  await page.goto('/en/settings');
  const downloading = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Download my data' }).click();
  const data = await readFile(await (await downloading).path(), 'utf8');
  expect(JSON.parse(data)).toMatchObject({
    listener: { email: LISTENER, city: { name: 'London' } },
    alexa: { linked: true },
  });
  expect(data).not.toContain('pretend.');

  await deleteAccount(page);
  await page.goto('/en/home');
  await expect(page.getByRole('link', { name: 'Sign in with Amazon' })).toBeVisible();
});

test('a phone that is still signed in after the account is gone can start again', async ({
  browser,
}) => {
  const phone = await browser.newContext();
  const tablet = await browser.newContext();
  const [onPhone, onTablet] = [await phone.newPage(), await tablet.newPage()];
  await signUp(onPhone, 'leaving@example.com');
  await signIn(onTablet, 'leaving@example.com');
  await expect(onTablet).toHaveURL(/\/setup/);

  await onTablet.goto('/en/settings');
  await deleteAccount(onTablet);

  await onPhone.goto('/en/home');
  await expect(onPhone.getByRole('link', { name: 'Sign in with Amazon' })).toBeVisible();
  await Promise.all([phone.close(), tablet.close()]);
});

test('the pretend Echos really played the recording', async () => {
  await page.goto(PRETEND_AMAZON);
  await expect(page.getByText(/Kitchen played "Azan from Madinah"/)).toBeVisible();
});

for (const path of ['/en/privacy', '/en/terms', '/ar', '/en/nowhere']) {
  test(`${path} is accessible`, async () => {
    await page.goto(path);
    await inspect(path.replaceAll('/', '-').slice(1));
  });
}
