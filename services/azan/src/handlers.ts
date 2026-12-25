import type { RequestEnvelope } from 'ask-sdk-model';
import type { Service } from '@openazan/composition';
import type { ServiceConfig } from '@openazan/config';
import type { AlexaRegion } from '@openazan/core';
import { createSkill } from './skill/create-skill.ts';
import { createDirectiveHandler } from './smart-home/directive-handler.ts';

/** What each function does, apart from how AWS starts it. */

/** Keeps the coming days planned. Runs every few minutes, so changes take effect soon. */
export async function runPlanner({ planAzans, tidyUp }: Service): Promise<void> {
  await planAzans.renew();
  await tidyUp.run();
}

/** Trips and clears the sensors. Runs every minute. */
export function runSender({ runDueAzans }: Service): Promise<void> {
  return runDueAzans.run();
}

/** Answers the smart home half of the skill: linking, and describing the sensor. */
export function answerSmartHome(
  { linkAlexa, ports }: Service,
  request: unknown,
  region: AlexaRegion,
): Promise<object> {
  return createDirectiveHandler({ linkAlexa, region, ...ports })(request);
}

/** Answers the custom half of the skill: opening, voice requests and playback. */
export function answerSkill(
  { openSkill, recordStart, ports }: Service,
  request: RequestEnvelope,
  { appUrl, alexa }: ServiceConfig,
): Promise<object> {
  const skill = createSkill(alexa.skillId, { appUrl, openSkill, recordStart, ...ports });
  return skill.invoke(request);
}
