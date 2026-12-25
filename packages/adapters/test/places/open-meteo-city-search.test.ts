import { describe, expect, it } from 'vitest';
import { OpenMeteoCitySearch } from '../../src/places/index.ts';
import { fakeFetch, sentTo } from '../support/fake-fetch.ts';

/** From https://geocoding-api.open-meteo.com/v1/search?name=London&count=2&language=ar */
const LONDON_IN_ARABIC = {
  results: [
    {
      id: 2643743,
      name: 'لندن',
      latitude: 51.50853,
      longitude: -0.12574,
      feature_code: 'PPLC',
      country_code: 'GB',
      timezone: 'Europe/London',
      country: 'المملكة المتحدة',
      admin1: 'إنجلترا',
    },
    { id: 1, name: 'Nowhere', latitude: 0, longitude: 0 },
  ],
};

describe('OpenMeteoCitySearch', () => {
  it("finds cities in the listener's language, rounded to the city", async () => {
    const fetch = fakeFetch({ status: 200, body: LONDON_IN_ARABIC });

    expect(
      await new OpenMeteoCitySearch(undefined, fetch).search(' London ', 'ar'),
    ).toEqual([
      {
        city: {
          name: 'لندن',
          country: 'GB',
          latitude: 51.51,
          longitude: -0.13,
          timeZone: 'Europe/London',
        },
        area: 'إنجلترا, المملكة المتحدة',
      },
    ]);
    expect(sentTo(fetch).url).toContain('name=London&count=8&language=ar');
  });

  it('finds nothing for a city that does not exist, or a single letter', async () => {
    const fetch = fakeFetch({ status: 200, body: { generationtime_ms: 0.2 } });
    const cities = new OpenMeteoCitySearch(undefined, fetch);

    expect(await cities.search('Xyzzy', 'en')).toEqual([]);
    expect(await cities.search('L', 'en')).toEqual([]);
    expect(fetch).toHaveBeenCalledOnce();
  });
});
