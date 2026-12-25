import type { App } from 'aws-cdk-lib';
import type { AlexaRegion } from '@openazan/core';
import { AlexaStack } from './alexa-stack.ts';
import { ClockStack } from './clock-stack.ts';

export interface OpenAzanProps {
  readonly skillId: string;
  readonly regions: readonly AlexaRegion[];
}

/** Adds every stack: one for each Alexa region, and the clock in the first of them. */
export function addOpenAzan(app: App, { skillId, regions }: OpenAzanProps) {
  const [firstRegion] = regions;
  if (!firstRegion) throw new Error('OpenAzan needs at least one Alexa region');
  return {
    clock: new ClockStack(app, 'OpenAzanClock', { alexaRegion: firstRegion }),
    alexa: regions.map(
      (alexaRegion) =>
        new AlexaStack(app, `OpenAzanAlexa${alexaRegion}`, { alexaRegion, skillId }),
    ),
  };
}
