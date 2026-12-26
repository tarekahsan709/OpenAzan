import type { AlexaLink, AlexaLinkRepository, Clock } from '@openazan/core';
import type { LoginWithAmazon } from './login-with-amazon.ts';

const RENEW_WHEN_LESS_THAN_MS = 5 * 60_000;

export interface AlexaAccessOptions {
  readonly amazon: Pick<LoginWithAmazon, 'refresh'>;
  readonly links: AlexaLinkRepository;
  readonly clock: Pick<Clock, 'now'>;
}

/** Keeps a listener's permission usable. An access token lasts an hour, a refresh token stays. */
export class AlexaAccess {
  readonly #options: AlexaAccessOptions;

  constructor(options: AlexaAccessOptions) {
    this.#options = options;
  }

  /** The same link with a token that still works for a few minutes. */
  async ensureFresh(link: AlexaLink): Promise<AlexaLink> {
    const { expiresAt } = link.credentials;
    const remaining = expiresAt.getTime() - this.#options.clock.now().getTime();
    return remaining < RENEW_WHEN_LESS_THAN_MS ? this.renew(link) : link;
  }

  /** @throws {AlexaUnlinkedError} if the listener has withdrawn their permission. */
  async renew(link: AlexaLink): Promise<AlexaLink> {
    const { amazon, links } = this.#options;
    const credentials = await amazon.refresh(link.credentials.refreshToken);
    await links.updateCredentials(link.listenerId, credentials);
    return { ...link, credentials };
  }
}
