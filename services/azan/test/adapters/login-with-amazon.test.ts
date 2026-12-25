import { describe, expect, it } from 'vitest';
import { LoginWithAmazon } from '../../src/adapters/alexa/login-with-amazon.ts';
import { HomeUnlinkedError } from '../../src/application/ports.ts';
import { fakeFetch } from '../support/fake-fetch.ts';
import { DUE, secondsAfter } from '../support/fixtures.ts';

function createAmazon(fetch: ReturnType<typeof fakeFetch>) {
  return new LoginWithAmazon({
    clientId: 'client',
    readClientSecret: () => Promise.resolve('secret'),
    clock: { now: () => DUE },
    fetch,
  });
}

const TOKENS = { access_token: 'a', refresh_token: 'r', expires_in: 3600 };

describe('LoginWithAmazon', () => {
  it('gives the same opaque home ID each time, without the Amazon ID in it', async () => {
    const profile = { status: 200, body: { user_id: 'amzn1.account.SECRET' } };
    const amazon = createAmazon(fakeFetch(profile, profile));

    const id = await amazon.identify('token');

    expect(await amazon.identify('another token')).toBe(id);
    expect(id).toMatch(/^[0-9a-f]{64}$/);
  });

  it('swaps a code for credentials with a known expiry', async () => {
    const fetch = fakeFetch({ status: 200, body: TOKENS });

    const credentials = await createAmazon(fetch).exchange('one-time-code');

    expect(credentials).toEqual({
      accessToken: 'a',
      refreshToken: 'r',
      expiresAt: secondsAfter(DUE, 3600),
    });
    expect(fetch.mock.calls[0]![1]!.body).toEqual(
      new URLSearchParams({
        grant_type: 'authorization_code',
        code: 'one-time-code',
        client_id: 'client',
        client_secret: 'secret',
      }),
    );
  });

  it('treats a withdrawn grant as an unlinked home', async () => {
    const fetch = fakeFetch({ status: 400, body: { error: 'invalid_grant' } });

    await expect(createAmazon(fetch).refresh('old')).rejects.toThrow(HomeUnlinkedError);
  });

  it('reports other failures by reason', async () => {
    const fetch = fakeFetch({ status: 401, body: { error: 'invalid_client' } });

    await expect(createAmazon(fetch).refresh('r')).rejects.toThrow('401 invalid_client');
  });
});
