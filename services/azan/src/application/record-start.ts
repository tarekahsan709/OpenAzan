import type { PlayId } from '../domain/play.ts';
import type { Clock, Logger, PlayRepository } from './ports.ts';

export interface RecordStartDependencies {
  readonly clock: Clock;
  readonly plays: PlayRepository;
  readonly logger: Logger;
}

/** Notes that a speaker has really started the azan. This is our only proof that it played. */
export class RecordStart {
  readonly #deps: RecordStartDependencies;

  constructor(deps: RecordStartDependencies) {
    this.#deps = deps;
  }

  async run(id: PlayId, deviceId: string): Promise<void> {
    const { clock, plays, logger } = this.#deps;
    await plays.markStarted(id, deviceId, clock.now());
    logger.info('Azan started', { slot: id.slot });
  }
}
