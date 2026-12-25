import type { ListenerId } from '../domain/listener.ts';
import {
  nextStep,
  type Outcome,
  type Play,
  type PlayId,
  type Step,
} from '../domain/play.ts';
import { newlySilent } from '../domain/speaker.ts';
import { unlimited } from './limiter.ts';
import { AlexaUnlinkedError, type Ports, type SensorState } from './ports/index.ts';
import type { UnlinkAlexa } from './unlink-alexa.ts';

type AdvancePlayPorts = Pick<
  Ports,
  'clock' | 'listeners' | 'links' | 'speakers' | 'plays' | 'sensor' | 'mailer' | 'logger'
>;

/** Takes one play through its steps, each at the moment it falls due. */
export class AdvancePlay {
  readonly #ports: AdvancePlayPorts;
  readonly #unlinkAlexa: UnlinkAlexa;

  constructor(ports: AdvancePlayPorts, unlinkAlexa: UnlinkAlexa) {
    this.#ports = ports;
    this.#unlinkAlexa = unlinkAlexa;
  }

  /**
   * Carries out every step due by `until`, waiting for the ones still ahead. Only the work
   * goes through `limit`, never the waiting, so a sleeping play doesn't hold others up.
   */
  async run(id: PlayId, until: Date, limit = unlimited): Promise<void> {
    for (;;) {
      const wakeAt = await limit(() => this.#performDueSteps(id, until));
      if (!wakeAt) return;
      await this.#ports.clock.sleepUntil(wakeAt);
    }
  }

  /** Returns when the next step falls due, or `undefined` if this run is done with the play. */
  async #performDueSteps(id: PlayId, until: Date): Promise<Date | undefined> {
    const { clock, plays } = this.#ports;
    for (;;) {
      // Read the play again each time, because a speaker or another run may have changed it.
      const play = await plays.find(id);
      const step = play && nextStep(play, clock.now());
      if (!step || step.at > until) return undefined;
      if (step.at > clock.now()) return step.at;
      if (!(await this.#perform(step, play))) return undefined;
    }
  }

  /** Returns false if this run has nothing left to do for the play. */
  async #perform(step: Step, play: Play): Promise<boolean> {
    const { clock, plays, logger } = this.#ports;
    const { listenerId, slot } = play.id;
    const now = clock.now();

    switch (step.kind) {
      case 'trip-sensor': {
        // Claim first: a trip that is lost gets a retry, but a trip sent twice can't be undone.
        if (!(await plays.claimTrip(play, now))) return false;
        logger.info('Tripping sensor', {
          slot,
          attempt: play.trippedAt.length + 1,
          lateByMs: now.getTime() - play.dueAt.getTime(),
        });
        const isLinked = await this.#report(listenerId, 'motion', now);
        if (isLinked) await plays.markAccepted(play.id, now);
        return isLinked;
      }
      case 'clear-sensor': {
        // Send first: a sensor stuck on motion would make the next azan late, and clearing it
        // twice does no harm.
        const isLinked = await this.#report(listenerId, 'no-motion', now);
        if (isLinked) await plays.markCleared(play, now);
        return isLinked;
      }
      case 'close':
        await this.#close(play, step.outcome);
        return false;
    }
  }

  /** Returns false if the account turned out to be unlinked, in which case it is forgotten. */
  async #report(listenerId: ListenerId, state: SensorState, at: Date): Promise<boolean> {
    const { links, sensor } = this.#ports;
    try {
      const link = await links.find(listenerId);
      if (!link) throw new AlexaUnlinkedError('The account is no longer linked');
      await sensor.report(link, state, at);
      return true;
    } catch (error) {
      if (!(error instanceof AlexaUnlinkedError)) throw error;
      await this.#unlinkAlexa.afterRefusal(listenerId);
      return false;
    }
  }

  async #close(play: Play, outcome: Outcome): Promise<void> {
    const { plays, logger } = this.#ports;
    // Only the run that closes the play goes on, so a listener never gets two emails.
    if (!(await plays.close(play.id, outcome))) return;
    logger.info('Play closed', { slot: play.id.slot, outcome });
    // If we never got through to Alexa, the fault is ours and no speaker is to blame.
    if (play.acceptedAt) await this.#raiseAlarm(play);
  }

  /** Tells the listener, once, about speakers that have just gone silent. */
  async #raiseAlarm(play: Play): Promise<void> {
    const { id, prayer, dueAt } = play;
    const { listeners, speakers, mailer, logger } = this.#ports;
    if (!prayer) return;
    const silent = newlySilent(await speakers.list(id.listenerId), play);
    if (silent.length === 0) return;

    // Email first: if that fails, the next missed azan tries again.
    const listener = await listeners.find(id.listenerId);
    if (listener?.emailAlerts && listener.city) {
      const { city } = listener;
      await mailer.sendMissedAzan(listener, { prayer, dueAt, city, speakers: silent });
      logger.info('Sent a missed-azan email', { slot: id.slot, speakers: silent.length });
    }
    await speakers.markSilent(
      silent.map((speaker) => speaker.id),
      dueAt,
    );
  }
}
