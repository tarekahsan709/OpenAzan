import type { City } from '@openazan/core';

/** Cities that show how differently the same rules turn out around the world. */
export const SAMPLE_CITIES = [
  city('Makkah', 'SA', 21.42, 39.83, 'Asia/Riyadh'),
  city('Cairo', 'EG', 30.04, 31.24, 'Africa/Cairo'),
  city('Dhaka', 'BD', 23.81, 90.41, 'Asia/Dhaka'),
  city('Istanbul', 'TR', 41.01, 28.98, 'Europe/Istanbul'),
  city('Jakarta', 'ID', -6.21, 106.85, 'Asia/Jakarta'),
  city('Karachi', 'PK', 24.86, 67.01, 'Asia/Karachi'),
  city('Lagos', 'NG', 6.52, 3.38, 'Africa/Lagos'),
  city('London', 'GB', 51.51, -0.13, 'Europe/London'),
  city('New York', 'US', 40.71, -74.01, 'America/New_York'),
  city('Oslo', 'NO', 59.91, 10.75, 'Europe/Oslo'),
  city('Sydney', 'AU', -33.87, 151.21, 'Australia/Sydney'),
] as const satisfies readonly [City, ...City[]];

function city(
  name: string,
  country: string,
  latitude: number,
  longitude: number,
  timeZone: string,
): City {
  return { name, country, latitude, longitude, timeZone };
}
