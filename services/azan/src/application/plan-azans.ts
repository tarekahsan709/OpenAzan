import { prayersAfter, type Place, type TimingRule } from '@openazan/times';
import type { HomeId } from '../domain/home.ts';
import { planPlay } from '../domain/play.ts';
import type { Clock, HomeRepository, Logger, PlayRepository } from './ports.ts';

const DAYS_AHEAD = 2;

export interface PlanAzansDependencies {
  readonly clock: Clock;
  readonly homes: HomeRepository;
  readonly plays: PlayRepository;
  readonly logger: Logger;
  readonly place: Place;
  readonly timing: TimingRule;
}

/** Keeps the next two days of azans planned. Safe to run as often as you like. */
export class PlanAzans {
  readonly #deps: PlanAzansDependencies;

  constructor(deps: PlanAzansDependencies) {
    this.#deps = deps;
  }

  async forEveryHome(): Promise<void> {
    const homes = await this.#deps.homes.list();
    for (const home of homes) await this.forHome(home.id);
    this.#deps.logger.info('Planned azans', { homes: homes.length });
  }

  async forHome(homeId: HomeId): Promise<void> {
    const { clock, plays, place, timing } = this.#deps;
    const prayers = prayersAfter(clock.now(), DAYS_AHEAD, place, timing);
    await Promise.all(prayers.map((prayer) => plays.plan(planPlay(homeId, prayer))));
  }
}
