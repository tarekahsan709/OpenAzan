import type { Locale } from '@openazan/core';

export interface Email {
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}

export interface EmailContent {
  readonly locale: Locale;
  readonly subject: string;
  readonly paragraphs: readonly string[];
  /** The one thing to do. */
  readonly button: { readonly label: string; readonly link: string };
  readonly footer: string;
}

/** Every email we send looks like this. Mail programs only understand inline styles. */
export function createEmail(content: EmailContent): Email {
  const { subject, paragraphs, button, footer } = content;
  return {
    subject,
    text: [...paragraphs, `${button.label}: ${button.link}`, footer].join('\n\n'),
    html: toHtml(content),
  };
}

function toHtml({ locale, paragraphs, button, footer }: EmailContent): string {
  const body = paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join('\n');
  return `<!doctype html>
<html lang="${locale}" dir="${locale === 'ar' ? 'rtl' : 'ltr'}">
<body style="margin:0;padding:32px 16px;background:#f5f8fd;color:#14204a;font:16px/1.6 system-ui,sans-serif">
<div style="max-width:520px;margin:auto;padding:32px;background:#fff">
${body}
<p><a href="${escapeHtml(button.link)}" style="display:inline-block;padding:12px 20px;background:#2340a8;color:#fff;text-decoration:none;font-weight:600">${escapeHtml(button.label)}</a></p>
<p style="color:#4a5780;font-size:14px">${escapeHtml(footer)}</p>
</div>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
