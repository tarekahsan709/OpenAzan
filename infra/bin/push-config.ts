import { PutParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { AWS_REGIONS } from '@openazan/adapters/amazon';
import { readServiceConfig, SERVICE_VARIABLE_NAMES } from '@openazan/config';
import { CONFIG_PARAMETER } from '../lib/azan-function.ts';

/** Stores the settings from `.env`, encrypted, in every region that has functions. */
const { alexa, appUrl } = readServiceConfig(process.env);
if (!appUrl.startsWith('https://')) {
  throw new Error(`These settings are for ${appUrl}, which only this computer can reach`);
}
const settings = Object.fromEntries(
  SERVICE_VARIABLE_NAMES.map((name) => [name, process.env[name] ?? '']),
);

for (const alexaRegion of alexa.regions) {
  const region = AWS_REGIONS[alexaRegion];
  await new SSMClient({ region }).send(
    new PutParameterCommand({
      Name: CONFIG_PARAMETER,
      Value: JSON.stringify(settings),
      Type: 'SecureString',
      Overwrite: true,
    }),
  );
  console.log(`Stored the settings in ${region}`);
}
