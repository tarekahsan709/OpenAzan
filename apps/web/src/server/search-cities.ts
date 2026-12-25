import type { Locale } from '@openazan/core';
import { unstable_cache } from 'next/cache';
import { mayDoMore } from './per-minute-limit.ts';
import { readSession } from './session.ts';
import { website } from './website.ts';

const MONTH_SECONDS = 30 * 24 * 60 * 60;

/** Cities rarely move, so the same search is only sent on once a month. */
const search = unstable_cache(
  (query: string, locale: Locale) => website.citySearch.search(query, locale),
  ['city-search'],
  { revalidate: MONTH_SECONDS },
);

/** The free city search has a daily limit that everyone shares, so nobody may use it all. */
export async function searchCities(query: string, locale: Locale) {
  const { listenerId = '' } = await readSession();
  if (!mayDoMore(listenerId)) throw new Error('One listener searches too often');
  return search(query, locale);
}
