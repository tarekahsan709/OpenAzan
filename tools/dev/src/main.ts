import { mkdir } from 'node:fs/promises';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { readServiceConfig, readWebsiteConfig } from '@openazan/config';
import { startMailbox } from './mailbox.ts';
import { startPostgres } from './postgres.ts';
import { createPretendAmazon } from './pretend-amazon/create-pretend-amazon.ts';
import { createPretendCities } from './pretend-cities.ts';
import { ROOT, runScript, startScript } from './processes.ts';

const MAILBOX_PORT = 1080;

const dataFolder = process.env.DEV_DATA_FOLDER ?? `${ROOT}.dev`;
const recordingsFolder = `${dataFolder}/recordings`;

/** Everything that has started so far, in order. */
const running: { stop(): unknown }[] = [];
let isStopping = false;

/**
 * `pnpm dev` runs this. It starts everything OpenAzan needs, then the azan service and the
 * website. Pass `start` to serve the production build, as the browser tests do.
 */
async function start(script: 'dev' | 'start'): Promise<void> {
  const website = readWebsiteConfig(process.env);
  if (!website.pretendServicesUrl) {
    throw new Error('Set PRETEND_SERVICES_URL in .env, as .env.example does');
  }

  await mkdir(recordingsFolder, { recursive: true });
  running.push(await startPostgres(website.databaseUrl, dataFolder));
  running.push(startMailbox(website.email.smtpUrl, MAILBOX_PORT));
  running.push(startPretendServices(website.pretendServicesUrl));
  await runScript('db:migrate');
  startOpenAzan(script, new URL(website.azanServiceUrl).port);

  console.log(`
  Website         ${website.appUrl}
  Admin panel     ${website.appUrl}/admin
  Emails          http://localhost:${MAILBOX_PORT}
  Pretend Echos   ${website.pretendServicesUrl}
`);
}

function startPretendServices(url: string) {
  const app = new Hono()
    .route(
      '/',
      createPretendAmazon({
        ...readWebsiteConfig(process.env),
        ...readServiceConfig(process.env),
      }),
    )
    .route('/', createPretendCities());
  const port = Number(new URL(url).port);
  const server = serve({ fetch: app.fetch, hostname: 'localhost', port });
  return { stop: () => server.close() };
}

function startOpenAzan(script: 'dev' | 'start', servicePort: string): void {
  const settings = { RECORDINGS_FOLDER: recordingsFolder };
  const onExit = () => void stopEverything();
  const forService = { ...settings, HOST: 'localhost', PORT: servicePort };
  running.push(startScript('@openazan/azan-service', script, forService, onExit));
  running.push(startScript('@openazan/web', script, settings, onExit));
}

/** Stops the last thing first, because each may still need what started before it. */
async function stopEverything(exitCode = 0): Promise<void> {
  if (isStopping) return;
  isStopping = true;
  for (const item of running.reverse()) await item.stop();
  process.exit(exitCode);
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void stopEverything());
}
start(process.argv[2] === 'start' ? 'start' : 'dev').catch((error: unknown) => {
  console.error(error);
  void stopEverything(1);
});
