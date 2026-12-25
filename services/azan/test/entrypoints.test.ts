import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { parseEnv } from 'node:util';
import type { RequestEnvelope } from 'ask-sdk-model';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { startPostgresServer } from '@openazan/adapters/testing';
import { composeService, type Service } from '@openazan/composition';
import { readServiceConfig } from '@openazan/config';
import type { Play } from '@openazan/core';
import { LONDON, secondsAfter, TIMING } from '@openazan/core/testing';

const SPEAKER = 'amzn1.ask.device.KITCHEN';
const ACCOUNT_TOKEN = 'account-token';
const EXAMPLE = parseEnv(
  readFileSync(new URL('../../../.env.example', import.meta.url), 'utf8'),
);

let postgres: Awaited<ReturnType<typeof startPostgresServer>>;
let parameterStore: Server;
let service: Service;
let skillId: string;
const sensorEvents: unknown[] = [];

/** Amazon's side: credentials for the listener, and the event gateway. */
function pretendAmazon(input: string | URL | Request, init?: RequestInit) {
  const url = input instanceof Request ? input.url : String(input);
  if (url.endsWith('/auth/o2/token')) {
    return Response.json({ access_token: 'a', refresh_token: 'r', expires_in: 3600 });
  }
  if (url.endsWith('/v3/events')) {
    sensorEvents.push(JSON.parse(init!.body as string));
    return new Response(null, { status: 202 });
  }
  throw new Error(`Unexpected request to ${url}`);
}

beforeAll(async () => {
  postgres = await startPostgresServer();
  const settings = { ...EXAMPLE, DATABASE_URL: postgres.url };
  parameterStore = createServer((_, response) => {
    response.end(JSON.stringify({ Parameter: { Value: JSON.stringify(settings) } }));
  }).listen(0);
  await once(parameterStore, 'listening');
  const { port } = parameterStore.address() as AddressInfo;

  for (const [name, value] of Object.entries({
    AWS_REGION: 'eu-west-1',
    AWS_ACCESS_KEY_ID: 'test',
    AWS_SECRET_ACCESS_KEY: 'test',
    AWS_ENDPOINT_URL_SSM: `http://localhost:${port}`,
    CONFIG_PARAMETER: '/openazan/config',
  })) {
    vi.stubEnv(name, value);
  }
  vi.stubGlobal(
    'fetch',
    vi.fn((...request: Parameters<typeof fetch>) =>
      Promise.resolve(pretendAmazon(...request)),
    ),
  );
  vi.spyOn(console, 'log').mockReturnValue();
  // Time runs as normal, but the test can skip ahead.
  vi.useFakeTimers({
    toFake: ['Date', 'setTimeout', 'clearTimeout'],
    shouldAdvanceTime: true,
  });

  const config = readServiceConfig(settings);
  skillId = config.alexa.skillId;
  service = composeService(config);
});

afterAll(async () => {
  vi.useRealTimers();
  await service.close();
  await postgres.stop();
  parameterStore.close();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function skillRequest(request: object): RequestEnvelope {
  return {
    version: '1.0',
    context: {
      System: {
        application: { applicationId: skillId },
        user: { userId: 'u', accessToken: ACCOUNT_TOKEN },
        device: { deviceId: SPEAKER, supportedInterfaces: { AudioPlayer: {} } },
        apiEndpoint: '',
      },
    },
    request: { requestId: 'r', timestamp: '', locale: 'en-GB', ...request },
  } as unknown as RequestEnvelope;
}

/** What the website and the admin panel have done by the time Alexa comes into it. */
async function signUpListener() {
  const { accounts, accountTokens, ports } = service;
  const now = new Date();
  await ports.policies.publish({ standard: TIMING, countries: {} }, now);
  await ports.recordings.publish(
    { kind: 'standard', title: 'Azan', fileKey: 'azan.mp3' },
    now,
  );
  const listener = await accounts.signUp({
    accountHash: 'hash',
    email: 'a@example.com',
    locale: 'en',
  });
  await accounts.change(listener.id, { city: LONDON });
  await accountTokens.saveToken({
    listenerId: listener.id,
    accessToken: ACCOUNT_TOKEN,
    refreshToken: 'refresh',
    expiresAt: secondsAfter(now, 3600),
  });
  return listener;
}

it('takes one azan from linking Alexa to proof that it played', async () => {
  const { handler: smartHome } = await import('../src/entrypoints/smart-home.ts');
  const { handler: planner } = await import('../src/entrypoints/planner.ts');
  const { handler: sender } = await import('../src/entrypoints/sender.ts');
  const { handler: skill } = await import('../src/entrypoints/skill.ts');
  const { id: listenerId } = await signUpListener();
  const { plays } = service.ports;

  // The listener turns the skill on, which plans their azans.
  await smartHome({
    directive: {
      header: { namespace: 'Alexa.Authorization', name: 'AcceptGrant' },
      payload: { grant: { code: 'code' }, grantee: { token: ACCOUNT_TOKEN } },
    },
  });
  await planner(undefined);
  const now = new Date();
  const planned = await plays.listBetween(listenerId, now, secondsAfter(now, 3 * 86_400));
  expect(planned.length).toBeGreaterThanOrEqual(10);

  // The first prayer comes round.
  const { id, ...rest } = planned[0]!;
  const play: Play = {
    ...rest,
    id: { ...id, slot: `${id.slot}-now` },
    dueAt: secondsAfter(new Date(), 0.5),
  };
  await plays.add(play);
  const run = sender(undefined);
  await vi.waitFor(() => {
    expect(sensorEvents).toHaveLength(1);
  });

  // The routine opens the skill, which streams the recording and reports back.
  const { response } = (await skill(skillRequest({ type: 'LaunchRequest' }))) as {
    response: { directives: { audioItem: { stream: { url: string; token: string } } }[] };
  };
  const { url, token } = response.directives[0]!.audioItem.stream;
  expect(url).toMatch(
    /^http:\/\/localhost:9000\/recordings\/azan\.mp3\?.*X-Amz-Signature=/,
  );
  await skill(skillRequest({ type: 'AudioPlayer.PlaybackStarted', token }));

  expect(await plays.find(play.id)).toMatchObject({
    openedAt: { [SPEAKER]: expect.any(Date) },
    startedAt: { [SPEAKER]: expect.any(Date) },
  });

  // Half a minute later the sensor goes back to rest.
  await vi.advanceTimersByTimeAsync(30_000);
  await run;
  expect(sensorEvents).toHaveLength(2);
});
