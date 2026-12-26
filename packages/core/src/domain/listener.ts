import type { Place, Prayer } from '@openazan/times';

/** Our own ID for a person who uses OpenAzan. It says nothing about their Amazon account. */
export type ListenerId = string & { readonly __brand: 'ListenerId' };

export const LOCALES = ['en', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];

/** We store a listener's city, never their address or exact position. */
export interface City extends Place {
  readonly name: string;
  /** Two-letter ISO code, which decides the calculation rule. */
  readonly country: string;
}

export interface Listener {
  readonly id: ListenerId;
  readonly email: string;
  /** The language of the website and of emails. */
  readonly locale: Locale;
  /** Missing until the first step of setup is done. */
  readonly city?: City;
  readonly prayers: readonly Prayer[];
  readonly emailAlerts: boolean;
  readonly consentedAt: Date;
}

/** What a listener can change about themselves after signing up. */
export type ListenerSettings = Pick<
  Listener,
  'city' | 'prayers' | 'emailAlerts' | 'locale'
>;
