import type { ListenerId } from './listener.ts';
import type { Play } from './play.ts';

export type SpeakerId = string & { readonly __brand: 'SpeakerId' };

/** An Echo that has opened the skill at least once. */
export interface Speaker {
  readonly id: SpeakerId;
  readonly listenerId: ListenerId;
  /** Alexa's ID for the device. It comes without a name, so the listener gives it one. */
  readonly deviceId: string;
  readonly name?: string;
  readonly firstSeenAt: Date;
  /** The first azan it missed since it last played. Missing while all is well. */
  readonly silentSince?: Date;
}

/**
 * The speakers that a closed azan shows to have just gone silent.
 *
 * Speakers that were silent already are left out, so a listener hears about an outage once,
 * however many azans it lasts.
 */
export function newlySilent(
  speakers: readonly Speaker[],
  play: Pick<Play, 'dueAt' | 'startedAt'>,
): Speaker[] {
  return speakers.filter(
    (speaker) =>
      !speaker.silentSince &&
      speaker.firstSeenAt < play.dueAt &&
      !(speaker.deviceId in play.startedAt),
  );
}
