import type { City } from '@openazan/core';

/** Cities that show how differently the same rules turn out around the world. */
export const SAMPLE_CITIES = [
  {
    name: 'Makkah',
    country: 'SA',
    latitude: 21.42,
    longitude: 39.83,
    timeZone: 'Asia/Riyadh',
  },
  {
    name: 'Cairo',
    country: 'EG',
    latitude: 30.04,
    longitude: 31.24,
    timeZone: 'Africa/Cairo',
  },
  {
    name: 'Dhaka',
    country: 'BD',
    latitude: 23.81,
    longitude: 90.41,
    timeZone: 'Asia/Dhaka',
  },
  {
    name: 'Istanbul',
    country: 'TR',
    latitude: 41.01,
    longitude: 28.98,
    timeZone: 'Europe/Istanbul',
  },
  {
    name: 'Jakarta',
    country: 'ID',
    latitude: -6.21,
    longitude: 106.85,
    timeZone: 'Asia/Jakarta',
  },
  {
    name: 'Karachi',
    country: 'PK',
    latitude: 24.86,
    longitude: 67.01,
    timeZone: 'Asia/Karachi',
  },
  {
    name: 'Lagos',
    country: 'NG',
    latitude: 6.52,
    longitude: 3.38,
    timeZone: 'Africa/Lagos',
  },
  {
    name: 'London',
    country: 'GB',
    latitude: 51.51,
    longitude: -0.13,
    timeZone: 'Europe/London',
  },
  {
    name: 'New York',
    country: 'US',
    latitude: 40.71,
    longitude: -74.01,
    timeZone: 'America/New_York',
  },
  {
    name: 'Oslo',
    country: 'NO',
    latitude: 59.91,
    longitude: 10.75,
    timeZone: 'Europe/Oslo',
  },
  {
    name: 'Sydney',
    country: 'AU',
    latitude: -33.87,
    longitude: 151.21,
    timeZone: 'Australia/Sydney',
  },
] as const satisfies readonly [City, ...City[]];
