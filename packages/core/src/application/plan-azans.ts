import { addDays, calendarDateAt, prayersAfter, toIsoDate } from '@openazan/times';
import type { City, Listener, ListenerId } from '../domain/listener.ts';
import { planAzan } from '../domain/play.ts';
import { ruleFor, type PublishedPolicy } from '../domain/timing-policy.ts';
import type { Ports } from './ports.ts';

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_AHEAD = 3;

/** A plan is renewed once it reaches less far than this, so a failed run has time to recover. */
const RENEW_WITHIN_MS = 2 * DAY_MS;
const LISTENERS_PER_RUN = 1000;

type PlanAzansPorts = Pick<
  Ports,
  'clock' | 'listeners' | 'links' | 'logger' | 'monitor' | 'plays' | 'policies'
>;

/** Keeps every listener's next few days of azans planned. Safe to run as often as you like. */
export class PlanAzans {
  readonly #ports: PlanAzansPorts;

  constructor(ports: PlanAzansPorts) {
    this.#ports = ports;
  }

  /**
   * Renews the plans that are running out or were made before the admin's last change.
   * A listener's times then change from their next Fajr, never in the middle of a day.
   */
  async renew(): Promise<void> {
    const { clock, listeners, logger, monitor, policies } = this.#ports;
    const now = clock.now();
    await monitor.beat('planner', now);

    const published = await policies.current();
    if (!published) {
      logger.info('Nothing to plan until an admin publishes the timing');
      return;
    }

    const until = new Date(now.getTime() + RENEW_WITHIN_MS);
    const due = await listeners.listNeedingPlan(
      until,
      published.version,
      LISTENERS_PER_RUN,
    );
    for (const id of due) {
      try {
        // Read each listener only now, because they may have changed city since the run began.
        const listener = await listeners.beginPlan(id, now);
        if (listener) await this.#renewPlan(listener, published);
      } catch (error) {
        // The next run starts with everyone else, so one listener can't hold the others up.
        logger.error('A listener could not be planned', error);
      }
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
    await this.#plan(listener, listener.city, published, toIsoDate(yesterday));
  }

  async #renewPlan(listener: Listener, published: PublishedPolicy): Promise<void> {
    if (!listener.city) return;
    const nextFajr = dateOfNextFajr(listener.city, published, this.#ports.clock.now());
    await this.#plan(listener, listener.city, published, nextFajr);
  }

  async #plan(
    listener: Listener,
    city: City,
    { policy, version }: PublishedPolicy,
    fromDate: string,
  ): Promise<void> {
    const { clock, listeners, plays } = this.#ports;
    const now = clock.now();

    const azans = prayersAfter(now, DAYS_AHEAD, city, ruleFor(policy, city.country))
      .filter(({ prayer }) => listener.prayers.includes(prayer))
      .map((time) => planAzan(listener.id, time));

    await plays.schedule(listener.id, azans, { now, fromDate });
    const plannedUntil = new Date(now.getTime() + DAYS_AHEAD * DAY_MS);
    await listeners.markPlanned(listener.id, plannedUntil, version);
  }
}

function dateOfNextFajr(city: City, { policy }: PublishedPolicy, now: Date): string {
  const fajr = prayersAfter(now, 1, city, ruleFor(policy, city.country)).find(
    ({ prayer }) => prayer === 'fajr',
  );
  if (!fajr) throw new Error('There is always a Fajr before the end of tomorrow');
  return toIsoDate(fajr.date);
}
