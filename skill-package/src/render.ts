import { mkdir, writeFile } from 'node:fs/promises';
import { AWS_REGIONS } from '@openazan/adapters/amazon';
import { readWebsiteConfig } from '@openazan/config';
import { ALEXA_REGIONS } from '@openazan/core';
import { buildAccountLinking } from './account-linking.ts';
import { buildManifest, localesOf, type Gateway } from './manifest.ts';
import { ENGLISH_VOICE_MODEL } from './voice-model.ts';

/**
 * Writes the files that the ASK CLI uploads:
 * `pnpm skill:render <the gateway's ARN> [<one more for each other region>]`
 */
const buildFolder = new URL('../build/', import.meta.url);
const config = readWebsiteConfig(process.env);
const gateways = process.argv.slice(2).map(toGateway);

const files = {
  'skill.json': buildManifest(gateways, config.appUrl),
  'account-linking.json': buildAccountLinking(config),
  ...Object.fromEntries(
    localesOf(gateways).map((locale) => [`${locale}.json`, ENGLISH_VOICE_MODEL]),
  ),
};
await mkdir(buildFolder, { recursive: true });
for (const [name, content] of Object.entries(files)) {
  await writeFile(new URL(name, buildFolder), `${JSON.stringify(content, null, 2)}\n`);
}
console.log(`Wrote ${Object.keys(files).join(', ')} to skill-package/build`);

/** An ARN names its AWS region, and each Alexa region has an AWS region of its own. */
function toGateway(arn: string): Gateway {
  const [, , service, awsRegion] = arn.split(':');
  const region = ALEXA_REGIONS.find((name) => AWS_REGIONS[name] === awsRegion);
  if (service !== 'lambda' || !region) {
    throw new Error(`${arn} isn't a function in a region that Alexa uses`);
  }
  return { region, arn };
}
