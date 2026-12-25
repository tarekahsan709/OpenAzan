import type {
  CredentialExchange,
  HomeIdentifier,
  HomeRepository,
  Logger,
} from './ports.ts';
import type { PlanAzans } from './plan-azans.ts';

export interface LinkHomeDependencies {
  readonly identifier: HomeIdentifier;
  readonly credentials: CredentialExchange;
  readonly homes: HomeRepository;
  readonly planAzans: PlanAzans;
  readonly logger: Logger;
}

/** Remembers a home that has just turned the skill on, and plans its first azans. */
export class LinkHome {
  readonly #deps: LinkHomeDependencies;

  constructor(deps: LinkHomeDependencies) {
    this.#deps = deps;
  }

  async run(accountToken: string, code: string): Promise<void> {
    const { identifier, credentials, homes, planAzans, logger } = this.#deps;
    const [id, eventCredentials] = await Promise.all([
      identifier.identify(accountToken),
      credentials.exchange(code),
    ]);

    await homes.save({ id, credentials: eventCredentials });
    await planAzans.forHome(id);
    logger.info('Home linked');
  }
}
