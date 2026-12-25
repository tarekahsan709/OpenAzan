import type { GlobalConfig } from 'payload';
import { isAdmin } from '../access.ts';
import { changedByField, noteWhoChanged } from './changed-by.ts';
import { publishAzan } from '../publishing/publish-azan.ts';

/** Which recordings play. Saving this page puts them on air. */
export const Azan: GlobalConfig = {
  slug: 'azan',
  admin: {
    group: 'Azan',
    description: 'What listeners hear. A change applies from the next prayer.',
  },
  access: { read: isAdmin, update: isAdmin },
  versions: { max: 50 },
  hooks: {
    beforeChange: [noteWhoChanged],
    afterChange: [
      async ({ doc, req }) => {
        await publishAzan(req);
        return doc as unknown;
      },
    ],
  },
  fields: [
    {
      name: 'standard',
      label: 'For most prayers',
      type: 'relationship',
      relationTo: 'recordings',
      required: true,
      admin: {
        description: 'Plays at Dhuhr, Asr, Maghrib and Isha, and when a listener tests.',
      },
    },
    {
      name: 'fajr',
      label: 'For Fajr',
      type: 'relationship',
      relationTo: 'recordings',
      admin: {
        description:
          'The azan of Fajr has an extra line. If you leave this empty, Fajr gets the recording above.',
      },
    },
    changedByField,
  ],
};
