import type { Listener, Locale, MissedAzan } from '@openazan/core';
import type { Prayer } from '@openazan/times';

export interface Email {
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}

interface Words {
  readonly prayers: Readonly<Record<Prayer, string>>;
  readonly unnamedSpeaker: string;
  subject(prayer: string): string;
  body(prayer: string, time: string, city: string, speakers: string): readonly string[];
  readonly button: string;
  readonly footer: string;
}

const WORDS: Readonly<Record<Locale, Words>> = {
  en: {
    prayers: {
      fajr: 'Fajr',
      dhuhr: 'Dhuhr',
      asr: 'Asr',
      maghrib: 'Maghrib',
      isha: 'Isha',
    },
    unnamedSpeaker: 'Your speaker',
    subject: (prayer) => `Your ${prayer} azan didn't play`,
    body: (prayer, time, city, speakers) => [
      `The ${prayer} azan at ${time} in ${city} didn't play on: ${speakers}.`,
      'Check that the speaker is plugged in and online, then play a test.',
      "We won't email you again about this until the speaker has played and gone silent once more.",
    ],
    button: 'Play a test',
    footer: 'You can turn these emails off in your OpenAzan settings.',
  },
  ar: {
    prayers: {
      fajr: 'الفجر',
      dhuhr: 'الظهر',
      asr: 'العصر',
      maghrib: 'المغرب',
      isha: 'العشاء',
    },
    unnamedSpeaker: 'مكبّر الصوت',
    subject: (prayer) => `لم يُرفع أذان ${prayer}`,
    body: (prayer, time, city, speakers) => [
      `لم يُرفع أذان ${prayer} عند الساعة ${time} في ${city} على: ${speakers}.`,
      'تأكّد من أن الجهاز موصول بالكهرباء ومتصل بالإنترنت، ثم شغّل اختبارًا.',
      'لن نراسلك بشأن هذا العطل مرة أخرى حتى يعمل الجهاز ثم يصمت من جديد.',
    ],
    button: 'تشغيل اختبار',
    footer: 'يمكنك إيقاف هذه الرسائل من إعدادات OpenAzan.',
  },
};

export function missedAzanEmail(
  { locale }: Listener,
  { play, city, speakers }: MissedAzan,
  appUrl: string,
): Email {
  const words = WORDS[locale];
  const prayer = words.prayers[play.prayer ?? 'dhuhr'];
  const time = new Intl.DateTimeFormat(locale, {
    timeZone: city.timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(play.dueAt);
  const names = new Intl.ListFormat(locale).format(
    speakers.map(({ name }) => name ?? words.unnamedSpeaker),
  );

  const paragraphs = words.body(prayer, time, city.name, names);
  const link = `${appUrl}/${locale}/home`;
  return {
    subject: words.subject(prayer),
    text: [...paragraphs, `${words.button}: ${link}`, words.footer].join('\n\n'),
    html: layout(locale, paragraphs, { label: words.button, link }, words.footer),
  };
}

function layout(
  locale: Locale,
  paragraphs: readonly string[],
  button: { label: string; link: string },
  footer: string,
): string {
  const body = paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join('\n');
  return `<!doctype html>
<html lang="${locale}" dir="${locale === 'ar' ? 'rtl' : 'ltr'}">
<body style="margin:0;padding:32px 16px;background:#f3f1ea;color:#17231f;font:16px/1.6 system-ui,sans-serif">
<div style="max-width:520px;margin:auto;padding:32px;background:#fff;border-radius:16px">
${body}
<p><a href="${escapeHtml(button.link)}" style="display:inline-block;padding:12px 20px;border-radius:999px;background:#0e5a4a;color:#fff;text-decoration:none;font-weight:600">${escapeHtml(button.label)}</a></p>
<p style="color:#5b6b65;font-size:14px">${escapeHtml(footer)}</p>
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
