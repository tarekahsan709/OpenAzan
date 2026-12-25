import type { AdvancePlay } from './advance-play.ts';
import { forEachAtMost } from './for-each-at-most.ts';
import type { Ports } from './ports.ts';

/**
 * How far ahead one run looks. Runs start a minute apart but at no fixed second, so each
 * waits for the plays due before the next run is sure to be up. The overlap is harmless,
 * because only one run can claim a trip.
 */
const LOOK_AHEAD_MS = 75_000;

/** Enough for a whole city's Maghrib at once, without opening a connection for each home. */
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
    await monitor.beat(now);

    const open = await plays.findOpenDueBefore(until);
    let failures = 0;
    await forEachAtMost(PLAYS_AT_ONCE, open, async (id) => {
      try {
        await this.#advancePlay.run(id, until);
      } catch (error) {
        failures += 1;
        logger.error('A play could not advance', error, { slot: id.slot });
      }
    });

    // One listener's failure never stops another's azan, but the run must still count as failed.
    if (failures > 0) throw new Error(`${failures} of ${open.length} plays failed`);
  }
}
