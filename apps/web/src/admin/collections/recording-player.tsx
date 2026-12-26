'use client';

import { useDocumentInfo } from '@payloadcms/ui';

/** Lets an admin listen to what they have uploaded. */
export function RecordingPlayer() {
  const { data } = useDocumentInfo();
  if (typeof data?.url !== 'string') return null;
  return (
    <div className="field-type">
      <span className="field-label">Listen</span>
      <audio controls preload="none" src={data.url} style={{ width: '100%' }} />
    </div>
  );
}
