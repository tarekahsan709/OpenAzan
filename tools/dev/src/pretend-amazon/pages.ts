import { html } from 'hono/html';
import type { PretendCustomer } from './accounts.ts';

const layout = (title: string, body: unknown) =>
  html`<!doctype html>
    <html lang="en">
      <title>${title}</title>
      <meta name="viewport" content="width=device-width" />
      <body
        style="max-width: 640px; margin: 2rem auto; font: 1rem system-ui; padding: 0 1rem"
      >
        ${body}
      </body>
    </html>`;

/** Stands in for Amazon's sign-in and consent page. */
export function consentPage(query: Readonly<Record<string, string | undefined>>) {
  return layout(
    'Pretend Amazon',
    html`<h1>Pretend Amazon</h1>
      <p>An app wants permission for: <code>${query.scope ?? ''}</code></p>
      <form method="post">
        ${Object.entries(query).map(
          ([name, value]) =>
            html`<input type="hidden" name="${name}" value="${value}" />`,
        )}
        <label>
          Sign in as
          <input name="email" type="email" value="listener@example.com" required />
        </label>
        <button name="answer" value="allow">Allow</button>
        <button name="answer" value="deny">Cancel</button>
      </form>`,
  );
}

/** A living room to play with: plug Echos in and out, and see what they played. */
export function homesPage(customers: readonly PretendCustomer[]) {
  return layout(
    'Pretend Echos',
    html`<h1>Pretend Echos</h1>
      ${customers.length === 0 ? html`<p>Sign in on the website first.</p>` : ''}
      ${customers.map(
        (customer) => html`
          <h2>${customer.email}</h2>
          <form method="post" action="/homes">
            <input type="hidden" name="email" value="${customer.email}" />
            <p>
              Routine ${customer.hasRoutine ? 'saved' : 'missing'}
              <button name="toggle" value="routine">Change</button>
            </p>
            ${customer.echos.map(
              ({ room, isPluggedIn }) => html`
                <p>
                  ${room}: ${isPluggedIn ? 'plugged in' : 'unplugged'}
                  <button name="toggle" value="${room}">Change</button>
                </p>
              `,
            )}
          </form>
          <ul>
            ${customer.history.map((line) => html`<li>${line}</li>`)}
          </ul>
        `,
      )}`,
  );
}
