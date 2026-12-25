import type { Listener, Locale, MissedAzan } from '@openazan/core';
import type { Prayer } from '@openazan/times';
import { createEmail, type Email } from './layout.ts';

interface Words {
  readonly prayers: Readonly<Record<Prayer, string>>;
  readonly unnamedSpeaker: string;
  readonly turnOff: string;
  readonly missed: {
    readonly subject: (prayer: string) => string;
    readonly body: (
      prayer: string,
      time: string,
      city: string,
      speakers: string,
    ) => readonly string[];
    readonly button: string;
  };
  readonly disconnected: {
    readonly subject: string;
    readonly body: readonly string[];
    readonly button: string;
  };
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
    unnamedSpeaker: 'New Echo',
    turnOff: 'You can turn these emails off in your OpenAzan settings.',
    missed: {
      subject: (prayer) => `Your ${prayer} azan didn’t play`,
      body: (prayer, time, city, speakers) => [
        `The ${prayer} azan at ${time} in ${city} didn’t play on: ${speakers}.`,
        'Check that the speaker is plugged in and online, then play a test.',
        'We won’t email you again about this until the speaker has played and gone silent once more.',
      ],
      button: 'Play a test',
    },
    disconnected: {
      subject: 'The azan has stopped: Alexa is disconnected',
      body: [
        'Alexa no longer lets OpenAzan in, so no azan will play on your Echo.',
        'If you turned the skill off yourself, there is nothing to do. Otherwise, connect Alexa again, check that your routine is still there, and play a test.',
      ],
      button: 'Connect Alexa',
    },
  },
  ar: {
    prayers: {
      fajr: 'الفجر',
      dhuhr: 'الظهر',
      asr: 'العصر',
      maghrib: 'المغرب',
      isha: 'العشاء',
    },
    unnamedSpeaker: 'جهاز Echo جديد',
    turnOff: 'يمكنك إيقاف هذه الرسائل من إعدادات OpenAzan.',
    missed: {
      subject: (prayer) => `لم يُرفع أذان ${prayer}`,
      body: (prayer, time, city, speakers) => [
        `لم يُرفع أذان ${prayer} عند الساعة ${time} في ${city} على: ${speakers}.`,
        'تأكّد من أن الجهاز موصول بالكهرباء ومتصل بالإنترنت، ثم شغّل اختبارًا.',
        'لن نراسلك بشأن هذا العطل مرة أخرى حتى يعمل الجهاز ثم يصمت من جديد.',
      ],
      button: 'تشغيل اختبار',
    },
    disconnected: {
      subject: 'توقّف الأذان: أليكسا غير مرتبطة',
      body: [
        'لم تعد أليكسا تسمح لـ OpenAzan بالدخول، ولذلك لن يُرفع أي أذان على جهاز Echo.',
        'إن كنت أنت من أوقف المهارة فلا حاجة إلى فعل شيء. وإلا فاربط أليكسا من جديد، وتأكّد من أن الروتين ما زال موجودًا، ثم شغّل اختبارًا.',
      ],
      button: 'ربط أليكسا',
    },
  },
};

export function missedAzanEmail(
  { locale }: Listener,
  { prayer, dueAt, city, speakers }: MissedAzan,
  appUrl: string,
): Email {
  const { missed, prayers, turnOff, unnamedSpeaker } = WORDS[locale];
  const time = new Intl.DateTimeFormat(locale, {
    timeZone: city.timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(dueAt);
  const names = new Intl.ListFormat(locale).format(
    speakers.map(({ name }) => name ?? unnamedSpeaker),
  );

  return createEmail({
    locale,
    subject: missed.subject(prayers[prayer]),
    paragraphs: missed.body(prayers[prayer], time, city.name, names),
    button: { label: missed.button, link: `${appUrl}/${locale}/home` },
    footer: turnOff,
  });
}

export function alexaDisconnectedEmail({ locale }: Listener, appUrl: string): Email {
  const { disconnected, turnOff } = WORDS[locale];
  return createEmail({
    locale,
    subject: disconnected.subject,
    paragraphs: disconnected.body,
    button: { label: disconnected.button, link: `${appUrl}/${locale}/setup` },
    footer: turnOff,
  });
}
