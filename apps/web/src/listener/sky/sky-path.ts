import type { City } from '@openazan/core';
import { sunAltitude } from '@openazan/times';

const DAY_MS = 24 * 60 * 60 * 1000;
const SAMPLES = 96;

/** Where the horizon runs, and the highest and lowest the sun is drawn, in percent from the top. */
export const HORIZON = 68;
const HIGHEST = 8;
const LOWEST = 94;

export interface SkyPoint {
  /** Percent of the day that has passed. */
  readonly x: number;
  /** Percent from the top of the picture. */
  readonly y: number;
}

export interface SkyPath {
  readonly points: readonly SkyPoint[];
  readonly at: (instant: Date) => SkyPoint;
}

/** Traces the sun over one city on the local day that `day` falls on, from midnight on. */
export function traceSun(city: City, day: Date): SkyPath {
  const midnight = startOfDay(city, day);
  const instants = Array.from(
    { length: SAMPLES + 1 },
    (_, index) => new Date(midnight.getTime() + (index / SAMPLES) * DAY_MS),
  );
  // Near the poles the sun may stay low all day. It still needs some height to be drawn.
  const peak = Math.max(5, ...instants.map((instant) => sunAltitude(city, instant)));

  const at = (instant: Date): SkyPoint => ({
    x: ((instant.getTime() - midnight.getTime()) / DAY_MS) * 100,
    y: toHeight(sunAltitude(city, instant), peak),
  });
  return { points: instants.map(at), at };
}

function toHeight(altitude: number, peak: number): number {
  const percentPerDegree = (HORIZON - HIGHEST) / peak;
  if (altitude >= 0) return HORIZON - altitude * percentPerDegree;
  // Sinks through the horizon at the same angle, then levels out, so that Fajr and Isha show.
  const depth = LOWEST - HORIZON;
  return HORIZON + depth * (1 - Math.exp((altitude * percentPerDegree) / depth));
}

/** Midnight in the city, found by stepping back from the current local time. */
function startOfDay({ timeZone }: City, day: Date): Date {
  const midnight = new Date(day.getTime() - sinceMidnight(day, timeZone));
  // On the day the clocks change, that can miss by an hour in either direction.
  const miss = sinceMidnight(midnight, timeZone);
  return new Date(midnight.getTime() - (miss > DAY_MS / 2 ? miss - DAY_MS : miss));
}

/** What a clock on the wall shows, in milliseconds after midnight. */
function sinceMidnight(instant: Date, timeZone: string): number {
  const [hours = 0, minutes = 0, seconds = 0] = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    timeStyle: 'medium',
  })
    .format(instant)
    .split(':')
    .map(Number);
  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + (instant.getTime() % 1000);
}
