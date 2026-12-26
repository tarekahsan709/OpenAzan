'use client';

import { useLocale } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation.ts';
import { LANGUAGE_NAMES, routing } from '@/i18n/routing.ts';

/** Offers the same page in every other language, each in its own name. */
export function LanguageSwitch({ className }: { className: string }) {
  const current = useLocale();
  const pathname = usePathname();
  return routing.locales
    .filter((locale) => locale !== current)
    .map((locale) => (
      <Link
        key={locale}
        href={pathname}
        locale={locale}
        lang={locale}
        className={className}
      >
        {LANGUAGE_NAMES[locale]}
      </Link>
    ));
}
