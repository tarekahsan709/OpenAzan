import type { City, PastAzan } from '@openazan/core';
import { calendarDateAt, PRAYERS, toIsoDate, type Prayer } from '@openazan/times';

const DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export type WeekState = 'played' | 'partly' | 'missed' | 'nothing';

export interface WeekDay {
  /** Some moment on that day, for showing its name. */
  readonly date: Date;
  readonly states: Readonly<Record<Prayer, WeekState>>;
}

/** Sorts the history into days in the listener's own time zone, oldest first. */
export function toWeek(
  history: readonly PastAzan[],
  { timeZone }: City,
  now: Date,
): WeekDay[] {
  const dayOf = (instant: Date) => toIsoDate(calendarDateAt(instant, timeZone));

  return Array.from({ length: DAYS }, (_, index) => {
    const date = new Date(now.getTime() - (DAYS - 1 - index) * DAY_MS);
    const azans = history.filter(({ play }) => dayOf(play.dueAt) === dayOf(date));
    const stateOf = (prayer: Prayer) =>
      toState(azans.find(({ play }) => play.prayer === prayer));
    return {
      date,
      states: Object.fromEntries(
        PRAYERS.map((prayer) => [prayer, stateOf(prayer)]),
      ) as Record<Prayer, WeekState>,
    };
  });
}

function toState(azan: PastAzan | undefined): WeekState {
  if (!azan) return 'nothing';
  const { play, speakers } = azan;
  if (play.outcome === 'missed') return 'missed';
  return speakers.some(({ state }) => state === 'missed') ? 'partly' : 'played';
}
