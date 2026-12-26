import type { GlobalConfig } from 'payload';
import { isAdmin } from '../access.ts';
import {
  changedByField,
  noteWhoChanged,
  refuseRestoring,
} from '../publishing/changed-by.ts';
import { publishAzan } from '../publishing/publish-azan.ts';

/** Which recordings play. Saving this page puts them on air. */
export const Azan: GlobalConfig = {
  slug: 'azan',
  admin: {
    group: 'Azan',
    hideAPIURL: true,
    description: 'What listeners hear. A change applies from the next prayer.',
  },
  access: { read: isAdmin, update: isAdmin },
  versions: { max: 50 },
  hooks: {
    beforeOperation: [refuseRestoring],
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
      // Not `required`, which the database would hold every old version to as well. Then a
      // recording that has ever been on air could never be deleted.
      validate: (recording: unknown) => Boolean(recording) || 'Choose a recording.',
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
