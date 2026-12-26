import type { AlexaLink, EventCredentials } from '../../domain/alexa-link.ts';
import type { ListenerId } from '../../domain/listener.ts';

export interface AlexaLinkRepository {
  save(link: AlexaLink): Promise<void>;
  /** Changes nothing if the link has gone in the meantime. */
  updateCredentials(listenerId: ListenerId, credentials: EventCredentials): Promise<void>;
  /** Returns nothing for credentials we can no longer read, as after a change of secret. */
  find(listenerId: ListenerId): Promise<AlexaLink | undefined>;
  /** Whether there is a link at all, also one we can no longer read. */
  has(listenerId: ListenerId): Promise<boolean>;
  remove(listenerId: ListenerId): Promise<void>;
}

/** Tells whose request it is, from the token we gave Alexa when the account was linked. */
export interface AccountTokens {
  findListener(accessToken: string): Promise<ListenerId | undefined>;
  /**
   * Withdraws every token of the account that `accessToken` belongs to, except its own.
   * Returns false if there were no others.
   */
  revokeOthers(accessToken: string): Promise<boolean>;
  revokeAll(listenerId: ListenerId): Promise<void>;
  removeExpired(): Promise<void>;
}

export type SensorState = 'motion' | 'no-motion';

/** The virtual motion sensor that starts a listener's Alexa routine. */
export interface MotionSensor {
  /** @throws {AlexaUnlinkedError} if the listener has turned the skill off. */
  report(link: AlexaLink, state: SensorState, at: Date): Promise<void>;
}

/** Turns our skill off in a listener's Alexa account, and with it the sensor. */
export interface SkillSwitch {
  turnOff(link: AlexaLink): Promise<void>;
}

/** The listener has turned the skill off, so the credentials no longer work. */
export class AlexaUnlinkedError extends Error {
  override readonly name = 'AlexaUnlinkedError';
}

/** Swaps the one-time code Alexa sends during linking for lasting credentials. */
export interface CredentialExchange {
  exchange(code: string): Promise<EventCredentials>;
}
