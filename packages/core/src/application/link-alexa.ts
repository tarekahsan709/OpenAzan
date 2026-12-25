import type { AlexaRegion } from '../domain/alexa-link.ts';
import type { PlanAzans } from './plan-azans.ts';
import type { Ports } from './ports.ts';

/** Raised when Alexa sends a token we never gave out, or have since withdrawn. */
export class UnknownAccountError extends Error {
  override readonly name = 'UnknownAccountError';
}

/** Remembers a listener's Alexa account once they turn the skill on, and plans their azans. */
export class LinkAlexa {
  readonly #ports: Pick<Ports, 'accountTokens' | 'credentials' | 'links' | 'logger'>;
  readonly #planAzans: PlanAzans;

  constructor(
    ports: Pick<Ports, 'accountTokens' | 'credentials' | 'links' | 'logger'>,
    planAzans: PlanAzans,
  ) {
    this.#ports = ports;
    this.#planAzans = planAzans;
  }

  async run(accessToken: string, code: string, region: AlexaRegion): Promise<void> {
    const { accountTokens, credentials, links, logger } = this.#ports;
    const listenerId = await accountTokens.findListener(accessToken);
    if (!listenerId) throw new UnknownAccountError('No listener has this token');

    await links.save({
      listenerId,
      region,
      credentials: await credentials.exchange(code),
    });
    // An Alexa they connected before must not go on asking about this listener.
    await accountTokens.revokeOthers(accessToken);
    await this.#planAzans.startAfresh(listenerId);
    logger.info('Alexa linked', { region });
  }
}
