import {
  calendarDateAt,
  prayersAfter,
  prayerTimesOn,
  type PrayerTime,
} from '@openazan/times';
import type { Listener } from './listener.ts';
import { azanSlot, type Play } from './play.ts';
import { ruleFor, type TimingPolicy } from './timing-policy.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface Schedule {
  /** All five times of today, also of prayers the listener has switched off. */
  readonly today: readonly PrayerTime[];
  /** The next azan the listener will hear. */
  readonly next: PrayerTime;
}

/**
 * The times to show a listener. A planned azan counts more than a fresh calculation, because
 * after an admin changes the rules the two differ until the next Fajr.
 */
export function scheduleFor(
  { city, prayers }: Listener,
  policy: TimingPolicy,
  plays: readonly Play[],
  now: Date,
): Schedule | undefined {
  if (!city) return undefined;
  const rule = ruleFor(policy, city.country);
  const asPlanned = (time: PrayerTime): PrayerTime => {
    const planned = plays.find(({ id }) => id.slot === azanSlot(time));
    return planned ? { ...time, at: planned.dueAt } : time;
  };

  const yesterday = new Date(now.getTime() - DAY_MS);
  const next = prayersAfter(yesterday, 3, city, rule)
    .map(asPlanned)
    .find(({ prayer, at }) => prayers.includes(prayer) && at > now);
  const today = calendarDateAt(now, city.timeZone);
  return next && { today: prayerTimesOn(today, city, rule).map(asPlanned), next };
}
