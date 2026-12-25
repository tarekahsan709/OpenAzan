import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { html, raw } from 'hono/html';
import { simpleParser } from 'mailparser';
import { SMTPServer } from 'smtp-server';

export interface ReceivedEmail {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}

const MAX_EMAILS = 50;

/** Accepts every email the app sends and shows it on a page, instead of delivering it. */
export function startMailbox(smtpUrl: string, pagePort: number) {
  const emails: ReceivedEmail[] = [];

  const smtp = new SMTPServer({
    authOptional: true,
    disabledCommands: ['STARTTLS'],
    onData(stream, _session, callback) {
      simpleParser(stream)
        .then(({ to, subject, text, html: body }) => {
          emails.unshift({
            to: [to]
              .flat()
              .map((address) => address?.text)
              .join(', '),
            subject: subject ?? '',
            text: text ?? '',
            html: typeof body === 'string' ? body : '',
          });
          emails.splice(MAX_EMAILS);
          callback();
        })
        .catch((error: unknown) => {
          callback(error as Error);
        });
    },
  });
  smtp.listen(Number(new URL(smtpUrl).port), 'localhost');

  const app = new Hono();
  app.get('/emails.json', (context) => context.json(emails));
  app.get('/', (context) =>
    context.html(
      html`<!doctype html>
        <title>Mailbox</title>
        <meta name="viewport" content="width=device-width" />
        <body style="max-width: 640px; margin: 2rem auto; font-family: system-ui">
          <h1>Emails the app has sent</h1>
          ${emails.length === 0 ? html`<p>None yet.</p>` : ''}
          ${emails.map(
            ({ to, subject, html: body, text }) => html`
              <details>
                <summary>${subject} (to ${to})</summary>
                ${body ? raw(body) : html`<pre>${text}</pre>`}
              </details>
            `,
          )}
        </body>`,
    ),
  );
  const page = serve({ fetch: app.fetch, hostname: 'localhost', port: pagePort });

  return {
    stop() {
      smtp.close();
      page.close();
    },
  };
}
