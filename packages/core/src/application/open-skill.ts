import { prayersAfter, type PrayerTime } from '@openazan/times';
import type { City, Listener } from '../domain/listener.ts';
import { playToStart, type Play, type PlayId } from '../domain/play.ts';
import { recordingKindFor, type PublishedRecording } from '../domain/recording.ts';
import { ruleFor } from '../domain/timing-policy.ts';
import type { Ports } from './ports.ts';

/** No play is worth starting this long after it was due. */
const RECENT_MS = 10 * 60_000;

type OpenSkillPorts = Pick<
  Ports,
  | 'accountTokens'
  | 'clock'
  | 'files'
  | 'listeners'
  | 'plays'
  | 'policies'
  | 'recordings'
  | 'speakers'
>;

export interface PlayRecording {
  readonly kind: 'play';
  readonly play: Play;
  readonly title: string;
  readonly url: string;
}

export type NextPrayerResult =
  | { readonly kind: 'next-prayer'; readonly next: PrayerTime; readonly city: City }
  | { readonly kind: 'not-linked' }
  | { readonly kind: 'not-set-up' };

export type OpenSkillResult = PlayRecording | NextPrayerResult;

/** Decides what a speaker does when the skill opens: play what is due, or name the next prayer. */
export class OpenSkill {
  readonly #ports: OpenSkillPorts;

  constructor(ports: OpenSkillPorts) {
    this.#ports = ports;
  }

  async run(accessToken: string, deviceId: string): Promise<OpenSkillResult> {
    const { clock, plays, speakers } = this.#ports;
    const listener = await this.#findListener(accessToken);
    if (!listener) return { kind: 'not-linked' };

    const now = clock.now();
    const recent = await plays.listBetween(
      listener.id,
      new Date(now.getTime() - RECENT_MS),
      now,
    );
    const play = playToStart(recent, deviceId, now);
    const recording = play && (await this.#recordingFor(play));
    if (!recording) return this.#nextPrayer(listener);

    await speakers.remember(listener.id, deviceId, now);
    await plays.markOpened(play.id, deviceId, now);
    return {
      kind: 'play',
      play,
      title: recording.title,
      url: await this.#ports.files.urlFor(recording.fileKey),
    };
  }

  async nextPrayer(accessToken: string): Promise<NextPrayerResult> {
    const listener = await this.#findListener(accessToken);
    return listener ? this.#nextPrayer(listener) : { kind: 'not-linked' };
  }

  /** A fresh address for a play that was paused, or `undefined` if there is nothing to resume. */
  async resume(id: PlayId): Promise<string | undefined> {
    const play = await this.#ports.plays.find(id);
    const recording = play && (await this.#recordingFor(play));
    return recording && this.#ports.files.urlFor(recording.fileKey);
  }

  async #findListener(accessToken: string): Promise<Listener | undefined> {
    const { accountTokens, listeners } = this.#ports;
    const id = await accountTokens.findListener(accessToken);
    return id && listeners.find(id);
  }

  async #nextPrayer({ city }: Listener): Promise<NextPrayerResult> {
    const { clock, policies } = this.#ports;
    const published = await policies.current();
    if (!city || !published) return { kind: 'not-set-up' };

    const rule = ruleFor(published.policy, city.country);
    const [next] = prayersAfter(clock.now(), 1, city, rule);
    if (!next) throw new Error('There is always a prayer before the end of tomorrow');
    return { kind: 'next-prayer', next, city };
  }

  /** Falls back to the standard recording, so a missing Fajr one never means silence. */
  async #recordingFor({ prayer }: Play): Promise<PublishedRecording | undefined> {
    const { recordings } = this.#ports;
    return (
      (await recordings.current(recordingKindFor(prayer))) ??
      (await recordings.current('standard'))
    );
  }
}
