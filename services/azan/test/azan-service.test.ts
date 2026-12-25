import { once } from 'node:events';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { parseEnv } from 'node:util';
import { serve, type ServerType } from '@hono/node-server';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { startPostgresServer } from '@openazan/adapters/testing';
import { composeService, type Service } from '@openazan/composition';
import { readServiceConfig, type ServiceConfig } from '@openazan/config';
import type { Play } from '@openazan/core';
import { LONDON, secondsAfter, TIMING } from '@openazan/core/testing';
import { createServer } from '../src/server.ts';
import { loadGateway, type Gateway } from './support/gateway.ts';

const SPEAKER = 'amzn1.ask.device.KITCHEN';
const ACCOUNT_TOKEN = 'account-token';
const RECORDING = 'a1b2c3.mp3';
const EXAMPLE = parseEnv(
  readFileSync(new URL('../../../.env.example', import.meta.url), 'utf8'),
);

let postgres: Awaited<ReturnType<typeof startPostgresServer>>;
let server: ServerType;
let config: ServiceConfig;
let service: Service;
let askThroughGateway: Gateway;
const sensorEvents: unknown[] = [];

/** Amazon's side: credentials for the listener, and the event gateway. */
function pretendAmazon(url: string, init?: RequestInit): Response | undefined {
  if (url.endsWith('/auth/o2/token')) {
    return Response.json({ access_token: 'a', refresh_token: 'r', expires_in: 3600 });
  }
  if (url.endsWith('/v3/events')) {
    sensorEvents.push(JSON.parse(init!.body as string));
    return new Response(null, { status: 202 });
  }
  return undefined;
}

beforeAll(async () => {
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', async (...[url, init]: Parameters<typeof fetch>) => {
    const answer = typeof url === 'string' ? pretendAmazon(url, init) : undefined;
    return answer ?? (await realFetch(url, init));
  });
  vi.spyOn(console, 'log').mockReturnValue();

  postgres = await startPostgresServer();
  const recordingsFolder = mkdtempSync(`${tmpdir()}/openazan-`);
  writeFileSync(`${recordingsFolder}/${RECORDING}`, 'the azan');
  config = {
    ...readServiceConfig({ ...EXAMPLE, DATABASE_URL: postgres.url }),
    recordingsFolder,
  };
  service = composeService(config);

  server = serve({ fetch: createServer(service, config).fetch, port: 0 });
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  askThroughGateway = loadGateway({
    AZAN_SERVICE_URL: `http://localhost:${port}`,
    GATEWAY_SECRET: config.gatewaySecret,
    AWS_REGION: 'eu-west-1',
  });
});

afterAll(async () => {
  server.close();
  await service.close();
  await postgres.stop();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function skillRequest(request: object): object {
  return {
    version: '1.0',
    context: {
      System: {
        application: { applicationId: config.alexa.skillId },
        user: { userId: 'u', accessToken: ACCOUNT_TOKEN },
        device: { deviceId: SPEAKER, supportedInterfaces: { AudioPlayer: {} } },
        apiEndpoint: '',
      },
    },
    request: { requestId: 'r', timestamp: '', locale: 'en-GB', ...request },
  };
}

/** What the website and the admin panel have done by the time Alexa comes into it. */
async function signUpListener() {
  const { accounts, accountTokens, ports } = service;
  const now = new Date();
  await ports.policies.publish({ standard: TIMING, countries: {} }, now);
  await ports.recordings.publish(
    { kind: 'standard', title: 'Azan', fileKey: RECORDING },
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
  const { id: listenerId } = await signUpListener();
  const { plays } = service.ports;

  // The listener turns the skill on, which plans their azans.
  await askThroughGateway({
    directive: {
      header: { namespace: 'Alexa.Authorization', name: 'AcceptGrant' },
      payload: { grant: { code: 'code' }, grantee: { token: ACCOUNT_TOKEN } },
    },
  });
  const now = new Date();
  const planned = await plays.listBetween(listenerId, now, secondsAfter(now, 3 * 86_400));
  expect(planned.length).toBeGreaterThanOrEqual(10);

  // The first prayer comes round.
  const { id, ...rest } = planned[0]!;
  const play: Play = { ...rest, id: { ...id, slot: `${id.slot}-now` }, dueAt: now };
  await plays.add(play);
  service.runDueAzans.run().catch(() => undefined);
  await vi.waitFor(() => {
    expect(sensorEvents).toHaveLength(1);
  });

  // The routine opens the skill, which streams the recording and reports back.
  const { response } = (await askThroughGateway(
    skillRequest({ type: 'LaunchRequest' }),
  )) as {
    response: { directives: { audioItem: { stream: { url: string; token: string } } }[] };
  };
  const { url, token } = response.directives[0]!.audioItem.stream;
  expect(url).toBe(`${config.azanServiceUrl}/recordings/${RECORDING}`);
  await askThroughGateway(skillRequest({ type: 'AudioPlayer.PlaybackStarted', token }));

  expect(await plays.find(play.id)).toMatchObject({
    openedAt: { [SPEAKER]: expect.any(Date) },
    startedAt: { [SPEAKER]: expect.any(Date) },
  });
});

it('hands out a recording in the pieces an Echo asks for, and no other file', async () => {
  const app = createServer(service, config);

  const piece = await app.request(`/recordings/${RECORDING}`, {
    headers: { range: 'bytes=4-7' },
  });
  expect(piece.status).toBe(206);
  expect(piece.headers.get('content-type')).toBe('audio/mpeg');
  expect(await piece.text()).toBe('azan');

  for (const path of ['/recordings/../../.env', '/recordings/%2e%2e%2f.env']) {
    expect((await app.request(path)).status).toBe(404);
  }
});

it('answers nobody but our own gateway', async () => {
  const ask = (headers: Record<string, string>) =>
    createServer(service, config).request('/alexa', { method: 'POST', headers });

  expect((await ask({})).status).toBe(401);
  expect((await ask({ authorization: 'Bearer a-guess' })).status).toBe(401);
});

it('gets through to Alexa although the azan service is just restarting', async () => {
  const send = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(new TypeError('fetch failed'))
    .mockResolvedValueOnce(new Response('Bad Gateway', { status: 502 }))
    .mockResolvedValue(Response.json({ is: 'back' }));
  const ask = loadGateway({}, send);

  await expect(ask({})).resolves.toEqual({ is: 'back' });
});
