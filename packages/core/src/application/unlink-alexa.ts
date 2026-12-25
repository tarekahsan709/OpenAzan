import type { ListenerId } from '../domain/listener.ts';
import type { Ports } from './ports.ts';

type UnlinkAlexaPorts = Pick<
  Ports,
  'accountTokens' | 'links' | 'listeners' | 'logger' | 'mailer' | 'plays'
>;

/**
 * Forgets a listener's Alexa once it no longer lets us in, usually because they turned the
 * skill off. Their account stays, and they hear about it, because the azan has stopped.
 */
export class UnlinkAlexa {
  readonly #ports: UnlinkAlexaPorts;

  constructor(ports: UnlinkAlexaPorts) {
    this.#ports = ports;
  }

  async run(listenerId: ListenerId): Promise<void> {
    const { accountTokens, links, listeners, logger, mailer, plays } = this.#ports;
    const wasLinked = await links.remove(listenerId);
    await accountTokens.revokeAll(listenerId);
    await plays.removeOpen(listenerId);
    // Another run got here first, and has told them.
    if (!wasLinked) return;

    logger.info('Alexa unlinked');
    const listener = await listeners.find(listenerId);
    if (listener?.emailAlerts) await mailer.sendAlexaDisconnected(listener);
  }
}
