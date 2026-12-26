import { useFormatter, useTranslations } from 'next-intl';
import type { PrayerTime } from '@openazan/times';

interface DayTimesProps {
  readonly times: readonly PrayerTime[];
  readonly now: Date;
  readonly timeZone: string;
  /** For where the row has the whole width of a big screen. */
  readonly isLarge?: boolean;
}

/** The five prayer times of a day in a row. Those that have passed step back. */
export function DayTimes({ times, now, timeZone, isLarge = false }: DayTimesProps) {
  const t = useTranslations('prayers');
  const format = useFormatter();
  return (
    <dl className="grid grid-cols-5 gap-1 sm:gap-2">
      {times.map(({ prayer, at }) => (
        <div key={prayer} className={at < now ? 'opacity-70' : ''}>
          <dt className="text-sm sm:text-base">{t(prayer)}</dt>
          <dd
            className={`font-display text-xs font-medium whitespace-nowrap tabular-nums min-[400px]:text-sm ${isLarge ? 'sm:text-2xl' : 'sm:text-lg'}`}
          >
            <time dateTime={at.toISOString()}>
              {format.dateTime(at, { timeZone, hour: 'numeric', minute: '2-digit' })}
            </time>
          </dd>
        </div>
      ))}
    </dl>
  );
}
