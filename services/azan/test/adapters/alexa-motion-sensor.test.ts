import { describe, expect, it, vi } from 'vitest';
import { AlexaMotionSensor } from '../../src/adapters/alexa/alexa-motion-sensor.ts';
import { eventGatewayUrl } from '../../src/adapters/alexa/event-gateway-url.ts';
import { HomeUnlinkedError } from '../../src/application/ports.ts';
import { fakeFetch } from '../support/fake-fetch.ts';
import { DUE, HOME, secondsAfter } from '../support/fixtures.ts';
import { InMemoryHomeRepository } from '../support/in-memory-repositories.ts';

const GATEWAY = eventGatewayUrl('eu-west-1');
const RENEWED = {
  accessToken: 'renewed',
  refreshToken: 'renewed-refresh',
  expiresAt: secondsAfter(DUE, 3600),
};
const refusal = (code: string) => ({ header: {}, payload: { code, description: '' } });

function createSensor(fetch: ReturnType<typeof fakeFetch>) {
  const homes = new InMemoryHomeRepository(HOME);
  const refresh = vi.fn(() => Promise.resolve(RENEWED));
  const sleepUntil = vi.fn(() => Promise.resolve());
  const sensor = new AlexaMotionSensor({
    gatewayUrl: GATEWAY,
    amazon: { refresh },
    homes,
    clock: { now: () => DUE, sleepUntil },
    fetch,
  });
  return { sensor, homes, refresh, sleepUntil };
}

function sentTo(fetch: ReturnType<typeof fakeFetch>, call = 0) {
  const [url, init] = fetch.mock.calls[call]!;
  return { url, init: init!, body: JSON.parse(init!.body as string) as unknown };
}

describe('AlexaMotionSensor', () => {
  it('sends a change report in the form Alexa documents', async () => {
    const fetch = fakeFetch({ status: 202 });

    await createSensor(fetch).sensor.report(HOME, 'motion', DUE);

    const { url, init, body } = sentTo(fetch);
    expect(url).toBe('https://api.eu.amazonalexa.com/v3/events');
    expect(init.headers).toMatchObject({ authorization: 'Bearer access-home-1' });
    expect(body).toMatchObject({
      event: {
        header: { namespace: 'Alexa', name: 'ChangeReport', payloadVersion: '3' },
        endpoint: { scope: { type: 'BearerToken', token: 'access-home-1' } },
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

  it('renews credentials that are about to expire, and keeps the new ones', async () => {
    const fetch = fakeFetch({ status: 202 });
    const { sensor, homes } = createSensor(fetch);
    const expiring = {
      ...HOME,
      credentials: { ...HOME.credentials, expiresAt: secondsAfter(DUE, 60) },
    };

    await sensor.report(expiring, 'motion', DUE);

    expect(sentTo(fetch).init.headers).toMatchObject({ authorization: 'Bearer renewed' });
    expect(await homes.find(HOME.id)).toEqual({ ...HOME, credentials: RENEWED });
  });

  it('renews once and tries again when Alexa rejects the token', async () => {
    const fetch = fakeFetch(
      { status: 401, body: refusal('INVALID_ACCESS_TOKEN_EXCEPTION') },
      { status: 202 },
    );
    const { sensor, refresh } = createSensor(fetch);

    await sensor.report(HOME, 'motion', DUE);

    expect(refresh).toHaveBeenCalledExactlyOnceWith('refresh-home-1');
    expect(sentTo(fetch, 1).init.headers).toMatchObject({
      authorization: 'Bearer renewed',
    });
  });

  it('waits a second between tries while Alexa is unavailable', async () => {
    const fetch = fakeFetch({ status: 503 }, { status: 500 }, { status: 202 });
    const { sensor, sleepUntil } = createSensor(fetch);

    await sensor.report(HOME, 'motion', DUE);

    expect(sleepUntil).toHaveBeenCalledTimes(2);
    expect(sleepUntil).toHaveBeenCalledWith(secondsAfter(DUE, 1));
  });

  it('stops after three more tries', async () => {
    const fetch = fakeFetch(...Array.from({ length: 4 }, () => ({ status: 503 })));

    await expect(createSensor(fetch).sensor.report(HOME, 'motion', DUE)).rejects.toThrow(
      'Alexa refused the sensor event: 503 UNKNOWN',
    );
  });

  it('says so when the home has turned the skill off', async () => {
    const fetch = fakeFetch({ status: 403, body: refusal('SKILL_DISABLED_EXCEPTION') });

    await expect(createSensor(fetch).sensor.report(HOME, 'motion', DUE)).rejects.toThrow(
      HomeUnlinkedError,
    );
  });

  it('never puts a token in an error message', async () => {
    const fetch = fakeFetch({ status: 400, body: refusal('INVALID_REQUEST_EXCEPTION') });

    const error: unknown = await createSensor(fetch)
      .sensor.report(HOME, 'motion', DUE)
      .catch((reason: unknown) => reason);

    expect(String(error)).toContain('INVALID_REQUEST_EXCEPTION');
    expect(String(error)).not.toContain(HOME.credentials.accessToken);
  });
});

it('refuses to run where Alexa has no gateway', () => {
  expect(() => eventGatewayUrl('eu-central-1')).toThrow("can't run in eu-central-1");
});
