import type { Prayer } from '@openazan/times';
import type { City, Listener } from '../../domain/listener.ts';
import type { Speaker } from '../../domain/speaker.ts';

export interface MissedAzan {
  readonly prayer: Prayer;
  readonly dueAt: Date;
  readonly city: City;
  readonly speakers: readonly Speaker[];
}

export interface AlertMailer {
  sendMissedAzan(listener: Listener, missed: MissedAzan): Promise<void>;
  /** Alexa no longer lets us in, so the azan has stopped until they connect again. */
  sendAlexaDisconnected(listener: Listener): Promise<void>;
}
