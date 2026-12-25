import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { composeService, type Service } from '@openazan/composition';
import { readWebsiteConfig, type WebsiteConfig } from '@openazan/config';
import { startClock } from './clock.ts';
import { startMailbox } from './mailbox.ts';
import { startPostgres } from './postgres.ts';
import { createPretendAmazon } from './pretend-amazon/create-pretend-amazon.ts';
import { createPretendCities } from './pretend-cities.ts';
import { startStorage } from './storage.ts';

interface Running {
  stop(): unknown;
}

const root = fileURLToPath(new URL('../../../', import.meta.url));
const dataFolder = process.env.DEV_DATA_FOLDER ?? `${root}.dev`;
const mailboxPort = 1080;

/** Everything that has started so far, in order. */
const running: Running[] = [];
let isStopping = false;

/**
 * `pnpm dev` runs this. It starts everything the app needs, then the website itself.
 * Pass `start` to serve the production build instead, as the browser tests do.
 */
async function start(websiteCommand: 'dev' | 'start'): Promise<void> {
  const config = readWebsiteConfig(process.env);
  if (!config.pretendServicesUrl) {
    throw new Error('Set PRETEND_SERVICES_URL in .env, as .env.example does');
  }

  await mkdir(dataFolder, { recursive: true });
  running.push(await startPostgres(config.databaseUrl, dataFolder));
  running.push(startStorage(config.storage.endpoint, dataFolder));
  running.push(startMailbox(config.email.smtpUrl, mailboxPort));
  await runToEnd('pnpm', ['db:migrate']);

  const service = composeService(config);
  running.push({ stop: service.close });
  running.push(startPretendServices(config.pretendServicesUrl, service, config));
  running.push(startClock(service));

  const website = spawn('pnpm', ['--filter', '@openazan/web', 'run', websiteCommand], {
    cwd: root,
    stdio: 'inherit',
  });
  website.once('exit', () => void stopEverything());
  running.push({ stop: () => website.kill() });

  console.log(`
  Website         ${config.appUrl}
  Admin panel     ${config.appUrl}/admin
  Emails          http://localhost:${mailboxPort}
  Pretend Echos   ${config.pretendServicesUrl}
`);
}

function startPretendServices(
  url: string,
  service: Service,
  config: WebsiteConfig,
): Running {
  const app = new Hono()
    .route('/', createPretendAmazon(service, config))
    .route('/', createPretendCities());
  const server = serve({
    fetch: app.fetch,
    hostname: 'localhost',
    port: Number(new URL(url).port),
  });
  return { stop: () => server.close() };
}

/** Stops the last thing first, because each may still need what started before it. */
async function stopEverything(exitCode = 0): Promise<void> {
  if (isStopping) return;
  isStopping = true;
  for (const item of running.reverse()) await item.stop();
  process.exit(exitCode);
}

function runToEnd(command: string, parameters: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    spawn(command, parameters, { cwd: root, stdio: 'inherit' }).once('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${parameters.join(' ')} failed`));
    });
  });
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void stopEverything());
}
start(process.argv[2] === 'start' ? 'start' : 'dev').catch((error: unknown) => {
  console.error(error);
  void stopEverything(1);
});
