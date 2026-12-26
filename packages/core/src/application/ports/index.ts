import type {
  AccountTokens,
  AlexaLinkRepository,
  CredentialExchange,
  MotionSensor,
  SkillSwitch,
} from './alexa.ts';
import type { AlertMailer } from './email.ts';
import type { ListenerRepository, SpeakerRepository } from './listeners.ts';
import type { ServiceMonitor } from './monitoring.ts';
import type { PlayRepository } from './plays.ts';
import type { PolicyRepository, RecordingRepository } from './publications.ts';
import type { Clock, FileStorage, Logger } from './system.ts';

export * from './alexa.ts';
export type * from './email.ts';
export type * from './listeners.ts';
export type * from './monitoring.ts';
export type * from './plays.ts';
export type * from './publications.ts';
export type * from './system.ts';

/**
 * What the use cases need from the outside world. Each port has one adapter in
 * `packages/adapters`, and an in-memory version for tests in this package.
 */
export interface Ports {
  readonly clock: Clock;
  readonly logger: Logger;
  readonly listeners: ListenerRepository;
  readonly links: AlexaLinkRepository;
  readonly speakers: SpeakerRepository;
  readonly plays: PlayRepository;
  readonly policies: PolicyRepository;
  readonly recordings: RecordingRepository;
  readonly monitor: ServiceMonitor;
  readonly accountTokens: AccountTokens;
  readonly files: FileStorage;
  readonly sensor: MotionSensor;
  readonly credentials: CredentialExchange;
  readonly skillSwitch: SkillSwitch;
  readonly mailer: AlertMailer;
}
