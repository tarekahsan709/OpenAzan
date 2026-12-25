import { useTranslations } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { searchCities } from '@/server/search-cities.ts';
import { website } from '@/server/website.ts';
import { chooseCity } from '../actions/setup.ts';
import { Notice } from '../ui/notice.tsx';
import { CitySearchBox } from './city-search-box.tsx';

const MAX_QUERY_LENGTH = 80;

interface CityPickerProps {
  readonly query: string;
  /** Where to go once a city is chosen. */
  readonly page: '/setup' | '/settings';
}

/** Search on top, matches below, and one press to choose. Works without JavaScript too. */
export async function CityPicker({ query, page }: CityPickerProps) {
  const t = await getTranslations('city');
  return (
    <div className="grid gap-5">
      <p className="text-soft-ink">{t('help')}</p>
      <CitySearchBox query={query} label={t('label')} buttonLabel={t('search')} />
      {query.trim().length > 1 && <Matches query={query.trim()} page={page} />}
      <Source />
    </div>
  );
}

async function Matches({ query, page }: CityPickerProps) {
  const t = await getTranslations('city');
  const matches = await searchCities(
    query.slice(0, MAX_QUERY_LENGTH),
    await getLocale(),
  ).catch((error: unknown) => {
    website.ports.logger.error('The city search failed', error);
    return undefined;
  });
  if (!matches) return <Notice tone="bad">{t('problem')}</Notice>;
  if (matches.length === 0) return <p role="status">{t('none', { query })}</p>;

  return (
    <form action={chooseCity} aria-label={t('results')}>
      <input type="hidden" name="page" value={page} />
      <ul className="border-t border-line">
        {matches.map(({ city, area }) => (
          <li key={`${city.latitude},${city.longitude}`} className="border-b border-line">
            <button
              name="city"
              value={JSON.stringify(city)}
              className="grid min-h-14 w-full cursor-pointer content-center py-2 text-start hover:bg-paper"
            >
              <span className="font-medium">{city.name}</span>
              <span className="text-sm text-soft-ink">{area}</span>
            </button>
          </li>
        ))}
      </ul>
    </form>
  );
}

function Source() {
  const t = useTranslations('city');
  return (
    <p className="text-sm text-soft-ink">
      <a href="https://open-meteo.com/en/docs/geocoding-api">{t('source')}</a>
    </p>
  );
}
