import type { ListenerId } from '../../domain/listener.ts';
import type { Outcome, Play, PlayId } from '../../domain/play.ts';

export interface ReplaceFrom {
  readonly now: Date;
  readonly fromDate: string;
  /** The listener has travelled, so a prayer they have heard today may come round again. */
  readonly hasMoved?: boolean;
}

/**
 * Stores plays. Several runs can overlap, so `claimTrip` and `close` succeed for only one
 * caller, and every other write touches only its own field.
 */
export interface PlayRepository {
  /**
   * Adds the given azans. Those already planned give way if they are still ahead at `now` and
   * fall on `fromDate` (`2026-12-25`) or later. A play whose sensor has tripped never changes,
   * unless `hasMoved` and the new one is another azan. See `ANOTHER_AZAN_AFTER_MS`.
   */
  schedule(
    listenerId: ListenerId,
    plays: readonly Play[],
    replace: ReplaceFrom,
  ): Promise<void>;
  add(play: Play): Promise<void>;
  find(id: PlayId): Promise<Play | undefined>;
  /** Plays of any listener that aren't closed and are due before `instant`. */
  findOpenDueBefore(instant: Date): Promise<PlayId[]>;
  /** One listener's plays that fell due in the given period, oldest first. */
  listBetween(listenerId: ListenerId, from: Date, to: Date): Promise<Play[]>;
  /** Records a trip before it is sent. Returns false if another run got there first. */
  claimTrip(play: Play, at: Date): Promise<boolean>;
  /** Notes the first time that Alexa accepted a trip. */
  markAccepted(id: PlayId, at: Date): Promise<void>;
  markCleared(play: Play, at: Date): Promise<void>;
  markOpened(id: PlayId, deviceId: string, at: Date): Promise<void>;
  markStarted(id: PlayId, deviceId: string, at: Date): Promise<void>;
  /** Returns false if another run has closed it already. */
  close(id: PlayId, outcome: Outcome): Promise<boolean>;
  /** Drops every play that isn't closed, also one that is under way. */
  removeOpen(listenerId: ListenerId): Promise<void>;
  removeDueBefore(instant: Date): Promise<void>;
}
