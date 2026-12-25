import { Hono } from 'hono';
import type { PretendAccounts } from './accounts.ts';
import { homesPage } from './pages.ts';
import { readForm } from './requests.ts';

/** For you, not for the app: a page where you can unplug an Echo or delete a routine. */
export function homeRoutes(accounts: PretendAccounts): Hono {
  const app = new Hono();

  app.get('/', (context) => context.html(homesPage(accounts.customers)));

  app.post('/homes', async (context) => {
    const { email = '', toggle } = await readForm(context);
    const customer = accounts.customerWith(email);
    const echo = customer.echos.find(({ room }) => room === toggle);
    if (echo) echo.isPluggedIn = !echo.isPluggedIn;
    else customer.hasRoutine = !customer.hasRoutine;
    return context.redirect('/');
  });

  return app;
}
