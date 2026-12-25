import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { PRAYERS, type Prayer } from '@openazan/times';
import type { WeekDay, WeekState } from './week.ts';

/** Shapes differ as well as colours, for people who can't tell the colours apart. */
const SHAPES: Readonly<Record<WeekState, string>> = {
  played: 'size-3.5 rotate-45 bg-turquoise',
  partly:
    'size-3.5 rotate-45 border-2 border-turquoise bg-linear-to-r from-turquoise from-50% to-transparent to-50%',
  missed: 'size-3.5 rotate-45 border-2 border-bole',
  nothing: 'h-0.5 w-2.5 bg-line',
};
const LEGEND = ['played', 'partly', 'missed'] as const;

export function WeekTable({ days }: { days: readonly WeekDay[] }) {
  return (
    <div className="grid gap-4">
      <table className="w-full table-fixed text-center">
        <HeaderRow days={days} />
        <tbody>
          {PRAYERS.map((prayer) => (
            <PrayerRow key={prayer} prayer={prayer} days={days} />
          ))}
        </tbody>
      </table>
      <Legend />
    </div>
  );
}

function HeaderRow({ days }: { days: readonly WeekDay[] }) {
  const t = useTranslations('home');
  return (
    <thead>
      <tr>
        <th scope="col" className="w-20 text-start font-medium">
          {t('prayer')}
        </th>
        {days.map(({ date }) => (
          <th key={date} scope="col" className="py-2 text-sm font-medium sm:text-base">
            <DayName date={new Date(date)} />
          </th>
        ))}
      </tr>
    </thead>
  );
}

function PrayerRow({ prayer, days }: { prayer: Prayer; days: readonly WeekDay[] }) {
  const t = useTranslations();
  return (
    <tr className="border-t border-line">
      <th scope="row" className="py-2.5 text-start font-normal">
        {t(`prayers.${prayer}`)}
      </th>
      {days.map(({ date, states }) => (
        <td key={date}>
          <Shape state={states[prayer]} />
          <span className="sr-only">{t(`home.${states[prayer]}`)}</span>
        </td>
      ))}
    </tr>
  );
}

function Legend() {
  const t = useTranslations('home');
  return (
    <ul aria-hidden className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-soft-ink">
      {LEGEND.map((state) => (
        <li key={state} className="flex items-center gap-2.5">
          <Shape state={state} />
          {t(state)}
        </li>
      ))}
    </ul>
  );
}

/** Arabic has no short names for the days that would fit, so it uses their first letters. */
function DayName({ date }: { date: Date }) {
  const format = useFormatter();
  const nameAs = (weekday: 'long' | 'short' | 'narrow') =>
    format.dateTime(date, { timeZone: 'UTC', weekday });
  return (
    <abbr title={nameAs('long')} className="no-underline">
      {nameAs(useLocale() === 'ar' ? 'narrow' : 'short')}
    </abbr>
  );
}

function Shape({ state }: { state: WeekState }) {
  return <span aria-hidden className={`mx-auto block ${SHAPES[state]}`} />;
}
