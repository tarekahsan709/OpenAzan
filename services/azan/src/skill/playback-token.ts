import type { ListenerId, PlayId } from '@openazan/core';

/**
 * Alexa hands this token back with every playback event, so it carries the play's ID.
 * It holds no personal data: a listener ID is random.
 */
export function toPlaybackToken({ listenerId, slot }: PlayId): string {
  return `${listenerId}/${slot}`;
}

export function parsePlaybackToken(token: string): PlayId | undefined {
  const separator = token.indexOf('/');
  if (separator < 1) return undefined;
  return {
    listenerId: token.slice(0, separator) as ListenerId,
    slot: token.slice(separator + 1),
  };
}
