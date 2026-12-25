import { defineRouting } from 'next-intl/routing';
import { LOCALES, type Locale } from '@openazan/core';

export const routing = defineRouting({ locales: LOCALES, defaultLocale: 'en' });

export const LANGUAGE_NAMES: Readonly<Record<Locale, string>> = {
  en: 'English',
  ar: 'العربية',
};

export function directionOf(locale: Locale): 'ltr' | 'rtl' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}
