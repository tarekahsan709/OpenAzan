import { Hono } from 'hono';
import type { ServiceConfig, WebsiteConfig } from '@openazan/config';
import { PretendAccounts } from './accounts.ts';
import { alexaRoutes } from './alexa-routes.ts';
import { homeRoutes } from './home-routes.ts';
import { loginRoutes } from './login-routes.ts';
import { PretendAlexa } from './pretend-alexa.ts';

/**
 * Acts out every Amazon service the app talks to, on one address. The app can't tell the
 * difference, so the whole journey works without an Amazon account or an Echo.
 */
export function createPretendAmazon(config: WebsiteConfig & ServiceConfig): Hono {
  const accounts = new PretendAccounts();
  const alexa = new PretendAlexa(config, accounts);

  const app = new Hono();
  app.route('/', loginRoutes(accounts));
  app.route('/', alexaRoutes(accounts, alexa));
  app.route('/', homeRoutes(accounts));
  app.onError((error, context) => {
    console.error('The pretend Amazon failed', error);
    return context.json({ message: error.message }, 500);
  });
  return app;
}
