import { Hono } from 'hono';

const REAL_SERVICE = 'https://geocoding-api.open-meteo.com/v1/search';

/** A few cities in Open-Meteo's own format, so that setup and the tests work offline. */
const CITIES = [
  city(
    'London',
    'لندن',
    'England',
    'United Kingdom',
    'GB',
    51.50853,
    -0.12574,
    'Europe/London',
  ),
  city('Cairo', 'القاهرة', 'Cairo', 'Egypt', 'EG', 30.06263, 31.24967, 'Africa/Cairo'),
  city('Dhaka', 'داكا', 'Dhaka', 'Bangladesh', 'BD', 23.7104, 90.40744, 'Asia/Dhaka'),
  city(
    'Istanbul',
    'إسطنبول',
    'Istanbul',
    'Türkiye',
    'TR',
    41.01384,
    28.94966,
    'Europe/Istanbul',
  ),
];

/** Stands in for Open-Meteo's city search, and asks the real one about any other city. */
export function createPretendCities(): Hono {
  const app = new Hono();
  app.get('/v1/search', async (context) => {
    const { name = '', language } = context.req.query();
    const query = name.toLowerCase();
    const results = CITIES.filter(
      (candidate) =>
        candidate.name.toLowerCase().startsWith(query) ||
        candidate.arabicName.startsWith(query),
    ).map(({ arabicName, ...rest }) => ({
      ...rest,
      name: language === 'ar' ? arabicName : rest.name,
    }));
    if (results.length > 0) return context.json({ results });

    const search = new URL(context.req.url).search;
    return fetch(`${REAL_SERVICE}${search}`).catch(() => context.json({ results: [] }));
  });
  return app;
}

function city(
  name: string,
  arabicName: string,
  admin1: string,
  country: string,
  countryCode: string,
  latitude: number,
  longitude: number,
  timezone: string,
) {
  return {
    name,
    arabicName,
    admin1,
    country,
    country_code: countryCode,
    latitude,
    longitude,
    timezone,
  };
}
