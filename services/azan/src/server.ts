import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { bearerAuth } from 'hono/bearer-auth';
import { bodyLimit } from 'hono/body-limit';
import type { Service } from '@openazan/composition';
import type { ServiceConfig } from '@openazan/config';
import { answerAlexa } from './answer-alexa.ts';

const MAX_REQUEST_BYTES = 256 * 1024;

/** What the azan service answers: Alexa, and the Echos that fetch a recording. */
export function createServer(service: Service, config: ServiceConfig): Hono {
  const app = new Hono();

  /** Only says that we are up. The website's /api/health says whether azans are playing. */
  app.get('/health', (context) => context.text('ok'));

  app.get(
    '/recordings/:file{[\\w-]+\\.mp3}',
    serveStatic({
      root: config.recordingsFolder,
      rewriteRequestPath: (path) => path.replace('/recordings', ''),
    }),
  );

  app.post(
    '/alexa',
    bearerAuth({ token: config.gatewaySecret }),
    bodyLimit({ maxSize: MAX_REQUEST_BYTES }),
    async (context) =>
      context.json(await answerAlexa(service, config, await context.req.json())),
  );

  app.onError((error, context) => {
    if ('getResponse' in error) return error.getResponse();
    service.ports.logger.error('A request failed', error);
    return context.text('Something went wrong', 500);
  });
  return app;
}
