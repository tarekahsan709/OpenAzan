import type { EventCredentials, Home, HomeId } from '../domain/home.ts';
import type { Outcome, Play, PlayId } from '../domain/play.ts';
import type { Recording } from '../domain/recording.ts';

/**
 * What the use cases need from the outside world. Each port has one adapter for
 * production and one in-memory version for tests.
 */

export interface Clock {
  now(): Date;
  /** Resolves at `instant`, or at once if it has passed. */
  sleepUntil(instant: Date): Promise<void>;
}

export interface HomeRepository {
  save(home: Home): Promise<void>;
  find(id: HomeId): Promise<Home | undefined>;
  list(): Promise<Home[]>;
  remove(id: HomeId): Promise<void>;
}

/**
 * Stores plays. Several runs can overlap, so `claimTrip` and `markCleared` succeed for
 * only one caller, and every other write touches only its own field.
 */
export interface PlayRepository {
  /** Adds a play, or moves its time if nothing has happened to it yet. */
  plan(play: Play): Promise<void>;
  find(id: PlayId): Promise<Play | undefined>;
  /** Plays in any home that aren't closed and are due before `instant`. */
  findOpenDueBefore(instant: Date): Promise<PlayId[]>;
  /** One home's plays from the given day (`2026-12-25`) onwards. */
  listFrom(homeId: HomeId, isoDate: string): Promise<Play[]>;
  /** Records a trip before it is sent. Returns false if another run got there first. */
  claimTrip(play: Play, at: Date): Promise<boolean>;
  markCleared(play: Play, at: Date): Promise<void>;
  markOpened(id: PlayId, deviceId: string, at: Date): Promise<void>;
  markStarted(id: PlayId, deviceId: string, at: Date): Promise<void>;
  close(id: PlayId, outcome: Outcome): Promise<void>;
  removeAll(homeId: HomeId): Promise<void>;
}

export type SensorState = 'motion' | 'no-motion';

/** The virtual motion sensor that starts a home's Alexa routine. */
export interface MotionSensor {
  /** @throws {HomeUnlinkedError} if the home has turned the skill off. */
  report(home: Home, state: SensorState, at: Date): Promise<void>;
}

/** The home has turned the skill off, so its credentials no longer work. */
export class HomeUnlinkedError extends Error {
  override readonly name = 'HomeUnlinkedError';
}

/** Tells us which home a request comes from. */
export interface HomeIdentifier {
  identify(accountToken: string): Promise<HomeId>;
}

/** Swaps the one-time code Alexa sends during linking for lasting credentials. */
export interface CredentialExchange {
  exchange(code: string): Promise<EventCredentials>;
}

export interface RecordingStore {
  /** A temporary HTTPS address the speaker can stream from. */
  urlFor(recording: Recording): Promise<string>;
}

/** Never pass tokens, account IDs or device IDs. */
export type LogFields = Readonly<Record<string, string | number | boolean>>;

export interface Logger {
  info(message: string, fields?: LogFields): void;
  error(message: string, error: unknown, fields?: LogFields): void;
}
