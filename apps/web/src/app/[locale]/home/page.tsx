import type { Metadata } from 'next';
import { getFormatter, getLocale, getTranslations } from 'next-intl/server';
import type { ListenerOverview } from '@openazan/core';
import type { Prayer } from '@openazan/times';
import { redirect } from '@/i18n/navigation.ts';
import { Countdown } from '@/listener/home/countdown.tsx';
import { toWeek, type WeekState } from '@/listener/home/week.ts';
import { WeekTable } from '@/listener/home/week-table.tsx';
import { RoutineSteps } from '@/listener/routine/routine-steps.tsx';
import { DaySky, type AzanMark } from '@/listener/sky/day-sky.tsx';
import { SpeakerList } from '@/listener/speakers/speaker-list.tsx';
import { TestPanel } from '@/listener/test/test-panel.tsx';
import { Disclosure } from '@/listener/ui/disclosure.tsx';
import { Notice } from '@/listener/ui/notice.tsx';
import { Section } from '@/listener/ui/section.tsx';
import { requireOverview } from '@/server/current-listener.ts';
import { readParam, type SearchParams } from '@/server/search-params.ts';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('site'))('home') };
}

/** The listener's own page: the next azan, their speakers, and how the last week went. */
export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const overview = await requireOverview();
  const { listener, setupStep, history } = overview;
  const { city } = listener;
  if (setupStep || !city) return redirect({ href: '/setup', locale: await getLocale() });

  const t = await getTranslations('home');
  const week = toWeek(history, city, new Date());
  return (
    <>
      <NextAzan
        overview={overview}
        today={week.at(-1)?.states}
        isReady={(await readParam(searchParams, 'ready')) !== undefined}
      />
      <div className="mx-auto grid w-full max-w-5xl gap-x-16 gap-y-12 px-5 pt-12 md:grid-cols-2">
        <div className="grid content-start gap-12">
          <Section title={t('speakersTitle')}>
            <SpeakerList overview={overview} />
            <Disclosure summary={t('addAnother')}>
              <p>{t('addAnotherText')}</p>
              <RoutineSteps />
            </Disclosure>
          </Section>
        </div>
        <div className="grid content-start gap-12">
          <Section title={t('historyTitle')}>
            {history.length > 0 ? (
              <WeekTable days={week} timeZone={city.timeZone} />
            ) : (
              <p className="text-soft-ink">{t('historyEmpty')}</p>
            )}
          </Section>
          <Section title={(await getTranslations('test'))('title')}>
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

interface NextAzanProps {
  readonly overview: ListenerOverview;
  readonly today: Readonly<Record<Prayer, WeekState>> | undefined;
  readonly isReady: boolean;
}

async function NextAzan({
  overview: { listener, times },
  today,
  isReady,
}: NextAzanProps) {
  const t = await getTranslations();
  const format = await getFormatter();
  const now = new Date();
  const { city } = listener;
  if (!times || !city) {
    return (
      <div className="mx-auto w-full max-w-5xl px-5 pt-8">
        <h1 className="sr-only">{t('site.home')}</h1>
        <Notice tone="busy">{t('home.noTimes')}</Notice>
      </div>
    );
  }

  const { next } = times;
  const time = format.dateTime(next.at, {
    timeZone: city.timeZone,
    hour: 'numeric',
    minute: '2-digit',
  });
  return (
    <>
      <div className="mx-auto grid w-full max-w-5xl gap-3 px-5 pt-8 pb-2">
        {isReady && (
          <div className="pb-4">
            <Notice tone="good">{t('home.ready')}</Notice>
          </div>
        )}
        <h1 className="text-4xl sm:text-5xl">
          {t('home.nextTitle', { prayer: t(`prayers.${next.prayer}`), time })}
        </h1>
        <Countdown now={now.getTime()} target={next.at.getTime()} city={city.name} />
      </div>
      <DaySky city={city} now={now} times={times.today} marks={toMarks(today)} />
    </>
  );
}

function toMarks(
  today: Readonly<Record<Prayer, WeekState>> | undefined,
): Partial<Record<Prayer, AzanMark>> {
  const marks = Object.entries(today ?? {}).flatMap(([prayer, state]) => {
    if (state === 'nothing') return [];
    return [[prayer, state === 'missed' ? 'missed' : 'played'] as const];
  });
  return Object.fromEntries(marks);
}
