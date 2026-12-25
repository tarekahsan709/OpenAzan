import { Hono } from 'hono';

const REAL_SERVICE = 'https://geocoding-api.open-meteo.com/v1/search';

/** A few cities in Open-Meteo's own format, so that setup and the tests work offline. */
const CITIES = [
  {
    name: 'London',
    arabicName: 'لندن',
    admin1: 'England',
    country: 'United Kingdom',
    country_code: 'GB',
    latitude: 51.50853,
    longitude: -0.12574,
    timezone: 'Europe/London',
  },
  {
    name: 'Cairo',
    arabicName: 'القاهرة',
    admin1: 'Cairo',
    country: 'Egypt',
    country_code: 'EG',
    latitude: 30.06263,
    longitude: 31.24967,
    timezone: 'Africa/Cairo',
  },
  {
    name: 'Istanbul',
    arabicName: 'إسطنبول',
    admin1: 'Istanbul',
    country: 'Türkiye',
    country_code: 'TR',
    latitude: 41.01384,
    longitude: 28.94966,
    timezone: 'Europe/Istanbul',
  },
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
