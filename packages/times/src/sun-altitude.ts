import { calendarDateAt } from './calendar-date.ts';
import type { Place } from './place.ts';

const DEGREES = Math.PI / 180;
const MINUTES_PER_DEGREE = 4;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * How high the sun stands above the horizon, in degrees. Negative means it is below.
 *
 * Good to about half a degree, which is plenty for a drawing. Prayer times don't use it.
 * https://gml.noaa.gov/grad/solcalc/solareqns.PDF
 */
export function sunAltitude(place: Place, at: Date): number {
  const { year } = calendarDateAt(at, 'UTC');
  const dayOfYear = (at.getTime() - Date.UTC(year, 0, 1)) / DAY_MS;
  const angle = (2 * Math.PI * (dayOfYear - 0.5)) / 365;

  const declination =
    0.006918 -
    0.399912 * Math.cos(angle) +
    0.070257 * Math.sin(angle) -
    0.006758 * Math.cos(2 * angle) +
    0.000907 * Math.sin(2 * angle) -
    0.002697 * Math.cos(3 * angle) +
    0.00148 * Math.sin(3 * angle);
  const equationOfTimeMinutes =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(angle) -
      0.032077 * Math.sin(angle) -
      0.014615 * Math.cos(2 * angle) -
      0.040849 * Math.sin(2 * angle));

  const minutesOfDay = (((at.getTime() % DAY_MS) + DAY_MS) % DAY_MS) / 60_000;
  const solarMinutes =
    minutesOfDay + equationOfTimeMinutes + MINUTES_PER_DEGREE * place.longitude;
  const hourAngle = (solarMinutes / MINUTES_PER_DEGREE - 180) * DEGREES;

  const latitude = place.latitude * DEGREES;
  const sine =
    Math.sin(latitude) * Math.sin(declination) +
    Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle);
  return Math.asin(sine) / DEGREES;
}
