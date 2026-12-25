import type { Listener, ListenerId, ListenerSettings } from '../domain/listener.ts';
import type { PlanAzans } from './plan-azans.ts';
import type { Ports } from './ports.ts';
import type { NewListener } from './ports.ts';

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

/** A listener's own account: signing up, changing settings, and leaving. */
export class Accounts {
  readonly #ports: Pick<
    Ports,
    'clock' | 'listeners' | 'links' | 'speakers' | 'plays' | 'logger'
  >;
  readonly #planAzans: PlanAzans;

  constructor(
    ports: Pick<Ports, 'clock' | 'listeners' | 'links' | 'speakers' | 'plays' | 'logger'>,
    planAzans: PlanAzans,
  ) {
    this.#ports = ports;
    this.#planAzans = planAzans;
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
    if (settings.city || settings.prayers) await this.#planAzans.startAfresh(id);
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
    await this.#ports.listeners.remove(id);
    this.#ports.logger.info('Listener deleted their account');
  }
}
