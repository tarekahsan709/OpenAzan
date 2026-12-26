import { serve } from '@hono/node-server';
import { composeService } from '@openazan/composition';
import { readServiceConfig } from '@openazan/config';
import { startClock } from './clock.ts';
import { createServer } from './server.ts';

const { PORT = '4100', HOST = '0.0.0.0' } = process.env;

const config = readServiceConfig(process.env);
const service = composeService(config);
const { logger } = service.ports;

const clock = startClock(service);
const server = serve(
  { fetch: createServer(service, config).fetch, port: Number(PORT), hostname: HOST },
  ({ port }) => {
    logger.info('The azan service is running', { port });
  },
);

for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, stop);

/**
 * Lets Alexa's open requests finish, and leaves everything else to whoever starts next. Every
 * step of an azan is in the database, so a restart picks up where this one stopped.
 */
function stop(): void {
  clock.stop();
  server.close(() => process.exit(0));
}
