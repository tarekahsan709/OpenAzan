import type { ListenerId } from './listener.ts';

/** Alexa runs in three separate regions. An account lives in one of them. */
export const ALEXA_REGIONS = ['NA', 'EU', 'FE'] as const;
export type AlexaRegion = (typeof ALEXA_REGIONS)[number];

/** Lets us report sensor changes on a listener's behalf. Treat it like a password. */
export interface EventCredentials {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAt: Date;
}

/** A listener's Alexa account, with one virtual sensor shared by all their speakers. */
export interface AlexaLink {
  readonly listenerId: ListenerId;
  readonly region: AlexaRegion;
  readonly credentials: EventCredentials;
}
