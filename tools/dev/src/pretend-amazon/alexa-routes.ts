import { Hono } from 'hono';
import { z } from 'zod';
import type { PretendAccounts } from './accounts.ts';
import type { PretendAlexa } from './pretend-alexa.ts';
import { customerOf } from './requests.ts';

const ENABLEMENT = '/v1/users/~current/skills/:skillId/enablement';

const enablementRequest = z.object({
  accountLinkRequest: z.object({ authCode: z.string(), redirectUri: z.string() }),
});
const sensorEvent = z.object({
  event: z.object({
    payload: z.object({
      change: z.object({ properties: z.array(z.object({ value: z.string() })) }),
    }),
  }),
});

/** Alexa's own API: turning the skill on and off, and hearing from the sensor. */
export function alexaRoutes(accounts: PretendAccounts, alexa: PretendAlexa): Hono {
  const app = new Hono();

  app.post(ENABLEMENT, async (context) => {
    const customer = customerOf(context, accounts);
    if (!customer) return context.json({ message: 'Unauthorized' }, 401);
    const { accountLinkRequest } = enablementRequest.parse(await context.req.json());
    const { authCode, redirectUri } = accountLinkRequest;
    await alexa.linkAccount(customer, authCode, redirectUri);
    return context.json({ status: 'ENABLED', accountLink: { status: 'LINKED' } }, 201);
  });

  app.delete(ENABLEMENT, (context) => {
    const customer = customerOf(context, accounts);
    if (!customer) return context.json({ message: 'Unauthorized' }, 401);
    alexa.unlinkAccount(customer);
    return context.body(null, 204);
  });

  app.post('/v3/events', async (context) => {
    const customer = customerOf(context, accounts);
    if (!customer) return context.json({ payload: { code: 'INVALID_TOKEN' } }, 401);
    const { event } = sensorEvent.parse(await context.req.json());
    alexa.onSensor(customer, event.payload.change.properties[0]?.value === 'DETECTED');
    return context.body(null, 202);
  });

  return app;
}
