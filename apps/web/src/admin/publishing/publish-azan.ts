import type { PayloadRequest } from 'payload';
import { RECORDING_KINDS } from '@openazan/core';
import { website } from '@/server/website.ts';

/**
 * Puts the recordings chosen on the Azan page on air. The azan service reads its own copy, so
 * nothing an admin does here can disturb it halfway.
 */
export async function publishAzan(req: PayloadRequest): Promise<void> {
  const { recordings } = website.ports;
  const chosen = await req.payload.findGlobal({ slug: 'azan', depth: 1, req });

  for (const kind of RECORDING_KINDS) {
    const recording = chosen[kind];
    const fileKey = typeof recording === 'object' && recording?.filename;
    if (fileKey) {
      await recordings.publish({ kind, title: recording.title, fileKey }, new Date());
    } else {
      await recordings.withdraw(kind);
    }
  }
}
