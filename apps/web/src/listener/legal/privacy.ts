import type { Locale } from '@openazan/core';
import type { LegalText } from './legal-text.ts';

/**
 * Describes what the app really does. If you change what it stores or who it talks to, change
 * this too. Whoever runs the app answers for it, so have it checked for your own country.
 */
export const PRIVACY: Readonly<Record<Locale, LegalText>> = {
  en: {
    title: 'Privacy policy',
    intro:
      '{name} runs OpenAzan at {app} and decides how your data is used. We keep only what it takes to play the azan, we never sell it, and there are no ads or trackers.',
    sections: [
      {
        title: 'What we keep',
        paragraphs: [
          'Your email address and a scrambled form of your Amazon account number. The first is for alerts, the second lets us recognise you when you sign in.',
          'Your city, with its approximate position and time zone, to work out prayer times. We never ask for your address.',
          'A permission from Amazon that lets us open OpenAzan on your Echo. It is stored encrypted.',
          'A number that Alexa gives each of your Echos, the name you choose for it, and which azans it played.',
          'Your settings, such as your prayers and language, and when you agreed to this policy.',
          'Having an account can show what your religion is. That is why we ask for your clear agreement before we create one.',
        ],
      },
      {
        title: 'How long we keep it',
        paragraphs: [
          'The record of which azans played is deleted after 30 days. Everything else stays until you delete your account.',
        ],
      },
      {
        title: 'Who else is involved',
        paragraphs: [
          'Amazon, for signing in, for Alexa and for running part of the service. Amazon also has its own agreement with you.',
          'The companies that host this website, its database and the recordings, and send our emails. They handle data only on our instructions. The one with the recordings sees the internet address of your home when an Echo plays one.',
          'Open-Meteo, which looks up cities. It receives the name you type, or the city your internet connection seems to come from, but nothing that says who you are.',
        ],
      },
      {
        title: 'Cookies',
        paragraphs: [
          'One cookie keeps you signed in and another remembers your language. Neither follows you anywhere else.',
        ],
      },
      {
        title: 'Your rights',
        paragraphs: [
          'Under Settings you can download everything we keep about you, correct it, or delete your account. Deleting takes effect at once. Backups of the database may hold a copy for a short time longer.',
          'We use your data because you asked us to play the azan, and you can stop that at any time. If you think we handle your data wrongly, you can complain to the data protection authority where you live.',
          'For anything else, write to {email}.',
        ],
      },
    ],
  },
  ar: {
    title: 'سياسة الخصوصية',
    intro:
      'يدير {name} خدمة OpenAzan على {app} ويقرر كيف تُستخدم بياناتك. لا نحتفظ إلا بما يلزم لرفع الأذان، ولا نبيعه أبدًا، ولا توجد إعلانات ولا أدوات تتبّع.',
    sections: [
      {
        title: 'ما الذي نحتفظ به',
        paragraphs: [
          'بريدك الإلكتروني وصورة مشفّرة لا يمكن عكسها من رقم حسابك في أمازون. الأول للتنبيهات، والثانية لنتعرف إليك عند تسجيل الدخول.',
          'مدينتك وموقعها التقريبي ومنطقتها الزمنية، لحساب أوقات الصلاة. ولا نطلب عنوانك أبدًا.',
          'إذن من أمازون يتيح لنا فتح OpenAzan على جهاز Echo، ونخزّنه مشفّرًا.',
          'رقم تعطيه أليكسا لكل جهاز Echo لديك، والاسم الذي تختاره له، وأي أذان رُفع عليه.',
          'إعداداتك مثل الصلوات واللغة، ووقت موافقتك على هذه السياسة.',
          'قد يدل وجود حساب لك على ديانتك، ولهذا نطلب موافقتك الصريحة قبل إنشائه.',
        ],
      },
      {
        title: 'مدة الاحتفاظ',
        paragraphs: ['يُحذف سجل الأذان بعد 30 يومًا، ويبقى ما عداه حتى تحذف حسابك.'],
      },
      {
        title: 'من يشارك في الخدمة',
        paragraphs: [
          'أمازون، لتسجيل الدخول ولأليكسا ولتشغيل جزء من الخدمة، ولها اتفاق خاص بها معك.',
          'الشركات التي تستضيف هذا الموقع وقاعدة بياناته والتسجيلات وترسل رسائلنا، ولا تتعامل مع البيانات إلا بتعليمات منا. وترى الشركة التي تحفظ التسجيلات عنوان الإنترنت لمنزلك عندما يشغّل جهاز Echo أحدها.',
          'خدمة Open-Meteo التي تبحث عن المدن. يصلها الاسم الذي تكتبه، أو المدينة التي يبدو أن اتصالك بالإنترنت يأتي منها، ولا يصلها ما يدل على هويتك.',
        ],
      },
      {
        title: 'ملفات تعريف الارتباط',
        paragraphs: [
          'ملف واحد يبقيك مسجّل الدخول، وآخر يتذكر لغتك. ولا يتتبعك أي منهما في أي مكان آخر.',
        ],
      },
      {
        title: 'حقوقك',
        paragraphs: [
          'يمكنك من الإعدادات تنزيل كل ما نحتفظ به عنك أو تصحيحه أو حذف حسابك. ويسري الحذف فورًا، وقد تبقى نسخة في النسخ الاحتياطية لقاعدة البيانات مدة قصيرة.',
          'نستخدم بياناتك لأنك طلبت منا رفع الأذان، ويمكنك إيقاف ذلك في أي وقت. وإذا رأيت أننا نتعامل مع بياناتك بطريقة خاطئة فلك أن تشتكي إلى هيئة حماية البيانات حيث تقيم.',
          'لأي أمر آخر راسلنا على {email}.',
        ],
      },
    ],
  },
};
