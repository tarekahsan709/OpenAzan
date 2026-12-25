import {
  calendarDateAt,
  prayersAfter,
  prayerTimesOn,
  type PrayerTime,
} from '@openazan/times';
import type { Listener, ListenerId } from '../domain/listener.ts';
import type { Play } from '../domain/play.ts';
import { nextSetupStep, type SetupStep } from '../domain/setup.ts';
import type { Speaker } from '../domain/speaker.ts';
import { ruleFor } from '../domain/timing-policy.ts';
import type { Ports } from './ports.ts';

const HISTORY_MS = 7 * 24 * 60 * 60 * 1000;

export type HeardState = 'played' | 'missed';

/** One past azan, as each of the listener's speakers experienced it. */
export interface PastAzan {
  readonly play: Play;
  readonly speakers: readonly { readonly speaker: Speaker; readonly state: HeardState }[];
}

export interface ListenerOverview {
  readonly listener: Listener;
  readonly isLinked: boolean;
  readonly setupStep?: SetupStep;
  readonly speakers: readonly Speaker[];
  /** Missing until the listener has a city and an admin has published the timing. */
  readonly times?: { readonly today: readonly PrayerTime[]; readonly next: PrayerTime };
  /** The last week, newest first. */
  readonly history: readonly PastAzan[];
}

/** Everything the listener's pages show, read in one go. */
export class GetOverview {
  readonly #ports: Pick<
    Ports,
    'clock' | 'listeners' | 'links' | 'speakers' | 'plays' | 'policies'
  >;

  constructor(
    ports: Pick<
      Ports,
      'clock' | 'listeners' | 'links' | 'speakers' | 'plays' | 'policies'
    >,
  ) {
    this.#ports = ports;
  }

  async run(id: ListenerId): Promise<ListenerOverview | undefined> {
    const { clock, listeners, links, speakers: speakerRepository, plays } = this.#ports;
    const now = clock.now();
    const [listener, link, speakers, recent] = await Promise.all([
      listeners.find(id),
      links.find(id),
      speakerRepository.list(id),
      plays.listBetween(id, new Date(now.getTime() - HISTORY_MS), now),
    ]);
    if (!listener) return undefined;

    const setupStep = nextSetupStep(listener, link, speakers);
    const times = await this.#times(listener, now);
    return {
      listener,
      isLinked: link !== undefined,
      speakers,
      history: recent.flatMap((play) => pastAzan(play, speakers) ?? []).reverse(),
      ...(setupStep && { setupStep }),
      ...(times && { times }),
    };
  }

  async #times({ city }: Listener, now: Date): Promise<ListenerOverview['times']> {
    const published = await this.#ports.policies.current();
    if (!city || !published) return undefined;

    const rule = ruleFor(published.policy, city.country);
    const [next] = prayersAfter(now, 1, city, rule);
    if (!next) return undefined;
    return { today: prayerTimesOn(calendarDateAt(now, city.timeZone), city, rule), next };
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
