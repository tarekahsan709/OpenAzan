import { Hono } from 'hono';
import type { Service } from '@openazan/composition';
import type { WebsiteConfig } from '@openazan/config';
import { z } from 'zod';
import { PretendAccounts } from './accounts.ts';
import { consentPage, homesPage } from './pages.ts';
import { PretendAlexa } from './pretend-alexa.ts';

const enablementRequest = z.object({
  accountLinkRequest: z.object({ authCode: z.string(), redirectUri: z.string() }),
});
const sensorEvent = z.object({
  event: z.object({
    endpoint: z.object({ scope: z.object({ token: z.string() }) }),
    payload: z.object({
      change: z.object({ properties: z.array(z.object({ value: z.string() })) }),
    }),
  }),
});

/**
 * Acts out every Amazon service the app talks to, on one address. The app can't tell the
 * difference, so the whole journey works without an Amazon account or an Echo.
 */
export function createPretendAmazon(service: Service, config: WebsiteConfig): Hono {
  const accounts = new PretendAccounts();
  const alexa = new PretendAlexa(service, config, accounts);
  const app = new Hono();

  // Login with Amazon
  app.get('/ap/oa', (context) => context.html(consentPage(context.req.query())));
  app.post('/ap/oa', async (context) => {
    const form = z.record(z.string(), z.string()).parse(await context.req.parseBody());
    const back = new URL(form.redirect_uri ?? '');
    back.searchParams.set('state', form.state ?? '');
    if (form.answer === 'allow') {
      const customer = accounts.customerWith(form.email ?? '');
      back.searchParams.set('code', accounts.issueCode(customer, form.redirect_uri));
    } else {
      back.searchParams.set('error', 'access_denied');
    }
    return context.redirect(back.href);
  });
  app.post('/auth/o2/token', async (context) => {
    const form = z.record(z.string(), z.string()).parse(await context.req.parseBody());
    const customer = form.refresh_token
      ? accounts.findByToken(form.refresh_token)
      : accounts.redeemCode(form.code ?? '', form.redirect_uri);
    if (!customer) return context.json({ error: 'invalid_grant' }, 400);
    return context.json({
      access_token: accounts.issueToken(customer),
      refresh_token: accounts.issueToken(customer),
      expires_in: 3600,
    });
  });
  app.get('/user/profile', (context) => {
    const customer = accounts.findByToken(bearer(context.req.header('authorization')));
    if (!customer) return context.json({ error: 'invalid_token' }, 401);
    return context.json({ user_id: customer.userId, email: customer.email });
  });

  // Alexa's own API
  app.post('/v1/users/~current/skills/:skillId/enablement', async (context) => {
    const customer = accounts.findByToken(bearer(context.req.header('authorization')));
    if (!customer) return context.json({ message: 'Unauthorized' }, 401);
    const { accountLinkRequest } = enablementRequest.parse(await context.req.json());
    await alexa.linkAccount(
      customer,
      accountLinkRequest.authCode,
      accountLinkRequest.redirectUri,
    );
    return context.json({ status: 'ENABLED', accountLink: { status: 'LINKED' } }, 201);
  });
  app.delete('/v1/users/~current/skills/:skillId/enablement', (context) => {
    const customer = accounts.findByToken(bearer(context.req.header('authorization')));
    if (!customer) return context.json({ message: 'Unauthorized' }, 401);
    alexa.unlinkAccount(customer);
    return context.body(null, 204);
  });
  app.post('/v3/events', async (context) => {
    const { event } = sensorEvent.parse(await context.req.json());
    const customer = accounts.findByToken(event.endpoint.scope.token);
    if (!customer) return context.json({ payload: { code: 'INVALID_TOKEN' } }, 401);
    alexa.onSensor(customer, event.payload.change.properties[0]?.value === 'DETECTED');
    return context.body(null, 202);
  });

  // For you, not for the app
  app.get('/', (context) => context.html(homesPage(accounts.customers)));
  app.post('/homes', async (context) => {
    const form = z.record(z.string(), z.string()).parse(await context.req.parseBody());
    const customer = accounts.customerWith(form.email ?? '');
    const echo = customer.echos.find(({ room }) => room === form.toggle);
    if (echo) echo.isPluggedIn = !echo.isPluggedIn;
    else customer.hasRoutine = !customer.hasRoutine;
    return context.redirect('/');
  });

  app.onError((error, context) => {
    console.error('The pretend Amazon failed', error);
    return context.json({ message: error.message }, 500);
  });

  return app;
}

function bearer(header = ''): string {
  return header.replace(/^Bearer /, '');
}
