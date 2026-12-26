import { expect, test, type Page } from '@playwright/test';
import {
  acceptInvitation,
  callApi,
  choose,
  enterCode,
  open,
  save,
  signIn,
} from './support/admin.ts';
import { signUp } from './support/listener.ts';
import { silentMp3 } from './support/silent-mp3.ts';

const OWNER = 'owner@example.com';
const EDITOR = 'editor@example.com';
const STRANGER = { name: 'Stranger', email: 'x@example.com', role: 'owner' };

/** One story in chapters: the owner's first day with a new installation. */
test.describe.configure({ mode: 'serial' });

let page: Page;
let ownerSecret: string;
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});
test.afterAll(async () => {
  await page.close();
});

async function upload(title: string): Promise<void> {
  await page.locator('#field-title').fill(title);
  await page.locator('#field-rights').fill('Recorded by us');
  await page.setInputFiles('input[type=file]', {
    name: 'azan.mp3',
    mimeType: 'audio/mpeg',
    buffer: silentMp3(20),
  });
  await save(page);
}

async function listRecordings(title: string): Promise<{ id: number }[]> {
  const query = `where[title][equals]=${encodeURIComponent(title)}`;
  const answer = await callApi(page, 'GET', `/api/recordings?${query}`);
  return (JSON.parse(answer.text) as { docs: { id: number }[] }).docs;
}

test('nobody can create the first account but the invited owner', async () => {
  await open(page, '/admin');
  await expect(page).toHaveURL(/\/admin\/login/);
  const answer = await callApi(page, 'POST', '/api/admins/first-register', STRANGER);
  expect(answer.status).toBe(403);
  expect(answer.text).toContain('by invitation only');

  ownerSecret = await acceptInvitation(page, OWNER);
  await expect(page.getByText('No prayer times yet')).toBeVisible();
  await expect(page.getByText('No azan to play yet')).toBeVisible();
});

test('a password alone opens nothing', async ({ browser }) => {
  const visitor = await browser.newPage();
  await signIn(visitor, OWNER);
  await visitor.waitForURL(/\/admin\/verify-totp/);

  expect((await callApi(visitor, 'GET', '/api/recordings')).status).toBe(403);
  expect((await callApi(visitor, 'POST', '/api/admins/invite', STRANGER)).status).toBe(
    403,
  );
  await open(visitor, '/admin/listeners');
  await expect(visitor).toHaveURL(/\/admin\/verify-totp/);

  await enterCode(visitor, ownerSecret);
  await visitor.close();
});

test('a file an Echo could not play is refused with the reason', async () => {
  await open(page, '/admin/collections/recordings/create');
  await page.locator('#field-title').fill('Too short');
  await page.locator('#field-rights').fill('Made for this test');
  await page.setInputFiles('input[type=file]', {
    name: 'short.mp3',
    mimeType: 'audio/mpeg',
    buffer: silentMp3(3),
  });
  await page.locator('#action-save').click();

  await expect(page.locator('.payload-toast-container')).toContainText(
    'this file lasts 3 seconds',
  );
});

test('the owner uploads a recording and puts it on air', async () => {
  await open(page, '/admin/collections/recordings/create');
  await upload('Azan from Makkah');
  await expect(page.locator('#field-length')).toHaveValue('0:20');

  await open(page, '/admin/globals/azan');
  await choose(page, 'standard', 'Azan from Makkah');
  await save(page);
});

test('the owner chooses how prayer times are calculated, and sees them first', async () => {
  await open(page, '/admin/globals/timing');
  const preview = page.getByRole('region', { name: 'Today with these rules' });
  await expect(preview).toContainText('Finish the fields above');

  await choose(page, 'method', 'Muslim World League');
  await preview.getByLabel('City').selectOption('London');
  await expect(preview.locator('dd')).toHaveCount(5);
  await expect(preview.locator('dd').first()).toHaveText(/^\d\d:\d\d$/);
  await save(page);

  await open(page, '/admin');
  await expect(page.getByText('Azans are being sent')).toBeVisible();
});

