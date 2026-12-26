import { describe, expect, it } from 'vitest';
import { prayerTimesOn, sunAltitude, type Place, type TimingRule } from '../src/index.ts';

const RULE: TimingRule = {
  method: 'muslim-world-league',
  asr: 'standard',
  highLatitude: 'twilight-angle',
  offsets: {},
};
const places: [string, Place][] = [
  ['Makkah', { latitude: 21.42, longitude: 39.83, timeZone: 'Asia/Riyadh' }],
  ['London', { latitude: 51.51, longitude: -0.13, timeZone: 'Europe/London' }],
  ['Sydney', { latitude: -33.87, longitude: 151.21, timeZone: 'Australia/Sydney' }],
  ['New York', { latitude: 40.71, longitude: -74.01, timeZone: 'America/New_York' }],
];

/** Prayer times come from a separate, exact calculation, so the two should agree. */
describe.each(places)('the sun over %s', (_, place) => {
  // Not in June or July, when London's nights are too light for these angles to be reached.
  it.each([1, 3, 9, 12])('is where the prayer times say it is, in month %i', (month) => {
    const times = prayerTimesOn({ year: 2026, month, day: 15 }, place, RULE);
    const altitudeAt = (prayer: string) =>
      sunAltitude(place, times.find((time) => time.prayer === prayer)!.at);

    // Sunset is when the top of the sun touches the horizon.
    expect(Math.abs(altitudeAt('maghrib') + 0.8)).toBeLessThan(0.6);
    // The Muslim World League puts Fajr at 18 degrees below, and Isha at 17.
    expect(Math.abs(altitudeAt('fajr') + 18)).toBeLessThan(0.6);
    expect(Math.abs(altitudeAt('isha') + 17)).toBeLessThan(0.6);

    const noon = times.find(({ prayer }) => prayer === 'dhuhr')!.at;
    const anHourFromNoon = (hours: number) =>
      sunAltitude(place, new Date(noon.getTime() + hours * 3_600_000));
    expect(altitudeAt('dhuhr')).toBeGreaterThan(anHourFromNoon(-1));
    expect(altitudeAt('dhuhr')).toBeGreaterThan(anHourFromNoon(1));
  });
});
