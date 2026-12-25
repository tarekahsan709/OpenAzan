import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { RequestEnvelope } from 'ask-sdk-model';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { DynamoHomeRepository } from '../../src/adapters/dynamodb/dynamo-home-repository.ts';
import { DynamoPlayRepository } from '../../src/adapters/dynamodb/dynamo-play-repository.ts';
import type { Play } from '../../src/domain/play.ts';
import { startDynamo } from '../support/dynamo.ts';
import { LONDON, TIMING } from '../support/fixtures.ts';

const SKILL_ID = 'amzn1.ask.skill.test';
const SPEAKER = 'amzn1.ask.device.KITCHEN';

let dynamo: Awaited<ReturnType<typeof startDynamo>>;
let secrets: Server;
const sensorEvents: unknown[] = [];

/** Amazon's side: who the listener is, their credentials, and the event gateway. */
function pretendAmazon(input: string | URL | Request, init?: RequestInit) {
  const url = input instanceof Request ? input.url : String(input);
  if (url.endsWith('/user/profile')) return Response.json({ user_id: 'amzn1.account.X' });
  if (url.endsWith('/auth/o2/token')) {
    return Response.json({ access_token: 'a', refresh_token: 'r', expires_in: 3600 });
  }
  if (url === 'https://api.eu.amazonalexa.com/v3/events') {
    sensorEvents.push(JSON.parse(init!.body as string));
    return new Response(null, { status: 202 });
  }
  throw new Error(`Unexpected request to ${url}`);
}

beforeAll(async () => {
  // Time runs as normal, but the test can skip ahead.
  vi.useFakeTimers({
    toFake: ['Date', 'setTimeout', 'clearTimeout'],
    shouldAdvanceTime: true,
  });
  dynamo = await startDynamo();
  secrets = createServer((_, response) => {
    response.end(JSON.stringify({ Parameter: { Value: 'secret' } }));
  }).listen(0);
  await once(secrets, 'listening');

  vi.stubGlobal(
    'fetch',
    vi.fn((...request: Parameters<typeof fetch>) =>
      Promise.resolve(pretendAmazon(...request)),
    ),
  );
  const environment = {
    AWS_REGION: 'eu-west-1',
    AWS_ACCESS_KEY_ID: 'test',
    AWS_SECRET_ACCESS_KEY: 'test',
    AWS_ENDPOINT_URL_DYNAMODB: dynamo.endpoint,
    AWS_ENDPOINT_URL_SSM: `http://localhost:${(secrets.address() as AddressInfo).port}`,
    HOMES_TABLE: 'homes',
    PLAYS_TABLE: 'plays',
    RECORDINGS_BUCKET: 'recordings',
    CLIENT_SECRET_PARAMETER: '/secret',
    SETTINGS: JSON.stringify({
      skillId: SKILL_ID,
      alexaClientId: 'amzn1.application-oa2-client.test',
      region: 'eu-west-1',
      place: LONDON,
      timing: TIMING,
    }),
  };
  for (const [name, value] of Object.entries(environment)) vi.stubEnv(name, value);
  vi.spyOn(console, 'log').mockReturnValue();
});
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  dynamo.stop();
  secrets.close();
});

function skillRequest(request: object): RequestEnvelope {
  return {
    version: '1.0',
    context: {
      System: {
        application: { applicationId: SKILL_ID },
        user: { userId: 'u', accessToken: 'account-token' },
        device: { deviceId: SPEAKER, supportedInterfaces: { AudioPlayer: {} } },
        apiEndpoint: '',
      },
    },
    request: { requestId: 'r', timestamp: '', locale: 'en-GB', ...request },
  } as unknown as RequestEnvelope;
}

it('takes one azan from linking a home to proof that it played', async () => {
  const { handler: smartHome } =
    await import('../../src/entrypoints/smart-home/index.ts');
  const { handler: planner } = await import('../../src/entrypoints/planner.ts');
  const { handler: sender } = await import('../../src/entrypoints/sender.ts');
  const { handler: skill } = await import('../../src/entrypoints/skill/index.ts');
  const homes = new DynamoHomeRepository(dynamo.client, 'homes');
  const plays = new DynamoPlayRepository(dynamo.client, 'plays');

  // The listener turns the skill on, which plans their azans.
  await smartHome({
    directive: {
      header: { namespace: 'Alexa.Authorization', name: 'AcceptGrant' },
      payload: { grant: { code: 'code' }, grantee: { token: 'account-token' } },
    },
  });
  await planner();
  const [home] = await homes.list();
  const planned = await plays.listFrom(home!.id, '2000-01-01');
  expect(planned.length).toBeGreaterThanOrEqual(10);

  // The first prayer comes round.
  const play: Play = { ...planned[0]!, dueAt: new Date(Date.now() + 200) };
  await plays.plan(play);
  const run = sender();
  await vi.waitFor(() => {
    expect(sensorEvents).toHaveLength(1);
  });

  // The routine opens the skill, which streams the recording and reports back.
  const { response } = await skill(skillRequest({ type: 'LaunchRequest' }));
  const [directive] = response.directives as {
    audioItem: { stream: { url: string; token: string } };
  }[];
  const { url, token } = directive!.audioItem.stream;
  expect(url).toMatch(/^https:\/\/recordings\.s3\.eu-west-1\.amazonaws\.com\/\w+\.mp3\?/);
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
