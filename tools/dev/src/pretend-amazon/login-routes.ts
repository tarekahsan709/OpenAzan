import { Hono } from 'hono';
import type { PretendAccounts } from './accounts.ts';
import { consentPage } from './pages.ts';
import { customerOf, readForm } from './requests.ts';

/** Login with Amazon: the page where people agree, and the tokens that follow. */
export function loginRoutes(accounts: PretendAccounts): Hono {
  const app = new Hono();

  app.get('/ap/oa', (context) => context.html(consentPage(context.req.query())));

  app.post('/ap/oa', async (context) => {
    const {
      redirect_uri: redirectUri = '',
      state = '',
      answer,
      email = '',
    } = await readForm(context);
    const back = new URL(redirectUri);
    back.searchParams.set('state', state);
    if (answer === 'allow') {
      const customer = accounts.customerWith(email);
      back.searchParams.set('code', accounts.issueCode(customer, redirectUri));
    } else {
      back.searchParams.set('error', 'access_denied');
    }
    return context.redirect(back.href);
  });

  app.post('/auth/o2/token', async (context) => {
    const form = await readForm(context);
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
    const customer = customerOf(context, accounts);
    if (!customer) return context.json({ error: 'invalid_token' }, 401);
    return context.json({ user_id: customer.userId, email: customer.email });
  });

  return app;
}
