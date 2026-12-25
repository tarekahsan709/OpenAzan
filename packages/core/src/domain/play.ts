import { toIsoDate, type Prayer, type PrayerTime } from '@openazan/times';
import type { ListenerId } from './listener.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** Amazon asks for at least this long between reporting motion and reporting it gone. */
const SENSOR_HOLD = 30 * SECOND;

/** How long a speaker gets to answer before the one retry. */
const RETRY_AFTER = 1 * MINUTE;

interface Patience {
  /** How often the sensor may trip for one play. */
  readonly trips: number;
  /** After this, the play is closed and nothing more is sent. */
  readonly giveUpAfter: number;
}

const PATIENCE: Readonly<Record<PlayKind, Patience>> = {
  // One retry, and after three minutes silence is better than a late azan.
  azan: { trips: 2, giveUpAfter: 3 * MINUTE },
  // Someone is waiting at the screen, so say quickly that it didn't work.
  test: { trips: 1, giveUpAfter: 1 * MINUTE },
};

/**
 * A listener who travels west can meet a prayer they have already heard today. It counts as
 * another azan only if it comes this much later, and not after a small correction.
 */
export const ANOTHER_AZAN_AFTER_MS = 60 * MINUTE;

/** How long to keep trying to clear a sensor that Alexa won't accept a report for. */
const STOP_CLEARING_AFTER = 60 * MINUTE;

/** Names one play: whose it is, the day, and the prayer. */
export interface PlayId {
  readonly listenerId: ListenerId;
  /** Such as `2026-12-25/dhuhr`, or `2026-12-25/test-120500` for a test. Sorts by day. */
  readonly slot: string;
}

export type PlayKind = 'azan' | 'test';

export type Outcome = 'played' | 'missed';

/** One azan or test for one listener, with everything that has happened to it so far. */
export interface Play {
  readonly id: PlayId;
  readonly kind: PlayKind;
  /** Missing for a test. */
  readonly prayer?: Prayer;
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

export function planAzan(listenerId: ListenerId, time: PrayerTime): Play {
  const id = { listenerId, slot: azanSlot(time) };
  return { ...untouchedPlay(id, 'azan', time.at), prayer: time.prayer };
}

export function azanSlot({ prayer, date }: Pick<PrayerTime, 'prayer' | 'date'>): string {
  return `${toIsoDate(date)}/${prayer}`;
}

export function planTest(listenerId: ListenerId, now: Date): Play {
  const [date, time = ''] = now.toISOString().split('T');
  const slot = `${date}/test-${time.slice(0, 8).replaceAll(':', '')}`;
  return untouchedPlay({ listenerId, slot }, 'test', now);
}

function untouchedPlay(id: PlayId, kind: PlayKind, dueAt: Date): Play {
  return { id, kind, dueAt, trippedAt: [], clearedAt: [], openedAt: {}, startedAt: {} };
}

/**
 * The next thing to do for a play and when to do it, or `undefined` once it is closed.
 *
 * A listener has one sensor for all their speakers, so the retry only happens if no speaker has
 * opened the skill. Otherwise a speaker that is already playing would start again.
 */
export function nextStep(play: Play, now: Date): Step | undefined {
  if (play.outcome) return undefined;
  const patience = PATIENCE[play.kind];

  const lastTrip = play.trippedAt.at(-1);
  const isSensorOn = play.clearedAt.length < play.trippedAt.length;
  if (lastTrip && isSensorOn && now < after(play.dueAt, STOP_CLEARING_AFTER)) {
    return { kind: 'clear-sensor', at: after(lastTrip, SENSOR_HOLD) };
  }

  const deadline = after(play.dueAt, patience.giveUpAfter);
  if (now < deadline) {
    if (!lastTrip) return { kind: 'trip-sensor', at: play.dueAt };

    const canRetry = play.trippedAt.length < patience.trips && !hasEntries(play.openedAt);
    if (canRetry) return { kind: 'trip-sensor', at: after(lastTrip, RETRY_AFTER) };
  }

  const outcome = hasEntries(play.startedAt) ? 'played' : 'missed';
  return { kind: 'close', at: deadline, outcome };
}

/**
 * The play a speaker should start when it opens the skill at `now`, if any. `plays` are in
 * order, and the latest one counts.
 *
 * A speaker that has already started a play doesn't get it again, so someone opening the
 * skill by voice just after an azan hears the next prayer time instead.
 */
export function playToStart(
  plays: readonly Play[],
  deviceId: string,
  now: Date,
): Play | undefined {
  return plays.findLast(
    (play) =>
      play.trippedAt.length > 0 &&
      play.dueAt <= now &&
      now < after(play.dueAt, PATIENCE[play.kind].giveUpAfter) &&
      !(deviceId in play.startedAt),
  );
}

/** Whether Alexa has accepted anything we sent. We note a clear only once it has. */
export function hasReachedAlexa({ clearedAt }: Play): boolean {
  return clearedAt.length > 0;
}

function after(instant: Date, milliseconds: number): Date {
  return new Date(instant.getTime() + milliseconds);
}

function hasEntries(record: Readonly<Record<string, Date>>): boolean {
  return Object.keys(record).length > 0;
}
