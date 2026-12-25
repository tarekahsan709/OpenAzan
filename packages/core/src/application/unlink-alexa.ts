import type { ListenerId } from '../domain/listener.ts';
import type { Ports } from './ports/index.ts';

type UnlinkAlexaPorts = Pick<
  Ports,
  | 'accountTokens'
  | 'links'
  | 'listeners'
  | 'logger'
  | 'mailer'
  | 'plays'
  | 'skillSwitch'
  | 'speakers'
>;

/** Forgets a listener's Alexa, whichever side ended it. Their account stays. */
export class UnlinkAlexa {
  readonly #ports: UnlinkAlexaPorts;

  constructor(ports: UnlinkAlexaPorts) {
    this.#ports = ports;
  }

  /**
   * For when Alexa no longer lets us in, usually because the listener turned the skill off.
   * They hear about it, because the azan has stopped.
   */
  async afterRefusal(listenerId: ListenerId): Promise<void> {
    const { links, listeners, logger, mailer } = this.#ports;
    // Another run may have got here first, and told them.
    if (!(await links.has(listenerId))) return;
    const listener = await listeners.find(listenerId);
    // Email first: if that fails, the link stays and the next run tries again.
    if (listener?.emailAlerts) await mailer.sendAlexaDisconnected(listener);
    await this.#forget(listenerId);
    logger.info('Alexa unlinked');
  }

  /** For when the listener asks us to. Turns the skill off too, so Alexa forgets the sensor. */
  async onRequest(listenerId: ListenerId): Promise<void> {
    const { links, logger, skillSwitch } = this.#ports;
    const link = await links.find(listenerId);
    if (link) {
      await skillSwitch.turnOff(link).catch((error: unknown) => {
        // They can still turn it off in the Alexa app. Without our part it does nothing.
        logger.error('The skill could not be turned off', error);
      });
    }
    await this.#forget(listenerId);
    logger.info('Alexa disconnected on request');
  }

  /** The speakers too, because Alexa gives each a new ID when the skill is turned on again. */
  async #forget(listenerId: ListenerId): Promise<void> {
    const { accountTokens, links, plays, speakers } = this.#ports;
    await accountTokens.revokeAll(listenerId);
    await plays.removeOpen(listenerId);
    await speakers.removeAll(listenerId);
    await links.remove(listenerId);
  }
}
