import type { PlayId } from '../domain/play.ts';
import type { Ports } from './ports/index.ts';

/**
 * Notes that a speaker has really started playing. This is our only proof that it did, so it
 * is also the moment we get to know a new speaker.
 */
export class RecordStart {
  readonly #ports: Pick<Ports, 'clock' | 'plays' | 'speakers' | 'logger'>;

  constructor(ports: Pick<Ports, 'clock' | 'plays' | 'speakers' | 'logger'>) {
    this.#ports = ports;
  }

  async run(id: PlayId, deviceId: string): Promise<void> {
    const { clock, plays, speakers, logger } = this.#ports;
    const now = clock.now();
    // The listener may have deleted their account since the azan began.
    if (!(await plays.find(id))) return;

    await plays.markStarted(id, deviceId, now);
    await speakers.remember(id.listenerId, deviceId, now);
    await speakers.markHeard(id.listenerId, deviceId);
    logger.info('Speaker started', { slot: id.slot });
  }
}
