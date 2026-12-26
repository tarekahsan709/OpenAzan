import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation.ts';
import { HistorySection } from '@/listener/home/history-section.tsx';
import { NextAzan } from '@/listener/home/next-azan.tsx';
import { SpeakersSection } from '@/listener/home/speakers-section.tsx';
import { toWeek } from '@/listener/home/week.ts';
import { TestPanel } from '@/listener/test/test-panel.tsx';
import { Section } from '@/listener/ui/section.tsx';
import { requireOverview } from '@/server/current-listener.ts';
import { readParam, type SearchParams } from '@/server/search-params.ts';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('site'))('home') };
}

/** The listener's own page: the next azan, their speakers, and how the last week went. */
export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const overview = await requireOverview();
  const { listener, setupStep, history, schedule } = overview;
  const { city } = listener;
  if (setupStep || !city) return redirect({ href: '/setup', locale: await getLocale() });

  const t = await getTranslations('test');
  const week = toWeek(history, city, new Date());
  return (
    <>
      <NextAzan
        city={city}
        schedule={schedule}
        today={week.at(-1)?.states}
        isReady={(await readParam(searchParams, 'ready')) !== undefined}
      />
      <div className="mx-auto grid w-full max-w-5xl gap-x-16 gap-y-12 px-5 pt-12 md:grid-cols-2">
        <div className="grid content-start gap-12">
          <SpeakersSection overview={overview} />
        </div>
        <div className="grid content-start gap-12">
          <HistorySection week={history.length > 0 ? week : []} />
          <Section title={t('title')}>
            <TestPanel
              listenerId={listener.id}
              page="/home"
              slot={await readParam(searchParams, 'test')}
              refused={await readParam(searchParams, 'refused')}
            />
          </Section>
        </div>
      </div>
    </>
  );
}
