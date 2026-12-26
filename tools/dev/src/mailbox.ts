import type { Readable } from 'node:stream';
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
  const smtp = createSmtpServer((email) => {
    emails.unshift(email);
    emails.splice(MAX_EMAILS);
  });
  smtp.listen(Number(new URL(smtpUrl).port), 'localhost');

  const app = new Hono();
  app.get('/emails.json', (context) => context.json(emails));
  app.get('/', (context) => context.html(mailboxPage(emails)));
  const page = serve({ fetch: app.fetch, hostname: 'localhost', port: pagePort });

  return {
    stop() {
      smtp.close();
      page.close();
    },
  };
}

function createSmtpServer(onEmail: (email: ReceivedEmail) => void): SMTPServer {
  return new SMTPServer({
    authOptional: true,
    disabledCommands: ['STARTTLS'],
    onData(stream, _session, callback) {
      readEmail(stream).then(
        (email) => {
          onEmail(email);
          callback();
        },
        (error: unknown) => {
          callback(error as Error);
        },
      );
    },
  });
}

async function readEmail(stream: Readable): Promise<ReceivedEmail> {
  const { to, subject = '', text = '', html: body } = await simpleParser(stream);
  const recipients = [to].flat().map((address) => address?.text);
  return {
    to: recipients.join(', '),
    subject,
    text,
    html: typeof body === 'string' ? body : '',
  };
}

function mailboxPage(emails: readonly ReceivedEmail[]) {
  return html`<!doctype html>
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
    </body>`;
}
