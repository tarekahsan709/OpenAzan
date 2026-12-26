import type { ListenerId } from '../domain/listener.ts';
import { planTest, type PlayId } from '../domain/play.ts';
import type { AdvancePlay } from './advance-play.ts';
import type { Ports } from './ports/index.ts';

/** A test shares the sensor with the azans, so the two must not run into each other. */
const QUIET_BEFORE_AZAN_MS = 2 * 60_000;
const QUIET_AFTER_PLAY_MS = 60_000;

/** An open play older than this is one we can't clear, and a test may well help. */
const LOOK_BACK_MS = 10 * 60_000;

/** A test normally closes after a minute. Past this, nobody should be kept waiting for it. */
const STOP_WAITING_AFTER_MS = 90_000;

export type TestRefusal = 'not-linked' | 'no-recording' | 'azan-is-near' | 'still-busy';

export type StartTestResult =
  | { readonly kind: 'started'; readonly id: PlayId }
  | { readonly kind: 'refused'; readonly reason: TestRefusal };

/** What the listener sees while they wait for their Echo. */
export interface TestProgress {
  readonly state: 'waiting' | 'heard' | 'silent';
  readonly deviceIds: readonly string[];
}

type StartTestPorts = Pick<Ports, 'clock' | 'links' | 'plays' | 'recordings'>;

/** Plays the azan on the listener's speakers right now, exactly as a real one would. */
export class StartTest {
  readonly #ports: StartTestPorts;
  readonly #advancePlay: AdvancePlay;

  constructor(ports: StartTestPorts, advancePlay: AdvancePlay) {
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
    // If Alexa turns out to have disconnected, the test is gone with everything else.
    if (!(await plays.find(play.id))) return { kind: 'refused', reason: 'not-linked' };
    return { kind: 'started', id: play.id };
  }

  async progress(id: PlayId): Promise<TestProgress | undefined> {
    const { clock, plays } = this.#ports;
    const play = await plays.find(id);
    if (play?.kind !== 'test') return undefined;

    const deviceIds = Object.keys(play.startedAt);
    if (deviceIds.length > 0) return { state: 'heard', deviceIds };
    const waitedMs = clock.now().getTime() - play.dueAt.getTime();
    const isOver = play.outcome !== undefined || waitedMs > STOP_WAITING_AFTER_MS;
    return { state: isOver ? 'silent' : 'waiting', deviceIds };
  }

  async #reasonToRefuse(listenerId: ListenerId): Promise<TestRefusal | undefined> {
    const { clock, links, plays, recordings } = this.#ports;
    if (!(await links.find(listenerId))) return 'not-linked';
    if (!(await recordings.current('standard'))) return 'no-recording';

    const now = clock.now();
    const nearby = await plays.listBetween(
      listenerId,
      new Date(now.getTime() - LOOK_BACK_MS),
      new Date(now.getTime() + QUIET_BEFORE_AZAN_MS),
    );
    if (nearby.some(({ dueAt }) => dueAt > now)) return 'azan-is-near';

    const quietSince = new Date(now.getTime() - QUIET_AFTER_PLAY_MS);
    const isBusy = nearby.some(({ dueAt, outcome }) => !outcome || dueAt > quietSince);
    return isBusy ? 'still-busy' : undefined;
  }
}
