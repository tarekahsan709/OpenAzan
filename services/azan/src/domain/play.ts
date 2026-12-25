import { toIsoDate, type Prayer, type PrayerTime } from '@openazan/times';
import type { HomeId } from './home.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** Amazon asks for at least this long between reporting motion and reporting it gone. */
const SENSOR_HOLD = 30 * SECOND;

/** How long a speaker gets to answer before the one retry. */
const RETRY_AFTER = 1 * MINUTE;

/** After this, silence is better than a late azan. */
const GIVE_UP_AFTER = 3 * MINUTE;

const MAX_TRIPS = 2;

/** How long to keep trying to clear a sensor that Alexa won't accept a report for. */
const STOP_CLEARING_AFTER = 60 * MINUTE;

/** Names one azan: a home, the day, and the prayer. */
export interface PlayId {
  readonly homeId: HomeId;
  /** The day and prayer, such as `2026-12-25/dhuhr`. Sorts by day. */
  readonly slot: string;
}

export type Outcome = 'played' | 'missed';

/** One planned azan in one home, with everything that has happened to it so far. */
export interface Play {
  readonly id: PlayId;
  readonly prayer: Prayer;
  readonly dueAt: Date;
  /** When the sensor reported motion. A second entry is the retry. */
  readonly trippedAt: readonly Date[];
  /** When the sensor reported that the motion had gone. */
  readonly clearedAt: readonly Date[];
  /** When each speaker opened the skill, by Alexa device ID. */
  readonly openedAt: Readonly<Record<string, Date>>;
  /** When each speaker started the recording, by Alexa device ID. */
  readonly startedAt: Readonly<Record<string, Date>>;
  /** Set once nothing more will happen. */
  readonly outcome?: Outcome;
}

export type Step =
  | { readonly kind: 'trip-sensor'; readonly at: Date }
  | { readonly kind: 'clear-sensor'; readonly at: Date }
  | { readonly kind: 'close'; readonly at: Date; readonly outcome: Outcome };

export function planPlay(homeId: HomeId, { prayer, date, at }: PrayerTime): Play {
  return {
    id: { homeId, slot: `${toIsoDate(date)}/${prayer}` },
    prayer,
    dueAt: at,
    trippedAt: [],
    clearedAt: [],
    openedAt: {},
    startedAt: {},
  };
}

/**
 * The next thing to do for a play and when to do it, or `undefined` once it is closed.
 *
 * A home has one sensor for all its speakers, so the retry only happens if no speaker has
 * opened the skill. Otherwise a speaker that is already playing would start again.
 */
export function nextStep(play: Play, now: Date): Step | undefined {
  if (play.outcome) return undefined;

  const lastTrip = play.trippedAt.at(-1);
  const isSensorOn = play.clearedAt.length < play.trippedAt.length;
  if (lastTrip && isSensorOn && now < after(play.dueAt, STOP_CLEARING_AFTER)) {
    return { kind: 'clear-sensor', at: after(lastTrip, SENSOR_HOLD) };
  }

  const deadline = after(play.dueAt, GIVE_UP_AFTER);
  if (now < deadline) {
    if (!lastTrip) return { kind: 'trip-sensor', at: play.dueAt };

    const canRetry = play.trippedAt.length < MAX_TRIPS && !hasEntries(play.openedAt);
    if (canRetry) return { kind: 'trip-sensor', at: after(lastTrip, RETRY_AFTER) };
  }

  const outcome = hasEntries(play.startedAt) ? 'played' : 'missed';
  return { kind: 'close', at: deadline, outcome };
}

/**
 * The play a speaker should start when it opens the skill at `now`, if any.
 *
 * A speaker that has already started a play doesn't get it again, so someone opening the
 * skill by voice just after an azan hears the next prayer time instead.
 */
export function playToStart(
  plays: readonly Play[],
  deviceId: string,
  now: Date,
): Play | undefined {
  return plays.find(
    (play) =>
      play.trippedAt.length > 0 &&
      play.dueAt <= now &&
      now < after(play.dueAt, GIVE_UP_AFTER) &&
      !(deviceId in play.startedAt),
  );
}

/** How long after the prayer time each speaker started, in milliseconds. */
export function startDelays(play: Play): Record<string, number> {
  return Object.fromEntries(
    Object.entries(play.startedAt).map(([deviceId, startedAt]) => [
      deviceId,
      startedAt.getTime() - play.dueAt.getTime(),
    ]),
  );
}

function after(instant: Date, milliseconds: number): Date {
  return new Date(instant.getTime() + milliseconds);
}

function hasEntries(record: Readonly<Record<string, Date>>): boolean {
  return Object.keys(record).length > 0;
}
