import type { GlobalConfig } from 'payload';
import { COUNTRY_OPTIONS } from '@/geography/countries.ts';
import { website } from '@/server/website.ts';
import { isAdmin } from '../access.ts';
import type { Timing as TimingDoc } from '../payload-types.ts';
import {
  changedByField,
  noteWhoChanged,
  refuseRestoring,
} from '../publishing/changed-by.ts';
import { toTimingPolicy } from '../publishing/to-timing-policy.ts';
import { ruleFields } from './rule-fields.ts';

/** How prayer times are calculated. Saving this page replans every listener's azans. */
export const Timing: GlobalConfig = {
  slug: 'timing',
  admin: {
    group: 'Azan',
    hideAPIURL: true,
    description:
      'How prayer times are calculated. A change applies to each listener from their next Fajr, never in the middle of a day.',
  },
  access: { read: isAdmin, update: isAdmin },
  versions: { max: 50 },
  hooks: {
    beforeOperation: [refuseRestoring],
    beforeChange: [noteWhoChanged],
    afterChange: [publishTiming],
  },
  fields: [
    ...ruleFields(),
    {
      name: 'countries',
      label: 'Exceptions by country',
      type: 'array',
      labels: { singular: 'Country', plural: 'Countries' },
      admin: {
        description: 'Add a country whose mosques follow another method.',
        initCollapsed: true,
      },
      validate: refuseRepeatedCountries,
      fields: [
        { name: 'country', type: 'select', required: true, options: COUNTRY_OPTIONS },
        ...ruleFields(),
      ],
    },
    {
      name: 'preview',
      type: 'ui',
      admin: {
        components: { Field: '@/admin/globals/timing-preview.tsx#TimingPreview' },
      },
    },
    changedByField,
  ],
};

async function publishTiming({ doc }: { doc: TimingDoc }): Promise<TimingDoc> {
  await website.ports.policies.publish(toTimingPolicy(doc), new Date());
  return doc;
}

function refuseRepeatedCountries(rows: unknown): true | string {
  const countries = ((rows ?? []) as { country?: string }[]).map(
    ({ country }) => country,
  );
  return new Set(countries).size === countries.length || 'A country is listed twice.';
}
