import {
  PostgresAccountTokens,
  PostgresAlexaLinkRepository,
  PostgresListenerRepository,
  PostgresPlayRepository,
  PostgresPolicyRepository,
  PostgresRecordingRepository,
  PostgresServiceMonitor,
  PostgresSpeakerRepository,
  withoutQueryValues,
  type Database,
} from '@openazan/adapters/postgres';
import { SecretBox, systemClock } from '@openazan/adapters/system';

/**
 * Everything we keep in Postgres. The stores that know something about a listener are wrapped,
 * so that their errors can be logged.
 */
export function createStores(database: Database, appSecret: string) {
  const secretBox = new SecretBox(appSecret);
  return {
    listeners: withoutQueryValues(new PostgresListenerRepository(database)),
    links: withoutQueryValues(new PostgresAlexaLinkRepository(database, secretBox)),
    speakers: withoutQueryValues(new PostgresSpeakerRepository(database)),
    plays: withoutQueryValues(new PostgresPlayRepository(database)),
    accountTokens: withoutQueryValues(new PostgresAccountTokens(database, systemClock)),
    policies: new PostgresPolicyRepository(database),
    recordings: new PostgresRecordingRepository(database),
    monitor: new PostgresServiceMonitor(database),
  };
}
