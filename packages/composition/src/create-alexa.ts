import {
  AlexaAccess,
  AlexaMotionSensor,
  AlexaSkillSwitch,
  AMAZON,
  LoginWithAmazon,
  pretendAmazon,
} from '@openazan/adapters/amazon';
import { systemClock as clock } from '@openazan/adapters/system';
import type { SharedConfig } from '@openazan/config';
import type { AlexaLinkRepository } from '@openazan/core';

/** Our side of Amazon: the skill's own client, and what it may do for a listener. */
export function createAlexa(
  { alexa, pretendServicesUrl }: SharedConfig,
  links: AlexaLinkRepository,
) {
  const endpoints = pretendServicesUrl ? pretendAmazon(pretendServicesUrl) : AMAZON;
  const skillClient = new LoginWithAmazon({ ...alexa, endpoints, clock });
  const access = new AlexaAccess({ amazon: skillClient, links, clock });
  return {
    endpoints,
    skillClient,
    sensor: new AlexaMotionSensor({ endpoints, access, clock }),
    skillSwitch: new AlexaSkillSwitch({ skillId: alexa.skillId, endpoints, access }),
  };
}
