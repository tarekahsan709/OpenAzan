import { z } from 'zod';
import type { City, Locale } from '@openazan/core';

export const OPEN_METEO_URL = 'https://geocoding-api.open-meteo.com';
const TIMEOUT_MS = 5000;
const MAX_RESULTS = 8;
/** Too short to mean anything, and Open-Meteo returns nothing useful for it either. */
const MIN_QUERY_LENGTH = 2;

const searchResponse = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        timezone: z.string().optional(),
        country_code: z.string().optional(),
        country: z.string().optional(),
        admin1: z.string().optional(),
      }),
    )
    .default([]),
});

export interface CityMatch {
  readonly city: City;
  /** Tells apart cities with the same name, such as `Ontario, Canada`. */
  readonly area: string;
}

/**
 * Finds cities by name, in the listener's language, with GeoNames data served by Open-Meteo.
 * https://open-meteo.com/en/docs/geocoding-api
 */
export class OpenMeteoCitySearch {
  readonly #baseUrl: string;
  readonly #fetch: typeof fetch;

  constructor(
    baseUrl: string = OPEN_METEO_URL,
    fetchImplementation: typeof fetch = fetch,
  ) {
    this.#baseUrl = baseUrl;
    this.#fetch = fetchImplementation;
  }

  async search(query: string, locale: Locale): Promise<CityMatch[]> {
    const name = query.trim();
    if (name.length < MIN_QUERY_LENGTH) return [];

    const parameters = new URLSearchParams({
      name,
      count: String(MAX_RESULTS),
      language: locale,
      format: 'json',
    });
    const response = await this.#fetch(
      `${this.#baseUrl}/v1/search?${parameters.toString()}`,
      {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      },
    );
    if (!response.ok) throw new Error(`City search failed: ${response.status}`);

    const { results } = searchResponse.parse(await response.json());
    return results.flatMap(({ timezone, country_code: country, ...result }) => {
      if (!timezone || !country) return [];
      return [
        {
          city: {
            name: result.name,
            country,
            latitude: roundToCity(result.latitude),
            longitude: roundToCity(result.longitude),
            timeZone: timezone,
          },
          area: [result.admin1, result.country].filter(Boolean).join(', '),
        },
      ];
    });
  }
}

/** About a kilometre, which changes prayer times by a few seconds at most. */
function roundToCity(degrees: number): number {
  return Math.round(degrees * 100) / 100;
}
