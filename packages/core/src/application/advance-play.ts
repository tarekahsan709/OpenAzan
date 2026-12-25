import type { ListenerId } from '../domain/listener.ts';
import {
  nextStep,
  type Outcome,
  type Play,
  type PlayId,
  type Step,
} from '../domain/play.ts';
import { newlySilent } from '../domain/speaker.ts';
import { AlexaUnlinkedError, type Ports, type SensorState } from './ports.ts';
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

  /** Carries out every step due by `until`, waiting for the ones still ahead. */
  async run(id: PlayId, until: Date): Promise<void> {
    const { clock, plays } = this.#ports;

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
        return this.#report(listenerId, 'motion', now);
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
      await this.#unlinkAlexa.run(listenerId);
      return false;
    }
  }

  async #close(play: Play, outcome: Outcome): Promise<void> {
    const { plays, logger } = this.#ports;
    // Only the run that closes the play goes on, so a listener never gets two emails.
    if (!(await plays.close(play.id, outcome))) return;
    logger.info('Play closed', { slot: play.id.slot, outcome });
    if (play.kind === 'azan') await this.#raiseAlarm(play);
  }

  /** Notes which speakers have just gone silent, and tells the listener once. */
  async #raiseAlarm(play: Play): Promise<void> {
    const { listeners, speakers, mailer, logger } = this.#ports;
    const silent = newlySilent(await speakers.list(play.id.listenerId), play);
    if (silent.length === 0) return;

    await speakers.markSilent(
      silent.map(({ id }) => id),
      play.dueAt,
    );
    const listener = await listeners.find(play.id.listenerId);
    if (!listener?.emailAlerts || !listener.city) return;

    await mailer.sendMissedAzan(listener, {
      play,
      city: listener.city,
      speakers: silent,
    });
    logger.info('Sent a missed-azan email', {
      slot: play.id.slot,
      speakers: silent.length,
    });
  }
}
