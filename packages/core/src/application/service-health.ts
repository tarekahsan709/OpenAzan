import type { Ports, ServiceSummary } from './ports/index.ts';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** The sender runs every minute. Longer than this without one, and azans are being missed. */
const SENDER_SILENT_AFTER_MS = 5 * MINUTE_MS;
/** The planner runs every ten minutes, and works days ahead. */
const PLANNER_SILENT_AFTER_MS = 60 * MINUTE_MS;

/** If this many azans went out in a day and nobody heard one, it isn't about one speaker. */
const ENOUGH_TO_JUDGE = 20;

export type ServiceProblem =
  'sender-stopped' | 'planner-stopped' | 'no-timing' | 'no-recording' | 'nothing-plays';

export interface ServiceHealth {
  readonly problems: readonly ServiceProblem[];
  readonly senderLastRan?: Date;
}

type CheckHealthPorts = Pick<Ports, 'clock' | 'monitor' | 'policies' | 'recordings'>;

/** Tells an admin, or an outside monitor, whether azans are going out. */
export class CheckHealth {
  readonly #ports: CheckHealthPorts;

  constructor(ports: CheckHealthPorts) {
    this.#ports = ports;
  }

  async run(): Promise<ServiceHealth> {
    const { clock, monitor, policies, recordings } = this.#ports;
    const [{ sender, planner }, policy, recording, lastDay] = await Promise.all([
      monitor.lastBeats(),
      policies.current(),
      recordings.current('standard'),
      this.summary(1),
    ]);
    const now = clock.now().getTime();
    const hasStopped = (lastBeat: Date | undefined, limitMs: number) =>
      now - (lastBeat?.getTime() ?? 0) > limitMs;

    const problems: ServiceProblem[] = [];
    if (hasStopped(sender, SENDER_SILENT_AFTER_MS)) problems.push('sender-stopped');
    if (hasStopped(planner, PLANNER_SILENT_AFTER_MS)) problems.push('planner-stopped');
    if (!policy) problems.push('no-timing');
    if (!recording) problems.push('no-recording');
    if (nothingPlays(lastDay)) problems.push('nothing-plays');
    return { problems, ...(sender && { senderLastRan: sender }) };
  }

  /** How the azans of the last `days` days went. */
  summary(days: number): Promise<ServiceSummary> {
    const now = this.#ports.clock.now();
    return this.#ports.monitor.summary(new Date(now.getTime() - days * DAY_MS), now);
  }
}

function nothingPlays({ prayers }: ServiceSummary): boolean {
  const played = prayers.reduce((total, prayer) => total + prayer.played, 0);
  const missed = prayers.reduce((total, prayer) => total + prayer.missed, 0);
  return played === 0 && missed >= ENOUGH_TO_JUDGE;
}
