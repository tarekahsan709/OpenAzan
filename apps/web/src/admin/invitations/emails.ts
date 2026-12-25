import { createEmail, type Email } from '@openazan/adapters/email';
import { config } from '@/server/website.ts';

export function invitationEmail(name: string, token: string): Email {
  return createEmail({
    locale: 'en',
    subject: 'You’re invited to manage OpenAzan',
    paragraphs: [
      `Hello ${name},`,
      'You’ve been invited to help manage OpenAzan. Choose a password, then connect an authenticator app on your phone.',
    ],
    button: { label: 'Choose a password', link: passwordLink(token) },
    footer:
      'The link works for three days. If you didn’t expect this email, you can ignore it.',
  });
}

export function resetPasswordEmail(token: string): Email {
  return createEmail({
    locale: 'en',
    subject: 'Choose a new OpenAzan password',
    paragraphs: ['Someone asked to reset the password of your OpenAzan admin account.'],
    button: { label: 'Choose a new password', link: passwordLink(token) },
    footer:
      'The link works for an hour. If this wasn’t you, you can ignore this email and keep your password.',
  });
}

function passwordLink(token: string): string {
  return `${config.appUrl}/admin/reset/${encodeURIComponent(token)}`;
}
