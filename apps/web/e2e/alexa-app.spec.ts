import { expect, test } from '@playwright/test';

/** The addresses Alexa itself uses, for the vendor ID in .env.example. */
const REDIRECT_URI = 'https://pitangui.amazon.com/api/skill/link/PRETENDVENDOR';
const ALEXA = { Authorization: basic('alexa', 'another-secret-only-for-development') };

const authorizeUrl = (redirectUri = REDIRECT_URI) =>
  `/oauth/authorize?${new URLSearchParams({
    response_type: 'code',
    client_id: 'alexa',
    redirect_uri: redirectUri,
    state: 'from-alexa',
    scope: 'azan',
  }).toString()}`;

test('someone who starts in the Alexa app gets linked, as OAuth prescribes', async ({
  page,
  request,
}) => {
  let answer: URL | undefined;
  await page.route(`${REDIRECT_URI}**`, (route) => {
    answer = new URL(route.request().url());
    return route.fulfill({ body: 'Back in the Alexa app' });
  });

  await page.goto(authorizeUrl());
  await page.getByRole('link', { name: 'Sign in with Amazon' }).click();
  await page.getByLabel('Sign in as').fill('app@example.com');
  await page.getByRole('button', { name: 'Allow' }).click();
  await page.getByLabel('I agree').check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('app@example.com')).toBeVisible();
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByText('Back in the Alexa app')).toBeVisible();
  expect(answer?.searchParams.get('state')).toBe('from-alexa');

  const code = answer!.searchParams.get('code')!;
  const useCode = { grant_type: 'authorization_code', code, redirect_uri: REDIRECT_URI };
  const askForToken = (form: Record<string, string>, headers = ALEXA) =>
    request.post('/oauth/token', { form, headers });

  const stranger = await askForToken(useCode, { Authorization: basic('alexa', 'wrong') });
  expect(stranger.status()).toBe(401);

  const first = await askForToken(useCode);
  expect(first.status()).toBe(200);
  const token = (await first.json()) as Record<string, string>;
  expect(token).toMatchObject({
    token_type: 'Bearer',
    access_token: expect.any(String),
    refresh_token: expect.any(String),
  });
  expect(token.expires_in).toBeGreaterThanOrEqual(3600);

  // A code works once. A refresh token works every time, and stays the same.
  expect(await (await askForToken(useCode)).json()).toMatchObject({
    error: 'invalid_grant',
  });
  const useRefreshToken = {
    grant_type: 'refresh_token',
    refresh_token: token.refresh_token!,
  };
  for (const renewal of [
    await askForToken(useRefreshToken),
    await askForToken(useRefreshToken),
  ]) {
    const renewed = (await renewal.json()) as Record<string, string>;
    expect(renewed.access_token).not.toBe(token.access_token);
    expect(renewed.refresh_token).toBe(token.refresh_token);
  }
});

test('a code is never sent anywhere but to Alexa', async ({ request }) => {
  const answer = await request.get(authorizeUrl('https://evil.example/'), {
    maxRedirects: 0,
  });

  expect(answer.status()).toBe(400);
});

test('an answer from Amazon that we did not ask for is refused', async ({ page }) => {
  await page.goto('/auth/sign-in/return?code=stolen&state=made-up');

  await expect(page.getByText('Signing in didn’t work')).toBeVisible();
});

function basic(user: string, password: string): string {
  return `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`;
}
