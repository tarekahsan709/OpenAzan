import { unstable_cache } from 'next/cache';
import { website } from './website.ts';

const MONTH_SECONDS = 30 * 24 * 60 * 60;

/** Cities rarely move, so the same search is only sent on once a month. */
export const searchCities = unstable_cache(
  (query: string, locale: 'en' | 'ar') => website.citySearch.search(query, locale),
  ['city-search'],
  { revalidate: MONTH_SECONDS },
);
