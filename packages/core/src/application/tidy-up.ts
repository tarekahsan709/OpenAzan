import type { Ports } from './ports/index.ts';

const KEEP_PLAYS_FOR_MS = 30 * 24 * 60 * 60 * 1000;

/** Deletes what we no longer need: plays after a month, and tokens that have run out. */
export class TidyUp {
  readonly #ports: Pick<Ports, 'accountTokens' | 'clock' | 'plays'>;

  constructor(ports: Pick<Ports, 'accountTokens' | 'clock' | 'plays'>) {
    this.#ports = ports;
  }

  async run(): Promise<void> {
    const { accountTokens, clock, plays } = this.#ports;
    await plays.removeDueBefore(new Date(clock.now().getTime() - KEEP_PLAYS_FOR_MS));
    await accountTokens.removeExpired();
  }
}
