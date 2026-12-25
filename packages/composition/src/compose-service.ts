import { SmtpAlertMailer } from '@openazan/adapters/email';
import { connect } from '@openazan/adapters/postgres';
import { consoleLogger, systemClock } from '@openazan/adapters/system';
import type { SharedConfig } from '@openazan/config';
import type { FileStorage, Ports } from '@openazan/core';
import { createAlexa } from './create-alexa.ts';
import { createStores } from './create-stores.ts';
import { createUseCases } from './create-use-cases.ts';

/** Connects every use case to the real world. Nothing here does any work by itself. */
export function composeService(config: SharedConfig) {
  const { database, close } = connect(config.databaseUrl);
  const { accountTokens, ...stores } = createStores(database, config.appSecret);
  const { endpoints, skillClient, ...alexa } = createAlexa(config, stores.links);
  const { smtpUrl, from } = config.email;

  const ports: Ports = {
    ...stores,
    ...alexa,
    accountTokens,
    credentials: skillClient,
    clock: systemClock,
    logger: consoleLogger,
    files: recordingsOf(config),
    mailer: new SmtpAlertMailer({ url: smtpUrl, from, appUrl: config.appUrl }),
  };
  return {
    ...createUseCases(ports),
    ports,
    endpoints,
    skillClient,
    /** The whole store of tokens, for the website, which issues them. */
    accountTokens,
    /** Closes the database connections. The service can't be used after this. */
    close,
  };
}

export type Service = ReturnType<typeof composeService>;

/** The azan service hands out the recordings itself, so an Echo needs only that address. */
function recordingsOf({ azanServiceUrl }: SharedConfig): FileStorage {
  return { urlFor: (fileKey) => `${azanServiceUrl}/recordings/${fileKey}` };
}
