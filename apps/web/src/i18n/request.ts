import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import arabic from './messages/ar.json';
import english from './messages/en.json';
import { routing } from './routing.ts';

const MESSAGES = { en: english, ar: arabic };

// The newer `next/root-params` doesn't work in server actions, and ours need the language.
// eslint-disable-next-line @typescript-eslint/no-deprecated
export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;
  return { locale, messages: MESSAGES[locale], timeZone: 'UTC' };
});
