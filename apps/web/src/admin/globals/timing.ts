import type { Field, GlobalConfig } from 'payload';
import { PRAYERS } from '@openazan/times';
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
import { ASR_OPTIONS, HIGH_LATITUDE_OPTIONS, METHOD_OPTIONS } from './timing-options.ts';

const MAX_OFFSET_MINUTES = 60;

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
    afterChange: [
      async ({ doc }: { doc: TimingDoc }) => {
        await website.ports.policies.publish(toTimingPolicy(doc), new Date());
        return doc;
      },
    ],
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
      validate: (rows) => {
        const countries = (rows as { country?: string }[] | null)?.map(
          ({ country }) => country,
        );
        return (
          new Set(countries).size === (countries?.length ?? 0) ||
          'A country is listed twice.'
        );
      },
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

function ruleFields(): Field[] {
  return [
    {
      // No default, so that somebody chooses it on purpose before azans go out.
      name: 'method',
      label: 'Calculation method',
      type: 'select',
      required: true,
      options: METHOD_OPTIONS,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'asr',
          label: 'Asr',
          type: 'select',
          required: true,
          defaultValue: 'standard',
          options: ASR_OPTIONS,
        },
        {
          name: 'highLatitude',
          label: 'Where summer nights stay light',
          type: 'select',
          required: true,
          defaultValue: 'seventh-of-the-night',
          options: HIGH_LATITUDE_OPTIONS,
        },
      ],
    },
    {
      name: 'offsets',
      label: 'Adjustments in minutes',
      type: 'group',
      admin: {
        description:
          'Moves a prayer to match a local timetable. Use a minus sign to make it earlier.',
      },
      fields: [
        {
          type: 'row',
          fields: PRAYERS.map((prayer) => ({
            name: prayer,
            type: 'number',
            min: -MAX_OFFSET_MINUTES,
            max: MAX_OFFSET_MINUTES,
            defaultValue: 0,
            admin: { step: 1, width: '20%' },
            validate: (minutes: number | null | undefined) =>
              Number.isInteger(minutes ?? 0) &&
              Math.abs(minutes ?? 0) <= MAX_OFFSET_MINUTES
                ? true
                : `Enter whole minutes, up to ${MAX_OFFSET_MINUTES}.`,
          })),
        },
      ],
    },
  ];
}