test('a recording that is on air cannot be deleted', async () => {
  const [onAir] = await listRecordings('Azan from Makkah');
  const answer = await callApi(page, 'DELETE', `/api/recordings/${onAir!.id}`);

  expect(answer.status).toBe(400);
  expect(answer.text).toContain('playing at prayer times');
});

test('a recording can be deleted once another one plays instead', async () => {
  await open(page, '/admin/collections/recordings/create');
  await upload('Azan from Madinah');
  await open(page, '/admin/globals/azan');
  await choose(page, 'standard', 'Azan from Madinah');
  await save(page);

  const [replaced] = await listRecordings('Azan from Makkah');
  const answer = await callApi(page, 'DELETE', `/api/recordings/${replaced!.id}`);
  expect(answer.status).toBe(200);
});

test('history cannot be rewritten in the name of someone else', async () => {
  const versions = await callApi(page, 'GET', '/api/globals/azan/versions');
  const { docs } = JSON.parse(versions.text) as {
    docs: { id: number; version: { changedBy: string } }[];
  };
  expect(docs[0]?.version.changedBy).toBe(OWNER);

  const restored = await callApi(
    page,
    'POST',
    `/api/globals/azan/versions/${docs[0]!.id}`,
  );
  expect(restored.status).toBe(400);
});

test('admins can only be changed one at a time', async () => {
  const everyone = '/api/admins?where[id][exists]=true';

  expect((await callApi(page, 'PATCH', everyone, { role: 'editor' })).status).toBe(403);
  expect((await callApi(page, 'DELETE', everyone)).status).toBe(403);
});

test('the owner invites an editor, who can change the azan but not the people', async ({
  browser,
}) => {
  await open(page, '/admin/collections/admins');
  await page.getByLabel('Name', { exact: true }).fill('Edith');
  await page.getByLabel('Email', { exact: true }).fill(EDITOR);
  await page.getByRole('button', { name: 'Send invitation' }).click();
  await expect(page.locator('.payload-toast-container')).toContainText(
    `Invited ${EDITOR}`,
  );

  const editor = await browser.newPage();
  await acceptInvitation(editor, EDITOR);
  expect((await callApi(editor, 'GET', '/api/recordings')).status).toBe(200);
  expect((await callApi(editor, 'POST', '/api/admins/invite', STRANGER)).status).toBe(
    403,
  );
  expect((await callApi(editor, 'POST', '/api/admins', STRANGER)).status).toBe(403);
  await open(editor, '/admin/listeners');
  await expect(editor.getByText('Only owners can look up listeners')).toBeVisible();
  await editor.close();
});

test('the owner helps a listener who has written in, and can delete them', async ({
  browser,
}) => {
  const listener = 'someone@example.com';
  const visitor = await browser.newPage();
  await signUp(visitor, listener);
  await visitor.close();

  const find = async (email: string) => {
    await open(page, '/admin/listeners');
    await page.getByLabel('Email address of the listener').fill(email);
    await page.getByRole('button', { name: 'Find' }).click();
  };
  await find('nobody@example.com');
  await expect(page.getByText('No listener has signed up')).toBeVisible();

  await find(listener);
  await expect(page.getByText('Stopped at “city”')).toBeVisible();
  expect(page.url()).not.toContain('someone');
  await page.getByLabel('Delete this listener').check();
  await page.getByRole('button', { name: 'Delete listener' }).click();
  await expect(page.getByText('The listener has been deleted')).toBeVisible();
  await find(listener);
  await expect(page.getByText('No listener has signed up')).toBeVisible();
});

test('the health check reports that all is well', async ({ request }) => {
  const answer = await request.get('/api/health');

  expect(await answer.json()).toEqual({ problems: [] });
  expect(answer.status()).toBe(200);
});
