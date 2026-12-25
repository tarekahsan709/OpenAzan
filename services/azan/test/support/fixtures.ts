import type { Place, Prayer, TimingRule } from '@openazan/times';
import type { Logger } from '../../src/application/ports.ts';
import type { Home, HomeId } from '../../src/domain/home.ts';
import { planPlay, type Play } from '../../src/domain/play.ts';

export const LONDON: Place = {
  latitude: 51.5074,
  longitude: -0.1278,
  timeZone: 'Europe/London',
};

export const TIMING: TimingRule = {
  method: 'muslim-world-league',
  asr: 'standard',
  highLatitude: 'seventh-of-the-night',
  offsets: {},
};

export const HOME = homeNamed('home-1');

export function homeNamed(id: string): Home {
  return {
    id: id as HomeId,
    credentials: {
      accessToken: `access-${id}`,
      refreshToken: `refresh-${id}`,
      expiresAt: new Date('2100-01-01T00:00:00Z'),
    },
  };
}

export const DUE = new Date('2026-12-25T12:02:00Z');

export function aPlay(change: Partial<Play> = {}, prayer: Prayer = 'dhuhr'): Play {
  const date = { year: 2026, month: 12, day: 25 };
  return { ...planPlay(HOME.id, { prayer, date, at: DUE }), ...change };
}

export function secondsAfter(instant: Date, seconds: number): Date {
  return new Date(instant.getTime() + seconds * 1000);
}

export const silentLogger: Logger = { info: () => undefined, error: () => undefined };
