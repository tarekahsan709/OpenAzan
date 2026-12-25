import type { Prayer } from '@openazan/times';
import type { AlexaLink, EventCredentials } from '../domain/alexa-link.ts';
import type {
  City,
  Listener,
  ListenerId,
  ListenerSettings,
  Locale,
} from '../domain/listener.ts';
import type { Outcome, Play, PlayId } from '../domain/play.ts';
import type { PublishedRecording, RecordingKind } from '../domain/recording.ts';
import type { Speaker, SpeakerId } from '../domain/speaker.ts';
import type { PublishedPolicy, TimingPolicy } from '../domain/timing-policy.ts';

/**
 * What the use cases need from the outside world. Each port has one adapter in
 * `packages/adapters`, and an in-memory version for tests in this package.
 */
export interface Ports {
  readonly clock: Clock;
  readonly logger: Logger;
  readonly listeners: ListenerRepository;
  readonly links: AlexaLinkRepository;
  readonly speakers: SpeakerRepository;
  readonly plays: PlayRepository;
  readonly policies: PolicyRepository;
  readonly recordings: RecordingRepository;
  readonly monitor: ServiceMonitor;
  readonly accountTokens: AccountTokens;
  readonly files: FileStorage;
  readonly sensor: MotionSensor;
  readonly credentials: CredentialExchange;
  readonly mailer: AlertMailer;
}

export interface Clock {
  now(): Date;
  /** Resolves at `instant`, or at once if it has passed. */
  sleepUntil(instant: Date): Promise<void>;
}

/** Never pass tokens, email addresses, account IDs or device IDs. */
export type LogFields = Readonly<Record<string, string | number | boolean>>;

export interface Logger {
  info(message: string, fields?: LogFields): void;
  error(message: string, error: unknown, fields?: LogFields): void;
}

/** An Amazon account as we know it: a one-way hash that recognises it again, and an email. */
export interface AmazonIdentity {
  readonly accountHash: string;
  readonly email: string;
}

export interface NewListener extends AmazonIdentity {
  readonly locale: Locale;
  readonly consentedAt: Date;
}

export type ListenerChange = Partial<ListenerSettings & Pick<Listener, 'email'>>;

export interface ListenerRepository {
  /** Returns the existing listener if this Amazon account already has one. */
  create(listener: NewListener): Promise<Listener>;
  find(id: ListenerId): Promise<Listener | undefined>;
  findByAccount(accountHash: string): Promise<Listener | undefined>;
  findByEmail(email: string): Promise<Listener | undefined>;
  /** A change of city or prayers also marks their plan as outdated. */
  update(id: ListenerId, change: ListenerChange): Promise<void>;
  /** Removes the listener and everything that belongs to them. */
  remove(id: ListenerId): Promise<void>;
  /**
   * Linked listeners whose plan ends before `until`, or was made with an older policy.
   * Returns at most `limit`, those we tried longest ago first.
   */
  listNeedingPlan(
    until: Date,
    policyVersion: number,
    limit: number,
  ): Promise<ListenerId[]>;
  /** Notes the attempt, and returns the listener as they are now. */
  beginPlan(id: ListenerId, at: Date): Promise<Listener | undefined>;
  markPlanned(id: ListenerId, until: Date, policyVersion: number): Promise<void>;
}

export interface AlexaLinkRepository {
  save(link: AlexaLink): Promise<void>;
  /** Returns nothing for credentials we can no longer read, as after a change of secret. */
  find(listenerId: ListenerId): Promise<AlexaLink | undefined>;
  /** Returns false if there was no link. */
  remove(listenerId: ListenerId): Promise<boolean>;
}

export interface SpeakerRepository {
  /** Remembers a speaker the first time it plays. */
  remember(listenerId: ListenerId, deviceId: string, at: Date): Promise<void>;
  list(listenerId: ListenerId): Promise<Speaker[]>;
  /** Only changes a speaker that belongs to the listener. */
  rename(listenerId: ListenerId, id: SpeakerId, name: string): Promise<void>;
  remove(listenerId: ListenerId, id: SpeakerId): Promise<void>;
  markSilent(ids: readonly SpeakerId[], since: Date): Promise<void>;
  markHeard(listenerId: ListenerId, deviceId: string): Promise<void>;
}

export interface ReplaceFrom {
  readonly now: Date;
  readonly fromDate: string;
}

/**
 * Stores plays. Several runs can overlap, so `claimTrip` and `close` succeed for only one
 * caller, and every other write touches only its own field.
 */
