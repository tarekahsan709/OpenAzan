import type { HomeId } from '../domain/home.ts';
import type { HomeRepository, Logger, PlayRepository } from './ports.ts';

export interface UnlinkHomeDependencies {
  readonly homes: HomeRepository;
  readonly plays: PlayRepository;
  readonly logger: Logger;
}

/** Forgets a home that has turned the skill off: its credentials and all its plays. */
export class UnlinkHome {
  readonly #deps: UnlinkHomeDependencies;

  constructor(deps: UnlinkHomeDependencies) {
    this.#deps = deps;
  }

  async run(homeId: HomeId): Promise<void> {
    const { homes, plays, logger } = this.#deps;
    await homes.remove(homeId);
    await plays.removeAll(homeId);
    logger.info('Home unlinked');
  }
}
