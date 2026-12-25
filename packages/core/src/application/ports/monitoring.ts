export type ServiceJob = 'planner' | 'sender';

/** The jobs that run by the clock sign in here each time, so anyone can see they are alive. */
export interface ServiceMonitor {
  beat(job: ServiceJob, at: Date): Promise<void>;
  lastBeats(): Promise<Partial<Record<ServiceJob, Date>>>;
  summary(from: Date, to: Date): Promise<ServiceSummary>;
}

export interface ServiceSummary {
  readonly listeners: number;
  readonly linkedListeners: number;
  readonly silentSpeakers: number;
  /** Linked listeners with a city but no azans ahead. Anyone here needs a look. */
  readonly withoutPlan: number;
  /** Leaves out listeners who have never heard an azan, because their setup isn't done. */
  readonly prayers: readonly PrayerSummary[];
}

export interface PrayerSummary {
  readonly prayer: string;
  readonly planned: number;
  readonly played: number;
  readonly missed: number;
  /** The longest any speaker took to start, or `undefined` if none did. */
  readonly slowestStartMs?: number;
}
