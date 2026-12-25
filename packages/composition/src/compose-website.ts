import { LoginWithAmazon, SkillEnablement } from '@openazan/adapters/amazon';
import { OpenMeteoCitySearch } from '@openazan/adapters/places';
import type { WebsiteConfig } from '@openazan/config';
import { composeService } from './compose-service.ts';

/** The service, and what only the website uses on top of it. */
export function composeWebsite(config: WebsiteConfig) {
  const service = composeService(config);
  const { endpoints, ports } = service;

  return {
    ...service,
    citySearch: new OpenMeteoCitySearch(config.pretendServicesUrl),
    /** The website's own Amazon client, which people sign in with. */
    loginClient: new LoginWithAmazon({ ...config.login, endpoints, clock: ports.clock }),
    skillEnablement: new SkillEnablement({
      skillId: config.alexa.skillId,
      stage: config.skillStage,
      regions: config.alexa.regions,
      endpoints,
    }),
  };
}

export type Website = ReturnType<typeof composeWebsite>;
