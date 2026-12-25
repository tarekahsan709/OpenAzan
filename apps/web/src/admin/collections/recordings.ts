import { readFile } from 'node:fs/promises';
import {
  APIError,
  type CollectionAfterChangeHook,
  type CollectionBeforeDeleteHook,
  type CollectionBeforeValidateHook,
  type CollectionConfig,
} from 'payload';
import { isAdmin } from '../access.ts';
import type { Recording } from '../payload-types.ts';
import { changedByField, noteWhoChanged } from '../publishing/changed-by.ts';
import { publishAzan } from '../publishing/publish-azan.ts';
import {
  inspectRecording,
  UnsuitableRecordingError,
} from '../publishing/inspect-recording.ts';

/** The library of azan recordings. The Azan page decides which of them play. */
export const Recordings: CollectionConfig = {
  slug: 'recordings',
  admin: {
    group: 'Azan',
    hideAPIURL: true,
    useAsTitle: 'title',
    defaultColumns: ['title', 'length', 'updatedAt'],
    description: 'Upload your recordings here, then choose which ones play under Azan.',
  },
  access: { create: isAdmin, read: isAdmin, update: isAdmin, delete: isAdmin },
  upload: {
    // The one format every Echo plays.
    mimeTypes: ['audio/mpeg'],
    hideRemoveFile: true,
    // One at a time, because each needs its own title and permission.
    bulkUpload: false,
    pasteURL: false,
  },
  hooks: {
    beforeValidate: [checkFile],
    beforeChange: [noteWhoChanged],
    afterChange: [publishAgainIfOnAir],
    beforeDelete: [refuseIfOnAir],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      admin: { description: 'Shown on Echos with a screen while it plays.' },
    },
    {
      name: 'rights',
      label: 'Permission to use it',
      type: 'textarea',
      required: true,
      admin: {
        description:
          'Who made this recording, and what lets you play it to others, such as a licence or their written permission.',
      },
    },
    {
      name: 'player',
      type: 'ui',
      admin: {
        components: { Field: '@/admin/collections/recording-player.tsx#RecordingPlayer' },
      },
    },
    {
      name: 'length',
      type: 'text',
      admin: { readOnly: true, position: 'sidebar', description: 'Minutes and seconds.' },
    },
    changedByField,
  ],
};

async function checkFile({
  data = {},
  req,
}: Parameters<CollectionBeforeValidateHook<Recording>>[0]): Promise<Partial<Recording>> {
  if (!req.file) return data;
  // A file sent straight to storage is on disk by now. A smaller one is still in memory.
  const { data: bytes, tempFilePath } = req.file;
  try {
    const { length } = await inspectRecording(
      tempFilePath ? await readFile(tempFilePath) : bytes,
    );
    return { ...data, length };
  } catch (error) {
    if (!(error instanceof UnsuitableRecordingError)) throw error;
    throw new APIError(error.message, 400, null, true);
  }
}

/** An admin may replace the file of a recording that is playing. */
async function publishAgainIfOnAir({
  doc,
  req,
}: Parameters<CollectionAfterChangeHook<Recording>>[0]): Promise<Recording> {
  if (await isOnAir(req, doc.id)) await publishAzan(req);
  return doc;
}

async function refuseIfOnAir({
  id,
  req,
}: Parameters<CollectionBeforeDeleteHook>[0]): Promise<void> {
  if (await isOnAir(req, id)) {
    throw new APIError(
      'This recording is playing at prayer times. Choose another one under Azan first.',
      400,
      null,
      true,
    );
  }
}

async function isOnAir(
  req: Parameters<CollectionBeforeDeleteHook>[0]['req'],
  id: number | string,
): Promise<boolean> {
  const { standard, fajr } = await req.payload.findGlobal({
    slug: 'azan',
    depth: 0,
    req,
  });
  return standard === id || fajr === id;
}
