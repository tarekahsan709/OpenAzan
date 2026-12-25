import type { HomeId } from '../../domain/home.ts';
import type { PlayId } from '../../domain/play.ts';

/**
 * Alexa hands this token back with every playback event, so it carries the play's ID.
 * It holds no personal data: a home ID is our own opaque hash.
 */
export function toPlaybackToken({ homeId, slot }: PlayId): string {
  return `${homeId}/${slot}`;
}

export function parsePlaybackToken(token: string): PlayId | undefined {
  const separator = token.indexOf('/');
  if (separator < 1) return undefined;
  return {
    homeId: token.slice(0, separator) as HomeId,
    slot: token.slice(separator + 1),
  };
}
