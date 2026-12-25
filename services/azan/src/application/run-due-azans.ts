import type { HomeId } from '../domain/home.ts';
import { nextStep, type Play, type PlayId, type Step } from '../domain/play.ts';
import {
  HomeUnlinkedError,
  type Clock,
  type HomeRepository,
  type Logger,
  type MotionSensor,
  type PlayRepository,
  type SensorState,
} from './ports.ts';
import type { UnlinkHome } from './unlink-home.ts';

/**
 * How far ahead one run looks. Runs start a minute apart but at no fixed second, so each
 * waits for the plays due before the next run is sure to be up. The overlap is harmless,
 * because only one run can claim a trip.
 */
const LOOK_AHEAD_MS = 75_000;

export interface RunDueAzansDependencies {
  readonly clock: Clock;
  readonly homes: HomeRepository;
  readonly plays: PlayRepository;
  readonly sensor: MotionSensor;
  readonly unlinkHome: UnlinkHome;
  readonly logger: Logger;
}

/** Carries out every step that falls due in the next minute, at the moment it is due. */
export class RunDueAzans {
  readonly #deps: RunDueAzansDependencies;

  constructor(deps: RunDueAzansDependencies) {
    this.#deps = deps;
  }

  async run(): Promise<void> {
    const { clock, plays, logger } = this.#deps;
    const until = new Date(clock.now().getTime() + LOOK_AHEAD_MS);

    const open = await plays.findOpenDueBefore(until);
    if (open.length === 0) return;

    let failures = 0;
    await Promise.all(
      open.map(async (id) => {
        try {
          await this.#advance(id, until);
        } catch (error) {
          failures += 1;
          logger.error('Azan step failed', error, { slot: id.slot });
        }
      }),
    );

    // One home's failure never stops another's azan, but the run must still count as failed.
    if (failures > 0) {
      throw new Error(`${failures} of ${open.length} azans had a failed step`);
    }
  }

  async #advance(id: PlayId, until: Date): Promise<void> {
    const { clock, plays } = this.#deps;

    for (;;) {
      // Read the play again each time, because a speaker or another run may have changed it.
      const play = await plays.find(id);
      const step = play && nextStep(play, clock.now());
      if (!step || step.at > until) return;

      if (step.at > clock.now()) {
        await clock.sleepUntil(step.at);
      } else if (!(await this.#perform(step, play))) {
        return;
      }
    }
  }

  /** Returns false if this run has nothing left to do for the play. */
  async #perform(step: Step, play: Play): Promise<boolean> {
    const { clock, plays, logger } = this.#deps;
    const now = clock.now();

    switch (step.kind) {
      case 'trip-sensor': {
        // Claim first: a trip that is lost gets a retry, but a trip sent twice can't be undone.
        if (!(await plays.claimTrip(play, now))) return false;
        logger.info('Tripping sensor', {
          slot: play.id.slot,
          attempt: play.trippedAt.length + 1,
          lateByMs: now.getTime() - play.dueAt.getTime(),
        });
        return this.#report(play.id.homeId, 'motion', now);
      }
      case 'clear-sensor': {
        // Send first: a sensor stuck on motion would make the next azan late, and clearing it
        // twice does no harm.
        const isLinked = await this.#report(play.id.homeId, 'no-motion', now);
        if (isLinked) await plays.markCleared(play, now);
        return isLinked;
      }
      case 'close':
        await plays.close(play.id, step.outcome);
        logger.info('Azan closed', { slot: play.id.slot, outcome: step.outcome });
        return false;
    }
  }

  /** Returns false if the home turned out to be unlinked, in which case it is forgotten. */
  async #report(homeId: HomeId, state: SensorState, at: Date): Promise<boolean> {
    try {
      const home = await this.#deps.homes.find(homeId);
      if (!home) throw new HomeUnlinkedError('The home is no longer linked');
      await this.#deps.sensor.report(home, state, at);
      return true;
    } catch (error) {
      if (!(error instanceof HomeUnlinkedError)) throw error;
      await this.#deps.unlinkHome.run(homeId);
      return false;
    }
  }
}
