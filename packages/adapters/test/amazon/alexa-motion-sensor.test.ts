import { describe, expect, it, vi } from 'vitest';
import { AlexaUnlinkedError, type AlexaLink } from '@openazan/core';
import {
  DUE,
  InMemoryAlexaLinkRepository,
  InMemoryDatabase,
  linkFor,
  LISTENER,
  secondsAfter,
} from '@openazan/core/testing';
import { AlexaAccess, AlexaMotionSensor, AMAZON } from '../../src/amazon/index.ts';
import { fakeFetch, sentTo } from '../support/fake-fetch.ts';

const LINK = linkFor(LISTENER.id);
const { accessToken, refreshToken } = LINK.credentials;
const RENEWED = {
  accessToken: 'renewed',
  refreshToken: 'renewed-refresh',
  expiresAt: secondsAfter(DUE, 3600),
};
const refusal = (code: string) => ({ header: {}, payload: { code, description: '' } });

function createSensor(fetch: ReturnType<typeof fakeFetch>) {
  const db = new InMemoryDatabase();
  db.links.set(LINK.listenerId, LINK);
  const links = new InMemoryAlexaLinkRepository(db);
  const refresh = vi.fn(() => Promise.resolve(RENEWED));
  const sleepUntil = vi.fn(() => Promise.resolve());
  const clock = { now: () => DUE, sleepUntil };
  const sensor = new AlexaMotionSensor({
    endpoints: AMAZON,
    access: new AlexaAccess({ amazon: { refresh }, links, clock }),
    clock,
    fetch,
  });
  const report = (link: AlexaLink = LINK) => sensor.report(link, 'motion', DUE);
  return { report, links, refresh, sleepUntil };
}

describe('AlexaMotionSensor', () => {
  it('sends a change report in the form Alexa documents', async () => {
    const fetch = fakeFetch({ status: 202 });

    await createSensor(fetch).report();

    const { headers, body } = sentTo(fetch);
    expect(headers).toMatchObject({ authorization: `Bearer ${accessToken}` });
    expect(body).toMatchObject({
      event: {
        header: { namespace: 'Alexa', name: 'ChangeReport', payloadVersion: '3' },
        endpoint: { scope: { type: 'BearerToken', token: accessToken } },
        payload: {
          change: {
            cause: { type: 'PHYSICAL_INTERACTION' },
            properties: [
              {
                namespace: 'Alexa.MotionSensor',
                name: 'detectionState',
                value: 'DETECTED',
                timeOfSample: '2026-12-25T12:02:00.000Z',
              },
            ],
          },
        },
      },
      context: { properties: [{ namespace: 'Alexa.EndpointHealth' }] },
    });
  });

  it.each([
    ['NA', 'https://api.amazonalexa.com/v3/events'],
    ['EU', 'https://api.eu.amazonalexa.com/v3/events'],
    ['FE', 'https://api.fe.amazonalexa.com/v3/events'],
  ] as const)('talks to the region the account is in: %s', async (region, url) => {
    const fetch = fakeFetch({ status: 202 });

    await createSensor(fetch).report({ ...LINK, region });

    expect(sentTo(fetch).url).toBe(url);
  });

  it('renews credentials that are about to expire, and keeps the new ones', async () => {
    const fetch = fakeFetch({ status: 202 });
    const { report, links } = createSensor(fetch);

    await report({
      ...LINK,
      credentials: { ...LINK.credentials, expiresAt: secondsAfter(DUE, 60) },
    });

    expect(sentTo(fetch).headers).toMatchObject({ authorization: 'Bearer renewed' });
    expect(await links.find(LISTENER.id)).toEqual({ ...LINK, credentials: RENEWED });
  });

  it('renews once and tries again when Alexa rejects the token', async () => {
    const fetch = fakeFetch(
      { status: 401, body: refusal('INVALID_ACCESS_TOKEN_EXCEPTION') },
      { status: 202 },
    );
    const { report, refresh } = createSensor(fetch);

    await report();

    expect(refresh).toHaveBeenCalledExactlyOnceWith(refreshToken);
    expect(sentTo(fetch, 1).headers).toMatchObject({ authorization: 'Bearer renewed' });
  });

  it('waits a second between tries while Alexa is unavailable', async () => {
    const fetch = fakeFetch({ status: 503 }, { status: 500 }, { status: 202 });
    const { report, sleepUntil } = createSensor(fetch);

    await report();

    expect(sleepUntil).toHaveBeenCalledTimes(2);
    expect(sleepUntil).toHaveBeenCalledWith(secondsAfter(DUE, 1));
  });

  it('stops after three more tries', async () => {
    const fetch = fakeFetch(...Array.from({ length: 4 }, () => ({ status: 503 })));

    await expect(createSensor(fetch).report()).rejects.toThrow(
      'Alexa refused the sensor event: 503 UNKNOWN',
    );
  });

  it.each([
    [403, 'SKILL_DISABLED_EXCEPTION'],
    [404, 'SKILL_NOT_FOUND_EXCEPTION'],
    [404, 'ACCOUNT_NOT_FOUND_EXCEPTION'],
  ])('says so when only the listener can help: %i %s', async (status, code) => {
    const fetch = fakeFetch({ status, body: refusal(code) });

    await expect(createSensor(fetch).report()).rejects.toThrow(AlexaUnlinkedError);
  });

  it('never puts a token in an error message', async () => {
    const fetch = fakeFetch({ status: 400, body: refusal('INVALID_REQUEST_EXCEPTION') });

    const error: unknown = await createSensor(fetch)
      .report()
      .catch((reason: unknown) => reason);

    expect(String(error)).toContain('INVALID_REQUEST_EXCEPTION');
    expect(String(error)).not.toContain(accessToken);
  });
});
