import type { Ports, ServiceSummary } from './ports.ts';

/** The sender runs every minute. Longer than this without one, and azans are being missed. */
const SENDER_SILENT_AFTER_MS = 5 * 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type ServiceProblem = 'sender-stopped' | 'no-timing' | 'no-recording';

export interface ServiceHealth {
  readonly problems: readonly ServiceProblem[];
  readonly lastBeat?: Date;
}

/** Tells an admin, or an outside monitor, whether azans are going out. */
export class CheckHealth {
  readonly #ports: Pick<Ports, 'clock' | 'monitor' | 'policies' | 'recordings'>;

  constructor(ports: Pick<Ports, 'clock' | 'monitor' | 'policies' | 'recordings'>) {
    this.#ports = ports;
  }

  async run(): Promise<ServiceHealth> {
    const { clock, monitor, policies, recordings } = this.#ports;
    const [lastBeat, policy, recording] = await Promise.all([
      monitor.lastBeat(),
      policies.current(),
      recordings.current('standard'),
    ]);

    const silence = clock.now().getTime() - (lastBeat?.getTime() ?? 0);
    const problems: ServiceProblem[] = [];
    if (silence > SENDER_SILENT_AFTER_MS) problems.push('sender-stopped');
    if (!policy) problems.push('no-timing');
    if (!recording) problems.push('no-recording');
    return { problems, ...(lastBeat && { lastBeat }) };
  }

  /** How the azans of the last `days` days went. */
  summary(days: number): Promise<ServiceSummary> {
    const now = this.#ports.clock.now();
    return this.#ports.monitor.summary(new Date(now.getTime() - days * DAY_MS), now);
  }
}
