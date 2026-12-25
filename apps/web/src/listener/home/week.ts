import type { City, PastAzan } from '@openazan/core';
import {
  addDays,
  calendarDateAt,
  PRAYERS,
  toIsoDate,
  type Prayer,
} from '@openazan/times';

const DAYS = 7;

export type WeekState = 'played' | 'partly' | 'missed' | 'nothing';

export interface WeekDay {
  /** Such as `2026-12-25`. */
  readonly date: string;
  readonly states: Readonly<Record<Prayer, WeekState>>;
}

/** Sorts the history into days in the listener's own time zone, oldest first. */
export function toWeek(
  history: readonly PastAzan[],
  { timeZone }: City,
  now: Date,
): WeekDay[] {
  const today = calendarDateAt(now, timeZone);

  return Array.from({ length: DAYS }, (_, index) => {
    const date = toIsoDate(addDays(today, index + 1 - DAYS));
    const azans = history.filter(
      ({ play }) => toIsoDate(calendarDateAt(play.dueAt, timeZone)) === date,
    );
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
