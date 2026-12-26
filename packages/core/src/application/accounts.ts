import type { Listener, ListenerId, ListenerSettings } from '../domain/listener.ts';
import type { SpeakerId } from '../domain/speaker.ts';
import type { PlanAzans } from './plan-azans.ts';
import type { AmazonIdentity, NewListener, Ports } from './ports/index.ts';
import type { UnlinkAlexa } from './unlink-alexa.ts';

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

type AccountsPorts = Pick<
  Ports,
  'clock' | 'listeners' | 'links' | 'speakers' | 'plays' | 'logger'
>;

/** A listener's own account: signing up, changing settings, and leaving. */
export class Accounts {
  readonly #ports: AccountsPorts;
  readonly #planAzans: PlanAzans;
  readonly #unlinkAlexa: UnlinkAlexa;

  constructor(ports: AccountsPorts, planAzans: PlanAzans, unlinkAlexa: UnlinkAlexa) {
    this.#ports = ports;
    this.#planAzans = planAzans;
    this.#unlinkAlexa = unlinkAlexa;
  }

  /** Finds who is signing in, or `undefined` if they are new. Their email follows Amazon's. */
  async recognise({ accountHash, email }: AmazonIdentity): Promise<Listener | undefined> {
    const { listeners } = this.#ports;
    const listener = await listeners.findByAccount(accountHash);
    if (!listener || listener.email === email) return listener;
    await listeners.update(listener.id, { email });
    return { ...listener, email };
  }

  /** Call this only once the person has agreed to how we use their data. */
  async signUp(details: Omit<NewListener, 'consentedAt'>): Promise<Listener> {
    const { clock, listeners, logger } = this.#ports;
    const listener = await listeners.create({ ...details, consentedAt: clock.now() });
    logger.info('Listener signed up');
    return listener;
  }

  async change(id: ListenerId, settings: Partial<ListenerSettings>): Promise<void> {
    await this.#ports.listeners.update(id, settings);
    if (!settings.city && !settings.prayers) return;
    await this.#planAzans.startAfresh(id, { hasMoved: settings.city !== undefined });
  }

  /** Stops the azan, and keeps everything else for when they connect again. */
  disconnectAlexa(id: ListenerId): Promise<void> {
    return this.#unlinkAlexa.onRequest(id);
  }

  nameSpeaker(id: ListenerId, speaker: SpeakerId, name: string): Promise<void> {
    return this.#ports.speakers.rename(id, speaker, name);
  }

  /** Takes a speaker off the list. It comes back if it plays again. */
  removeSpeaker(id: ListenerId, speaker: SpeakerId): Promise<void> {
    return this.#ports.speakers.remove(id, speaker);
  }

  /** Everything we hold about a listener, for them to keep. Leaves out credentials. */
  async exportData(id: ListenerId): Promise<object | undefined> {
    const { clock, listeners, links, speakers, plays } = this.#ports;
    const listener = await listeners.find(id);
    if (!listener) return undefined;

    const now = clock.now();
    const link = await links.find(id);
    return {
      exportedAt: now,
      listener,
      alexa: link ? { linked: true, region: link.region } : { linked: false },
      speakers: await speakers.list(id),
      plays: await plays.listBetween(
        id,
        new Date(now.getTime() - YEAR_MS),
        new Date(now.getTime() + YEAR_MS),
      ),
    };
  }

  async delete(id: ListenerId): Promise<void> {
    await this.#unlinkAlexa.onRequest(id);
    await this.#ports.listeners.remove(id);
    this.#ports.logger.info('Listener deleted their account');
  }
}
