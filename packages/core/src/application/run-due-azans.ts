import type { AdvancePlay } from './advance-play.ts';
import { createLimiter } from './limiter.ts';
import type { Ports } from './ports/index.ts';

/**
 * How far ahead one run looks. Runs start a minute apart but at no fixed second, so each
 * waits for the plays due before the next run is sure to be up. The overlap is harmless,
 * because only one run can claim a trip.
 */
const LOOK_AHEAD_MS = 75_000;

/** A whole city shares its Maghrib, so this keeps thousands of homes from acting at once. */
const PLAYS_AT_ONCE = 200;

/** Carries out every step that falls due in the next minute, at the moment it is due. */
export class RunDueAzans {
  readonly #ports: Pick<Ports, 'clock' | 'plays' | 'monitor' | 'logger'>;
  readonly #advancePlay: AdvancePlay;

  constructor(
    ports: Pick<Ports, 'clock' | 'plays' | 'monitor' | 'logger'>,
    advancePlay: AdvancePlay,
  ) {
    this.#ports = ports;
    this.#advancePlay = advancePlay;
  }

  async run(): Promise<void> {
    const { clock, plays, monitor, logger } = this.#ports;
    const now = clock.now();
    const until = new Date(now.getTime() + LOOK_AHEAD_MS);
    await monitor.beat('sender', now);

    const open = await plays.findOpenDueBefore(until);
    const limit = createLimiter(PLAYS_AT_ONCE);
    const results = await Promise.all(
      open.map(async (id) => {
        try {
          await this.#advancePlay.run(id, until, limit);
          return true;
        } catch (error) {
          logger.error('A play could not advance', error, { slot: id.slot });
          return false;
        }
      }),
    );

    // One listener's failure never stops another's azan, but the run must still count as failed.
    const failures = results.filter((succeeded) => !succeeded).length;
    if (failures > 0) throw new Error(`${failures} of ${open.length} plays failed`);
  }
}
