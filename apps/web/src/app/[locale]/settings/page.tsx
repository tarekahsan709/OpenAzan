import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Page } from '@/listener/layout/page.tsx';
import { AlertsSection } from '@/listener/settings/alerts-section.tsx';
import { AlexaSection } from '@/listener/settings/alexa-section.tsx';
import { CitySection } from '@/listener/settings/city-section.tsx';
import { DataSection } from '@/listener/settings/data-section.tsx';
import { LanguageSection } from '@/listener/settings/language-section.tsx';
import { PrayersSection } from '@/listener/settings/prayers-section.tsx';
import { Notice } from '@/listener/ui/notice.tsx';
import { requireOverview } from '@/server/current-listener.ts';
import { readParam, type SearchParams } from '@/server/search-params.ts';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('settings'))('title') };
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const t = await getTranslations('settings');
  const { listener, isLinked } = await requireOverview();
  const { city, prayers, email, emailAlerts, locale } = listener;
  const problem = await readParam(searchParams, 'problem');

  return (
    <Page title={t('title')}>
      {(await readParam(searchParams, 'saved')) && (
        <Notice tone="good">{t('saved')}</Notice>
      )}
      <CitySection name={city?.name} />
      <PrayersSection chosen={prayers} isEmpty={problem === 'no-prayers'} />
      <AlertsSection email={email} isOn={emailAlerts} />
      <LanguageSection current={locale} />
      <AlexaSection isLinked={isLinked} />
      <DataSection />
    </Page>
  );
}
