import { describe, expect, it } from 'vitest';
import { AlexaUnlinkedError } from '@openazan/core';
import { DUE, secondsAfter } from '@openazan/core/testing';
import { AMAZON, LoginWithAmazon, SkillEnablement } from '../../src/amazon/index.ts';
import { fakeFetch, sentTo } from '../support/fake-fetch.ts';

function createAmazon(fetch: ReturnType<typeof fakeFetch>) {
  return new LoginWithAmazon({
    clientId: 'client',
    clientSecret: 'secret',
    endpoints: AMAZON,
    clock: { now: () => DUE },
    fetch,
  });
}

const TOKENS = { access_token: 'a', refresh_token: 'r', expires_in: 3600 };

describe('LoginWithAmazon', () => {
  it("sends people to Amazon's own page with what we ask for", () => {
    const url = new URL(
      createAmazon(fakeFetch()).consentUrl({
        scope: 'alexa::skills:account_linking',
        redirectUri: 'https://azan.example/callback',
        state: 'abc',
      }),
    );

    expect(url.origin + url.pathname).toBe('https://www.amazon.com/ap/oa');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'client',
      response_type: 'code',
      scope: 'alexa::skills:account_linking',
      redirect_uri: 'https://azan.example/callback',
      state: 'abc',
    });
  });

  it('recognises an account again without keeping its Amazon ID', async () => {
    const body = { user_id: 'amzn1.account.SECRET', email: 'a@example.com', name: 'A' };
    const amazon = createAmazon(fakeFetch({ status: 200, body }, { status: 200, body }));

    const identity = await amazon.identify('token');

    expect(identity.email).toBe('a@example.com');
    expect(identity.accountHash).toMatch(/^[0-9a-f]{64}$/);
    expect(await amazon.identify('another token')).toEqual(identity);
  });

  it('swaps a code for credentials with a known expiry', async () => {
    const fetch = fakeFetch({ status: 200, body: TOKENS });

    const credentials = await createAmazon(fetch).exchange(
      'code',
      'https://azan.example/',
    );

    expect(credentials).toEqual({
      accessToken: 'a',
      refreshToken: 'r',
      expiresAt: secondsAfter(DUE, 3600),
    });
    expect(sentTo(fetch).body).toEqual(
      new URLSearchParams({
        grant_type: 'authorization_code',
        code: 'code',
        redirect_uri: 'https://azan.example/',
        client_id: 'client',
        client_secret: 'secret',
      }),
    );
  });

  it('treats a withdrawn grant as unlinked', async () => {
    const fetch = fakeFetch({ status: 400, body: { error: 'invalid_grant' } });

    await expect(createAmazon(fetch).refresh('old')).rejects.toThrow(AlexaUnlinkedError);
    // A sign-in that took too long, or was sent twice, says nothing about Alexa.
    const signIn = createAmazon(fetch).exchange('used', 'https://azan.example/return');
    await expect(signIn).rejects.not.toThrow(AlexaUnlinkedError);
  });

  it('reports other failures by reason', async () => {
    const fetch = fakeFetch({ status: 401, body: { error: 'invalid_client' } });

    await expect(createAmazon(fetch).refresh('r')).rejects.toThrow('401 invalid_client');
  });
});

describe('SkillEnablement', () => {
  const create = (fetch: ReturnType<typeof fakeFetch>) =>
    new SkillEnablement({
      skillId: 'amzn1.ask.skill.1',
      stage: 'live',
      regions: ['EU', 'NA'],
      endpoints: AMAZON,
      fetch,
    });
  const link = { code: 'our-code', redirectUri: 'https://azan.example/callback' };

  it('tries our regions in turn until the right one accepts', async () => {
    const wrongRegion = { message: 'Incorrect endpoint for customer.' };
    const fetch = fakeFetch(
      { status: 400, body: wrongRegion },
      { status: 201, body: {} },
    );

    await create(fetch).enable('amazon-token', link);

    const path = '/v1/users/~current/skills/amzn1.ask.skill.1/enablement';
    expect(sentTo(fetch, 0).url).toBe(`https://api.eu.amazonalexa.com${path}`);
    expect(sentTo(fetch, 1)).toMatchObject({
      url: `https://api.amazonalexa.com${path}`,
      headers: { authorization: 'Bearer amazon-token' },
      body: {
        stage: 'live',
        accountLinkRequest: {
          type: 'AUTH_CODE',
          authCode: 'our-code',
          redirectUri: 'https://azan.example/callback',
        },
      },
    });
  });

  it('gives every reason when none accepts, but no codes', async () => {
    const fetch = fakeFetch(
      { status: 403, body: { message: 'Not allowed' } },
      { status: 500 },
    );

    const error: unknown = await create(fetch)
      .enable('amazon-token', link)
      .catch((reason: unknown) => reason);

    expect(String(error)).toContain('EU: 403 Not allowed; NA: 500 no reason given');
    expect(String(error)).not.toContain('our-code');
  });
});
