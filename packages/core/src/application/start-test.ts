import type { ListenerId } from '../domain/listener.ts';
import { planTest, type Play, type PlayId } from '../domain/play.ts';
import type { AdvancePlay } from './advance-play.ts';
import type { Ports } from './ports.ts';

/** A test shares the sensor with the azans, so the two must not run into each other. */
const QUIET_BEFORE_AZAN_MS = 2 * 60_000;
const QUIET_AFTER_PLAY_MS = 60_000;

export type TestRefusal = 'not-linked' | 'no-recording' | 'azan-is-near' | 'just-played';

export type StartTestResult =
  | { readonly kind: 'started'; readonly id: PlayId }
  | { readonly kind: 'refused'; readonly reason: TestRefusal };

/** What the listener sees while they wait for their Echo. */
export interface TestProgress {
  readonly state: 'waiting' | 'heard' | 'silent';
  readonly deviceIds: readonly string[];
}

/** Plays the azan on the listener's speakers right now, exactly as a real one would. */
export class StartTest {
  readonly #ports: Pick<Ports, 'clock' | 'links' | 'plays' | 'recordings'>;
  readonly #advancePlay: AdvancePlay;

  constructor(
    ports: Pick<Ports, 'clock' | 'links' | 'plays' | 'recordings'>,
    advancePlay: AdvancePlay,
  ) {
    this.#ports = ports;
    this.#advancePlay = advancePlay;
  }

  async run(listenerId: ListenerId): Promise<StartTestResult> {
    const { clock, plays } = this.#ports;
    const reason = await this.#reasonToRefuse(listenerId);
    if (reason) return { kind: 'refused', reason };

    const play = planTest(listenerId, clock.now());
    await plays.add(play);
    // Trips the sensor at once. The sender, a minute at most from now, does the rest.
    await this.#advancePlay.run(play.id, clock.now());
    return { kind: 'started', id: play.id };
  }

  async progress(id: PlayId): Promise<TestProgress | undefined> {
    const play = await this.#ports.plays.find(id);
    return play?.kind === 'test' ? progressOf(play) : undefined;
  }

  async #reasonToRefuse(listenerId: ListenerId): Promise<TestRefusal | undefined> {
    const { clock, links, plays, recordings } = this.#ports;
    if (!(await links.find(listenerId))) return 'not-linked';
    if (!(await recordings.current('standard'))) return 'no-recording';

    const now = clock.now();
    const nearby = await plays.listBetween(
      listenerId,
      new Date(now.getTime() - QUIET_AFTER_PLAY_MS),
      new Date(now.getTime() + QUIET_BEFORE_AZAN_MS),
    );
    if (nearby.some(({ dueAt }) => dueAt > now)) return 'azan-is-near';
    return nearby.length > 0 ? 'just-played' : undefined;
  }
}

function progressOf(play: Play): TestProgress {
  const deviceIds = Object.keys(play.startedAt);
  if (deviceIds.length > 0) return { state: 'heard', deviceIds };
  return { state: play.outcome ? 'silent' : 'waiting', deviceIds };
}
