import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { AWS_REGIONS } from '@openazan/adapters/amazon';
import { readServiceConfig, type ServiceConfig } from '@openazan/config';
import { ALEXA_REGIONS, type AlexaRegion } from '@openazan/core';
import { z } from 'zod';

const environmentSchema = z.object({
  /** The encrypted parameter that holds every setting. `pnpm config:push` writes it. */
  CONFIG_PARAMETER: z.string().min(1),
  /** Set by AWS itself. */
  AWS_REGION: z.string().min(1),
});

/** The variables the stack must give each function. */
export type FunctionEnvironment = Omit<z.input<typeof environmentSchema>, 'AWS_REGION'>;

/**
 * Every Echo in a city asks at the same moment, and AWS limits how often settings can be read.
 * Trying a little longer is better than an azan that doesn't play.
 */
const MAX_ATTEMPTS = 6;

export interface Environment {
  readonly config: ServiceConfig;
  /** The Alexa region this function answers. */
  readonly alexaRegion: AlexaRegion;
}

export async function readEnvironment(
  variables: NodeJS.ProcessEnv = process.env,
): Promise<Environment> {
  const { CONFIG_PARAMETER, AWS_REGION } = environmentSchema.parse(variables);
  const alexaRegion = ALEXA_REGIONS.find((region) => AWS_REGIONS[region] === AWS_REGION);
  if (!alexaRegion) throw new Error(`No Alexa region is served from ${AWS_REGION}`);

  const { Parameter } = await new SSMClient({ maxAttempts: MAX_ATTEMPTS }).send(
    new GetParameterCommand({ Name: CONFIG_PARAMETER, WithDecryption: true }),
  );
  const stored = z
    .record(z.string(), z.string())
    .parse(JSON.parse(Parameter?.Value ?? '{}'));
  return { config: readServiceConfig(stored), alexaRegion };
}
