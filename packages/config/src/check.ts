import { ConfigError, readWebsiteConfig } from './config.ts';

/** Run by `pnpm config:check`, with the variables from `.env` if there is one. */
try {
  const { appUrl, alexa } = readWebsiteConfig(process.env);
  console.log(
    `Every setting is in order for ${appUrl}, serving ${alexa.regions.join(', ')}.`,
  );
} catch (error) {
  if (!(error instanceof ConfigError)) throw error;
  console.error(error.message);
  process.exitCode = 1;
}
