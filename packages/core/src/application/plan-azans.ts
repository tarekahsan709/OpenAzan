import { addDays, calendarDateAt, prayersAfter, toIsoDate } from '@openazan/times';
import type { Listener, ListenerId } from '../domain/listener.ts';
import { planAzan } from '../domain/play.ts';
import { ruleFor, type PublishedPolicy } from '../domain/timing-policy.ts';
import type { Ports } from './ports.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_AHEAD = 3;

/** A plan is renewed once it reaches less far than this, so a failed run has time to recover. */
const RENEW_WITHIN_MS = 2 * DAY_MS;
const LISTENERS_PER_RUN = 1000;

/** Keeps every listener's next few days of azans planned. Safe to run as often as you like. */
export class PlanAzans {
  readonly #ports: Pick<
    Ports,
    'clock' | 'listeners' | 'links' | 'plays' | 'policies' | 'logger'
  >;

  constructor(
    ports: Pick<Ports, 'clock' | 'listeners' | 'links' | 'plays' | 'policies' | 'logger'>,
  ) {
    this.#ports = ports;
  }

  /**
   * Renews the plans that are running out or were made before the admin's last change.
   * A listener's times then change from their next Fajr, never in the middle of a day.
   */
  async renew(): Promise<void> {
    const { clock, listeners, policies, logger } = this.#ports;
    const now = clock.now();

    const published = await policies.current();
    if (!published) {
      logger.info('Nothing to plan until an admin publishes the timing');
      return;
    }

    const due = await listeners.listNeedingPlan(
      new Date(now.getTime() + RENEW_WITHIN_MS),
      published.version,
      LISTENERS_PER_RUN,
    );
    for (const listener of due) {
      await this.#plan(listener, published, dateOfNextFajr(listener, published, now));
    }
    logger.info('Renewed plans', { listeners: due.length });
  }

  /**
   * Plans again from this moment, for a listener who has just linked Alexa, moved or changed
   * prayers. Does nothing before Alexa is linked, because there is no sensor to trip.
   */
  async startAfresh(id: ListenerId): Promise<void> {
    const { clock, listeners, links, policies } = this.#ports;
    const [listener, link, published] = await Promise.all([
      listeners.find(id),
      links.find(id),
      policies.current(),
    ]);
    if (!listener?.city || !link || !published) return;

    const yesterday = addDays(calendarDateAt(clock.now(), listener.city.timeZone), -1);
    await this.#plan(listener, published, toIsoDate(yesterday));
  }

  async #plan(
    listener: Listener,
    published: PublishedPolicy,
    fromDate: string,
  ): Promise<void> {
    if (!listener.city) return;
    const { clock, listeners, plays } = this.#ports;
    const now = clock.now();
    const rule = ruleFor(published.policy, listener.city.country);

    const azans = prayersAfter(now, DAYS_AHEAD, listener.city, rule)
      .filter(({ prayer }) => listener.prayers.includes(prayer))
      .map((time) => planAzan(listener.id, time));

    await plays.schedule(listener.id, azans, { now, fromDate });
    await listeners.markPlanned(
      listener.id,
      new Date(now.getTime() + DAYS_AHEAD * DAY_MS),
      published.version,
    );
  }
}

function dateOfNextFajr(
  { city }: Listener,
  { policy }: PublishedPolicy,
  now: Date,
): string {
  if (!city) return toIsoDate(calendarDateAt(now, 'UTC'));
  const fajr = prayersAfter(now, 1, city, ruleFor(policy, city.country)).find(
    ({ prayer }) => prayer === 'fajr',
  );
  if (!fajr) throw new Error('There is always a Fajr before the end of tomorrow');
  return toIsoDate(fajr.date);
}
