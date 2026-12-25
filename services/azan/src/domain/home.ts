/** An opaque ID of our own for one linked Amazon account. It reveals nothing about the person. */
export type HomeId = string & { readonly __brand: 'HomeId' };

/** Lets us report sensor changes to Alexa on a home's behalf. Treat it like a password. */
export interface EventCredentials {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAt: Date;
}

/** A household that has linked the skill. All its speakers share one virtual sensor. */
export interface Home {
  readonly id: HomeId;
  readonly credentials: EventCredentials;
}
