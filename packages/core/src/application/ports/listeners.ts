import type {
  Listener,
  ListenerId,
  ListenerSettings,
  Locale,
} from '../../domain/listener.ts';
import type { Speaker, SpeakerId } from '../../domain/speaker.ts';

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
  /**
   * Notes how far the plan reaches. If another attempt has begun since, the two may have
   * mixed, so the listener is due for a new plan instead.
   */
  finishPlan(id: ListenerId, plan: FinishedPlan): Promise<void>;
}

export interface FinishedPlan {
  /** What `beginPlan` was given. */
  readonly begunAt: Date;
  readonly until: Date;
  readonly policyVersion: number;
}

export interface SpeakerRepository {
  /** Remembers a speaker the first time it plays. */
  remember(listenerId: ListenerId, deviceId: string, at: Date): Promise<void>;
  list(listenerId: ListenerId): Promise<Speaker[]>;
  /** Only changes a speaker that belongs to the listener. */
  rename(listenerId: ListenerId, id: SpeakerId, name: string): Promise<void>;
  remove(listenerId: ListenerId, id: SpeakerId): Promise<void>;
  removeAll(listenerId: ListenerId): Promise<void>;
  markSilent(ids: readonly SpeakerId[], since: Date): Promise<void>;
  markHeard(listenerId: ListenerId, deviceId: string): Promise<void>;
}
