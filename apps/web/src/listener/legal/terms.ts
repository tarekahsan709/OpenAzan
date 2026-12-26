import type { Locale } from '@openazan/core';
import type { LegalText } from './legal-text.ts';

/** A plain starting point. Whoever runs the app should have it checked for their country. */
export const TERMS: Readonly<Record<Locale, LegalText>> = {
  en: {
    title: 'Terms',
    intro:
      'These terms are between you and {name}, who runs OpenAzan at {app}. Using it is free.',
    sections: [
      {
        title: 'What you can expect',
        paragraphs: [
          'We do our best to play every azan on time, but we can’t promise it. Playing depends on your Echo, your internet connection and Amazon, and any of them can fail.',
          'Prayer times are calculated and can differ from those of your mosque. Please don’t rely on OpenAzan alone for prayer or fasting times.',
        ],
      },
      {
        title: 'What we ask of you',
        paragraphs: [
          'Use it for your own home or community, and connect only Alexa accounts you may use.',
          'Don’t try to disturb the service or reach other people’s data.',
        ],
      },
      {
        title: 'Ending it',
        paragraphs: [
          'You can delete your account at any time under Settings. We may stop the service, and would tell you by email first.',
        ],
      },
      {
        title: 'Names and code',
        paragraphs: [
          'Alexa, Echo and Amazon are trademarks of Amazon.com, Inc. or its affiliates. OpenAzan is not connected to them.',
          'The code is open source, and its licence is in the repository. Recordings belong to the people who made them.',
        ],
      },
      { title: 'Contact', paragraphs: ['Write to {email}.'] },
    ],
  },
  ar: {
    title: 'الشروط',
    intro: 'هذه الشروط بينك وبين {name} الذي يدير OpenAzan على {app}. واستخدامه مجاني.',
    sections: [
      {
        title: 'ما الذي تتوقعه',
        paragraphs: [
          'نبذل جهدنا لرفع كل أذان في وقته، لكننا لا نستطيع ضمان ذلك، فهو يعتمد على جهاز Echo واتصالك بالإنترنت وأمازون، وقد يتعطل أي منها.',
          'أوقات الصلاة محسوبة وقد تختلف عن أوقات مسجدك، فلا تعتمد على OpenAzan وحده في أوقات الصلاة أو الصيام.',
        ],
      },
      {
        title: 'ما نطلبه منك',
        paragraphs: [
          'استخدمه لبيتك أو لمجتمعك، ولا تربط إلا حسابات أليكسا التي يحق لك استخدامها.',
          'لا تحاول تعطيل الخدمة أو الوصول إلى بيانات الآخرين.',
        ],
      },
      {
        title: 'إنهاء الاستخدام',
        paragraphs: [
          'يمكنك حذف حسابك في أي وقت من الإعدادات. وقد نوقف الخدمة، وسنخبرك بالبريد الإلكتروني قبل ذلك.',
        ],
      },
      {
        title: 'الأسماء والشيفرة',
        paragraphs: [
          'Alexa وEcho وAmazon علامات تجارية لشركة Amazon.com, Inc. أو الشركات التابعة لها، ولا صلة لـ OpenAzan بها.',
          'الشيفرة مفتوحة المصدر ورخصتها في المستودع. أما التسجيلات فملك لأصحابها.',
        ],
      },
      { title: 'التواصل', paragraphs: ['راسلنا على {email}.'] },
    ],
  },
};