export interface PlayRepository {
  /**
   * Adds the given azans. Those already planned give way if they are still ahead at `now` and
   * fall on `fromDate` (`2026-12-25`) or later. A play whose sensor has tripped never changes,
   * unless it is over and the new one is another azan. See `ANOTHER_AZAN_AFTER_MS`.
   */
  schedule(
    listenerId: ListenerId,
    plays: readonly Play[],
    replace: ReplaceFrom,
  ): Promise<void>;
  add(play: Play): Promise<void>;
  find(id: PlayId): Promise<Play | undefined>;
  /** Plays of any listener that aren't closed and are due before `instant`. */
  findOpenDueBefore(instant: Date): Promise<PlayId[]>;
  /** One listener's plays that fell due in the given period, oldest first. */
  listBetween(listenerId: ListenerId, from: Date, to: Date): Promise<Play[]>;
  /** Records a trip before it is sent. Returns false if another run got there first. */
  claimTrip(play: Play, at: Date): Promise<boolean>;
  markCleared(play: Play, at: Date): Promise<void>;
  markOpened(id: PlayId, deviceId: string, at: Date): Promise<void>;
  markStarted(id: PlayId, deviceId: string, at: Date): Promise<void>;
  /** Returns false if another run has closed it already. */
  close(id: PlayId, outcome: Outcome): Promise<boolean>;
  /** Drops every play that isn't closed, also one that is under way. */
  removeOpen(listenerId: ListenerId): Promise<void>;
  removeDueBefore(instant: Date): Promise<void>;
}

export interface PolicyRepository {
  current(): Promise<PublishedPolicy | undefined>;
  publish(policy: TimingPolicy, at: Date): Promise<void>;
}

export interface RecordingRepository {
  current(kind: RecordingKind): Promise<PublishedRecording | undefined>;
  publish(recording: PublishedRecording, at: Date): Promise<void>;
  withdraw(kind: RecordingKind): Promise<void>;
}

export type ServiceJob = 'planner' | 'sender';

/** The jobs that run by the clock sign in here each time, so anyone can see they are alive. */
export interface ServiceMonitor {
  beat(job: ServiceJob, at: Date): Promise<void>;
  lastBeats(): Promise<Partial<Record<ServiceJob, Date>>>;
  summary(from: Date, to: Date): Promise<ServiceSummary>;
}

export interface ServiceSummary {
  readonly listeners: number;
  readonly linkedListeners: number;
  readonly silentSpeakers: number;
  /** Linked listeners with a city but no azans ahead. Anyone here needs a look. */
  readonly withoutPlan: number;
  /** Leaves out listeners who have never heard an azan, because their setup isn't done. */
  readonly prayers: readonly PrayerSummary[];
}

export interface PrayerSummary {
  readonly prayer: string;
  readonly planned: number;
  readonly played: number;
  readonly missed: number;
  /** The longest any speaker took to start, or `undefined` if none did. */
  readonly slowestStartMs?: number;
}

/** Tells whose request it is, from the token we gave Alexa when the account was linked. */
export interface AccountTokens {
  findListener(accessToken: string): Promise<ListenerId | undefined>;
  /** Withdraws every token of the account that `accessToken` belongs to, except its own. */
  revokeOthers(accessToken: string): Promise<void>;
  revokeAll(listenerId: ListenerId): Promise<void>;
  removeExpired(): Promise<void>;
}

export interface FileStorage {
  /** A temporary HTTPS address the speaker can stream from. */
  urlFor(fileKey: string): Promise<string>;
}

export type SensorState = 'motion' | 'no-motion';

/** The virtual motion sensor that starts a listener's Alexa routine. */
export interface MotionSensor {
  /** @throws {AlexaUnlinkedError} if the listener has turned the skill off. */
  report(link: AlexaLink, state: SensorState, at: Date): Promise<void>;
}

/** The listener has turned the skill off, so the credentials no longer work. */
export class AlexaUnlinkedError extends Error {
  override readonly name = 'AlexaUnlinkedError';
}

/** Swaps the one-time code Alexa sends during linking for lasting credentials. */
export interface CredentialExchange {
  exchange(code: string): Promise<EventCredentials>;
}

export interface MissedAzan {
  readonly prayer: Prayer;
  readonly dueAt: Date;
  readonly city: City;
  readonly speakers: readonly Speaker[];
}

export interface AlertMailer {
  sendMissedAzan(listener: Listener, missed: MissedAzan): Promise<void>;
  /** Alexa no longer lets us in, so the azan has stopped until they connect again. */
  sendAlexaDisconnected(listener: Listener): Promise<void>;
}
