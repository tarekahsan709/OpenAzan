import { PRAYERS, type Prayer, type TimingRule } from '@openazan/times';
import {
  planAzan,
  type AlexaLink,
  type City,
  type Listener,
  type ListenerId,
  type Logger,
  type Play,
} from '../../src/index.ts';

export const LONDON: City = {
  name: 'London',
  country: 'GB',
  latitude: 51.51,
  longitude: -0.13,
  timeZone: 'Europe/London',
};

export const CAIRO: City = {
  name: 'Cairo',
  country: 'EG',
  latitude: 30.06,
  longitude: 31.25,
  timeZone: 'Africa/Cairo',
};

export const NEW_YORK: City = {
  name: 'New York',
  country: 'US',
  latitude: 40.71,
  longitude: -74.01,
  timeZone: 'America/New_York',
};

export const TIMING: TimingRule = {
  method: 'muslim-world-league',
  asr: 'standard',
  highLatitude: 'seventh-of-the-night',
  offsets: {},
};

export function listenerNamed(name: string, change: Partial<Listener> = {}): Listener {
  return {
    id: name as ListenerId,
    email: `${name}@example.com`,
    locale: 'en',
    city: LONDON,
    prayers: PRAYERS,
    emailAlerts: true,
    consentedAt: new Date('2026-12-01T00:00:00Z'),
    ...change,
  };
}

export const LISTENER = listenerNamed('listener-1');

export function linkFor(listenerId: ListenerId): AlexaLink {
  return {
    listenerId,
    region: 'EU',
    credentials: {
      accessToken: `access-${listenerId}`,
      refreshToken: `refresh-${listenerId}`,
      expiresAt: new Date('2100-01-01T00:00:00Z'),
    },
  };
}

export const MORNING = new Date('2026-12-25T09:00:00Z');
/** Dhuhr in London on the same day. */
export const DUE = new Date('2026-12-25T12:02:00Z');

export function aPlay(change: Partial<Play> = {}, prayer: Prayer = 'dhuhr'): Play {
  const date = { year: 2026, month: 12, day: 25 };
  return { ...planAzan(LISTENER.id, { prayer, date, at: DUE }), ...change };
}

export function secondsAfter(instant: Date, seconds: number): Date {
  return new Date(instant.getTime() + seconds * 1000);
}

export const silentLogger: Logger = { info: () => undefined, error: () => undefined };

/** How long after it was due each speaker started, in seconds. */
export function secondsLate({ dueAt, startedAt }: Play): Record<string, number> {
  return Object.fromEntries(
    Object.entries(startedAt).map(([deviceId, at]) => [
      deviceId,
      (at.getTime() - dueAt.getTime()) / 1000,
    ]),
  );
}
