import type { ListenerId } from '../domain/listener.ts';
import type { Ports } from './ports.ts';

/** Forgets a listener's Alexa credentials and the azans still ahead. Their account stays. */
export class UnlinkAlexa {
  readonly #ports: Pick<Ports, 'clock' | 'links' | 'plays' | 'logger'>;

  constructor(ports: Pick<Ports, 'clock' | 'links' | 'plays' | 'logger'>) {
    this.#ports = ports;
  }

  async run(listenerId: ListenerId): Promise<void> {
    const { clock, links, plays, logger } = this.#ports;
    await links.remove(listenerId);
    await plays.removeAhead(listenerId, clock.now());
    logger.info('Alexa unlinked');
  }
}
