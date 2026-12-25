import type { RequestEnvelope } from 'ask-sdk-model';
import { z } from 'zod';
import { AWS_REGIONS } from '@openazan/adapters/amazon';
import type { Service } from '@openazan/composition';
import type { ServiceConfig } from '@openazan/config';
import { ALEXA_REGIONS, type AlexaRegion } from '@openazan/core';
import { createSkill } from './skill/create-skill.ts';
import { createDirectiveHandler } from './smart-home/directive-handler.ts';

/** What our gateway on AWS sends. `infra/alexa-gateway.yaml` is the other side of this. */
const messageSchema = z.object({
  /** Where the gateway runs, which tells us where the listener's Alexa account lives. */
  awsRegion: z.string(),
  /** What Alexa said, word for word. */
  request: z.record(z.string(), z.unknown()),
});

/** Answers both halves of the skill. Only the smart home half speaks in directives. */
export async function answerAlexa(
  service: Service,
  config: ServiceConfig,
  message: unknown,
): Promise<object> {
  const { awsRegion, request } = messageSchema.parse(message);
  return 'directive' in request
    ? answerSmartHome(service, request, alexaRegionIn(awsRegion))
    : answerSkill(service, config, request);
}

/** The smart home half: linking an account, and describing the sensor. */
function answerSmartHome(
  { linkAlexa, ports }: Service,
  request: object,
  region: AlexaRegion,
): Promise<object> {
  return createDirectiveHandler({ linkAlexa, region, ...ports })(request);
}

/** The custom half: opening the skill, voice requests and playback. */
function answerSkill(
  { openSkill, recordStart, ports }: Service,
  { appUrl, alexa }: ServiceConfig,
  request: object,
): Promise<object> {
  const skill = createSkill(alexa.skillId, { appUrl, openSkill, recordStart, ...ports });
  return skill.invoke(request as RequestEnvelope);
}

function alexaRegionIn(awsRegion: string): AlexaRegion {
  const region = ALEXA_REGIONS.find((name) => AWS_REGIONS[name] === awsRegion);
  if (!region) throw new Error(`No Alexa region is served from ${awsRegion}`);
  return region;
}
