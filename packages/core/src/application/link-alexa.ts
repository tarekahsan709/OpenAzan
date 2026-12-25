import type { AlexaRegion } from '../domain/alexa-link.ts';
import type { PlanAzans } from './plan-azans.ts';
import type { Ports } from './ports/index.ts';

/** Raised when Alexa sends a token we never gave out, or have since withdrawn. */
export class UnknownAccountError extends Error {
  override readonly name = 'UnknownAccountError';
}

type LinkAlexaPorts = Pick<
  Ports,
  'accountTokens' | 'credentials' | 'links' | 'logger' | 'speakers'
>;

/** Remembers a listener's Alexa account once they turn the skill on, and plans their azans. */
export class LinkAlexa {
  readonly #ports: LinkAlexaPorts;
  readonly #planAzans: PlanAzans;

  constructor(ports: LinkAlexaPorts, planAzans: PlanAzans) {
    this.#ports = ports;
    this.#planAzans = planAzans;
  }

  async run(accessToken: string, code: string, region: AlexaRegion): Promise<void> {
    const { accountTokens, credentials, links, logger, speakers } = this.#ports;
    const listenerId = await accountTokens.findListener(accessToken);
    if (!listenerId) throw new UnknownAccountError('No listener has this token');

    await links.save({
      listenerId,
      region,
      credentials: await credentials.exchange(code),
    });
    // An Alexa they connected before must not go on asking about this listener. The new one
    // gives every speaker a new ID, so the old ones would look silent for ever.
    if (await accountTokens.revokeOthers(accessToken)) {
      await speakers.removeAll(listenerId);
    }
    await this.#planAzans.startAfresh(listenerId);
    logger.info('Alexa linked', { region });
  }
}
