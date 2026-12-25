import { config } from '@/server/website.ts';

export interface AdminEmail {
  readonly subject: string;
  readonly html: string;
}

export function invitationEmail(name: string, token: string): AdminEmail {
  return {
    subject: 'You’re invited to manage OpenAzan',
    html: layout(
      [
        `Hello ${name},`,
        'You’ve been invited to help manage OpenAzan. Choose a password, then connect an authenticator app on your phone.',
      ],
      { label: 'Choose a password', token },
      'The link works for three days. If you didn’t expect this email, you can ignore it.',
    ),
  };
}

export function resetPasswordEmail(token: string): AdminEmail {
  return {
    subject: 'Choose a new OpenAzan password',
    html: layout(
      ['Someone asked to reset the password of your OpenAzan admin account.'],
      { label: 'Choose a new password', token },
      'The link works for an hour. If this wasn’t you, you can ignore this email and keep your password.',
    ),
  };
}

function layout(
  paragraphs: readonly string[],
  { label, token }: { label: string; token: string },
  footer: string,
): string {
  const link = `${config.appUrl}/admin/reset/${encodeURIComponent(token)}`;
  return `<!doctype html>
<html lang="en">
<body style="margin:0;padding:32px 16px;background:#eef3fa;color:#14204a;font:16px/1.6 system-ui,sans-serif">
<div style="max-width:520px;margin:auto;padding:32px;background:#fff">
${paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join('\n')}
<p><a href="${link}" style="display:inline-block;padding:12px 20px;background:#2340a8;color:#fff;text-decoration:none;font-weight:600">${label}</a></p>
<p style="color:#4d5a85;font-size:14px">${escapeHtml(footer)}</p>
</div>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
