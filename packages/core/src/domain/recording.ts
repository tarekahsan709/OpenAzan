import type { Prayer } from '@openazan/times';

/** Fajr has its own recording, because its azan has an extra line. */
export const RECORDING_KINDS = ['fajr', 'standard'] as const;
export type RecordingKind = (typeof RECORDING_KINDS)[number];

/** A recording an admin has put on air. */
export interface PublishedRecording {
  readonly kind: RecordingKind;
  readonly title: string;
  /** Where the file is in storage. */
  readonly fileKey: string;
}

export function recordingKindFor(prayer: Prayer | undefined): RecordingKind {
  return prayer === 'fajr' ? 'fajr' : 'standard';
}
