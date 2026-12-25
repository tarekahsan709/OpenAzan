import type { AlexaLink, SkillSwitch } from '@openazan/core';
import type { AlexaAccess } from './alexa-access.ts';
import type { AmazonEndpoints } from './amazon-endpoints.ts';

const TIMEOUT_MS = 5000;

export interface AlexaSkillSwitchOptions {
  readonly skillId: string;
  readonly endpoints: Pick<AmazonEndpoints, 'alexa'>;
  readonly access: AlexaAccess;
  readonly fetch?: typeof fetch;
}

/**
 * Turns the skill off for a listener, with the permission they gave us for sending events.
 * https://developer.amazon.com/docs/alexa/smapi/skill-enablement.html
 */
export class AlexaSkillSwitch implements SkillSwitch {
  readonly #options: AlexaSkillSwitchOptions;
  readonly #fetch: typeof fetch;

  constructor(options: AlexaSkillSwitchOptions) {
    this.#options = options;
    this.#fetch = options.fetch ?? fetch;
  }

  async turnOff(link: AlexaLink): Promise<void> {
    const { access, endpoints, skillId } = this.#options;
    const { credentials, region } = await access.ensureFresh(link);
    const url = `${endpoints.alexa[region]}/v1/users/~current/skills/${skillId}/enablement`;
    const response = await this.#fetch(url, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${credentials.accessToken}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // Not found means that it was off already.
    if (!response.ok && response.status !== 404) {
      throw new Error(`Alexa did not turn the skill off: ${response.status}`);
    }
  }
}
