import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CityPicker } from '@/listener/city/city-picker.tsx';
import { Page } from '@/listener/layout/page.tsx';
import { TextLink } from '@/listener/ui/text-link.tsx';
import { requireOverview } from '@/server/current-listener.ts';
import { readParam, type SearchParams } from '@/server/search-params.ts';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('chooseCity'))('title') };
}

export default async function ChangeCityPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const t = await getTranslations('chooseCity');
  const { listener, setupStep } = await requireOverview();
  return (
    <Page title={t('title')}>
      {listener.city && <p>{t('current', { city: listener.city.name })}</p>}
      <CityPicker
        query={(await readParam(searchParams, 'q')) ?? ''}
        page={setupStep ? '/setup' : '/settings'}
      />
      <p>
        <TextLink href="/settings">{t('back')}</TextLink>
      </p>
    </Page>
  );
}
