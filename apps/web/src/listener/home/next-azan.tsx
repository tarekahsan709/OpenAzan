import { getFormatter, getTranslations } from 'next-intl/server';
import type { City, ListenerOverview } from '@openazan/core';
import type { Prayer } from '@openazan/times';
import { DaySky, type AzanMark } from '../sky/day-sky.tsx';
import { Notice } from '../ui/notice.tsx';
import { Countdown } from './countdown.tsx';
import type { WeekState } from './week.ts';

type Schedule = NonNullable<ListenerOverview['schedule']>;
type DayStates = Readonly<Record<Prayer, WeekState>>;

interface NextAzanProps {
  readonly city: City;
  readonly schedule: Schedule | undefined;
  /** How today's prayers have gone so far. */
  readonly today: DayStates | undefined;
  /** The listener has just finished setting up. */
  readonly isReady: boolean;
}

/** The top of the listener's page: the next azan, and today's sky above their city. */
export async function NextAzan({ city, schedule, today, isReady }: NextAzanProps) {
  if (!schedule) return <NoTimes />;
  const t = await getTranslations('home');
  const now = new Date();
  return (
    <>
      <div className="mx-auto grid w-full max-w-5xl gap-3 px-5 pt-8 pb-2">
        {isReady && (
          <div className="pb-4">
            <Notice tone="good">{t('ready')}</Notice>
          </div>
        )}
        <Title next={schedule.next} timeZone={city.timeZone} />
        <Countdown
          now={now.getTime()}
          target={schedule.next.at.getTime()}
          city={city.name}
        />
      </div>
      <DaySky city={city} now={now} times={schedule.today} marks={toMarks(today)} />
    </>
  );
}

async function NoTimes() {
  const t = await getTranslations();
  return (
    <div className="mx-auto w-full max-w-5xl px-5 pt-8">
      <h1 className="sr-only">{t('site.home')}</h1>
      <Notice tone="busy">{t('home.noTimes')}</Notice>
    </div>
  );
}

async function Title({ next, timeZone }: { next: Schedule['next']; timeZone: string }) {
  const t = await getTranslations();
  const format = await getFormatter();
  const time = format.dateTime(next.at, {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  });
  return (
    <h1 className="text-4xl sm:text-5xl">
      {t('home.nextTitle', { prayer: t(`prayers.${next.prayer}`), time })}
    </h1>
  );
}

function toMarks(today: DayStates | undefined): Partial<Record<Prayer, AzanMark>> {
  const marks = Object.entries(today ?? {}).flatMap(([prayer, state]) => {
    if (state === 'nothing') return [];
    return [[prayer, state === 'missed' ? 'missed' : 'played'] as const];
  });
  return Object.fromEntries(marks);
}
