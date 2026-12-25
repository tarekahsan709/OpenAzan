import type { Metadata, Viewport } from 'next';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { directionOf, routing } from '@/i18n/routing.ts';
import { SiteFooter } from '@/listener/layout/site-footer.tsx';
import { SiteHeader } from '@/listener/layout/site-header.tsx';
import { readSession } from '@/server/session.ts';
import { config } from '@/server/website.ts';
import './listener.css';

interface LocaleLayoutProps {
  readonly children: ReactNode;
  readonly params: Promise<{ locale: string }>;
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f8fd' },
    { media: '(prefers-color-scheme: dark)', color: '#111b42' },
  ],
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('site');
  return {
    metadataBase: new URL(config.appUrl),
    title: { default: t('title'), template: `%s – ${t('name')}` },
    description: t('description'),
    alternates: {
      languages: Object.fromEntries(
        routing.locales.map((locale) => [locale, `/${locale}`]),
      ),
    },
  };
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const { listenerId } = await readSession();

  return (
    <html lang={locale} dir={directionOf(locale)}>
      <body>
        <NextIntlClientProvider>
          <div className="flex min-h-dvh flex-col">
            <SiteHeader isSignedIn={listenerId !== undefined} />
            <main id="content" className="pb-16">
              {children}
            </main>
            <SiteFooter />
          </div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
