import type { Listener, ListenerId } from '../domain/listener.ts';
import type { Play } from '../domain/play.ts';
import { scheduleFor, type Schedule } from '../domain/schedule.ts';
import { nextSetupStep, type SetupStep } from '../domain/setup.ts';
import type { Speaker } from '../domain/speaker.ts';
import type { Ports } from './ports/index.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

export type HeardState = 'played' | 'missed';

/** One past azan, as each of the listener's speakers experienced it. */
export interface PastAzan {
  readonly play: Play;
  readonly speakers: readonly { readonly speaker: Speaker; readonly state: HeardState }[];
}

export interface ListenerOverview {
  readonly listener: Listener;
  readonly isLinked: boolean;
  /** Missing once setup is finished. */
  readonly setupStep?: SetupStep;
  readonly speakers: readonly Speaker[];
  /** Missing until the listener has a city and an admin has published the timing. */
  readonly schedule?: Schedule;
  /** The last week, newest first. */
  readonly history: readonly PastAzan[];
}

type GetOverviewPorts = Pick<
  Ports,
  'clock' | 'listeners' | 'links' | 'speakers' | 'plays' | 'policies'
>;

/** Everything the listener's pages show, read in one go. */
export class GetOverview {
  readonly #ports: GetOverviewPorts;

  constructor(ports: GetOverviewPorts) {
    this.#ports = ports;
  }

  async run(id: ListenerId): Promise<ListenerOverview | undefined> {
    const { clock, listeners, links, policies, ...rest } = this.#ports;
    const now = clock.now();
    const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
    const inTwoDays = new Date(now.getTime() + 2 * DAY_MS);
    const [listener, link, published, speakers, plays] = await Promise.all([
      listeners.find(id),
      links.find(id),
      policies.current(),
      rest.speakers.list(id),
      rest.plays.listBetween(id, weekAgo, inTwoDays),
    ]);
    if (!listener) return undefined;

    const setupStep = nextSetupStep(listener, link, speakers);
    const schedule = published && scheduleFor(listener, published.policy, plays, now);
    return {
      listener,
      isLinked: link !== undefined,
      speakers,
      history: plays.flatMap((play) => pastAzan(play, speakers) ?? []).reverse(),
      ...(setupStep && { setupStep }),
      ...(schedule && { schedule }),
    };
  }
}

function pastAzan(play: Play, speakers: readonly Speaker[]): PastAzan | undefined {
  if (play.kind !== 'azan' || !play.outcome) return undefined;
  return {
    play,
    speakers: speakers
      .filter(({ firstSeenAt }) => firstSeenAt < play.dueAt)
      .map((speaker) => ({
        speaker,
        state: speaker.deviceId in play.startedAt ? 'played' : 'missed',
      })),
  };
}
