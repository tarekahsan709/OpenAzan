import type { MetadataRoute } from 'next';
import { routing } from '@/i18n/routing.ts';
import { config } from '@/server/website.ts';

const PUBLIC_PAGES = ['', '/privacy', '/terms'];

/** The pages anyone can read, in each language. */
export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PAGES.flatMap((page) => {
    const languages = Object.fromEntries(
      routing.locales.map((locale) => [locale, `${config.appUrl}/${locale}${page}`]),
    );
    return Object.values(languages).map((url) => ({ url, alternates: { languages } }));
  });
}
