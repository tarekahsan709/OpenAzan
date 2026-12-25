import type { PrayerTime } from '@openazan/times';
import type { City, Listener } from '../domain/listener.ts';
import { playToStart, type Play, type PlayId } from '../domain/play.ts';
import { recordingKindFor, type PublishedRecording } from '../domain/recording.ts';
import { scheduleFor } from '../domain/schedule.ts';
import type { Ports } from './ports.ts';

/** No play is worth starting this long after it was due. */
const RECENT_MS = 10 * 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;

type OpenSkillPorts = Pick<
  Ports,
  'accountTokens' | 'clock' | 'files' | 'listeners' | 'plays' | 'policies' | 'recordings'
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
    const { clock, files, plays } = this.#ports;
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

    await plays.markOpened(play.id, deviceId, now);
    const url = await files.urlFor(recording.fileKey);
    return { kind: 'play', play, title: recording.title, url };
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

  async #nextPrayer(listener: Listener): Promise<NextPrayerResult> {
    const { clock, plays, policies } = this.#ports;
    const now = clock.now();
    const [published, nearby] = await Promise.all([
      policies.current(),
      plays.listBetween(
        listener.id,
        new Date(now.getTime() - DAY_MS),
        new Date(now.getTime() + 2 * DAY_MS),
      ),
    ]);
    const { city } = listener;
    const schedule = published && scheduleFor(listener, published.policy, nearby, now);
    if (!city || !schedule) return { kind: 'not-set-up' };
    return { kind: 'next-prayer', next: schedule.next, city };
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
