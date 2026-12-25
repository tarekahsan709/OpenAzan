import {
  addDays,
  calendarDateAt,
  prayersAfter,
  toIsoDate,
  type Place,
  type PrayerTime,
  type TimingRule,
} from '@openazan/times';
import { playToStart, type Play, type PlayId } from '../domain/play.ts';
import { recordingFor } from '../domain/recording.ts';
import type { Clock, HomeIdentifier, PlayRepository, RecordingStore } from './ports.ts';

export interface OpenSkillDependencies {
  readonly clock: Clock;
  readonly identifier: HomeIdentifier;
  readonly plays: PlayRepository;
  readonly recordings: RecordingStore;
  readonly place: Place;
  readonly timing: TimingRule;
}

export type OpenSkillResult =
  | { readonly kind: 'play'; readonly play: Play; readonly url: string }
  | { readonly kind: 'next-prayer'; readonly next: PrayerTime };

/** Decides what a speaker does when the skill opens: play a due azan, or name the next prayer. */
export class OpenSkill {
  readonly #deps: OpenSkillDependencies;

  constructor(deps: OpenSkillDependencies) {
    this.#deps = deps;
  }

  async run(accountToken: string, deviceId: string): Promise<OpenSkillResult> {
    const { clock, identifier, plays, place } = this.#deps;
    const homeId = await identifier.identify(accountToken);
    const now = clock.now();

    // Yesterday's plays count too, because a late Isha can fall after midnight.
    const yesterday = addDays(calendarDateAt(now, place.timeZone), -1);
    const recent = await plays.listFrom(homeId, toIsoDate(yesterday));

    const play = playToStart(recent, deviceId, now);
    if (!play) return { kind: 'next-prayer', next: this.nextPrayer() };

    await plays.markOpened(play.id, deviceId, now);
    return { kind: 'play', play, url: await this.#urlFor(play) };
  }

  /** A fresh address for a play that was paused, or `undefined` if it is no longer stored. */
  async resume(id: PlayId): Promise<string | undefined> {
    const play = await this.#deps.plays.find(id);
    return play && this.#urlFor(play);
  }

  nextPrayer(): PrayerTime {
    const { clock, place, timing } = this.#deps;
    const [next] = prayersAfter(clock.now(), 1, place, timing);
    if (!next) throw new Error('There is always a prayer before the end of tomorrow');
    return next;
  }

  #urlFor(play: Play): Promise<string> {
    return this.#deps.recordings.urlFor(recordingFor(play.prayer));
  }
}
