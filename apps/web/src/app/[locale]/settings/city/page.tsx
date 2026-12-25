import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation.ts';
import { CityPicker } from '@/listener/city/city-picker.tsx';
import { Page } from '@/listener/layout/page.tsx';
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
        <Link href="/settings" className="text-cobalt underline underline-offset-4">
          {t('back')}
        </Link>
      </p>
    </Page>
  );
}
