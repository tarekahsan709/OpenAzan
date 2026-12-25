import type { Prayer } from '@openazan/times';

/** Fajr has its own recording because its azan has an extra line. */
export type Recording = 'fajr' | 'standard';

export function recordingFor(prayer: Prayer): Recording {
  return prayer === 'fajr' ? 'fajr' : 'standard';
}
