import type { PlayId } from '../domain/play.ts';
import type { Ports } from './ports.ts';

/** Notes that a speaker has really started playing. This is our only proof that it did. */
export class RecordStart {
  readonly #ports: Pick<Ports, 'clock' | 'plays' | 'speakers' | 'logger'>;

  constructor(ports: Pick<Ports, 'clock' | 'plays' | 'speakers' | 'logger'>) {
    this.#ports = ports;
  }

  async run(id: PlayId, deviceId: string): Promise<void> {
    const { clock, plays, speakers, logger } = this.#ports;
    await plays.markStarted(id, deviceId, clock.now());
    await speakers.markHeard(id.listenerId, deviceId);
    logger.info('Speaker started', { slot: id.slot });
  }
}
