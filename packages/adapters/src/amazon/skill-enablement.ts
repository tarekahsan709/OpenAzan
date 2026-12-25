import { z } from 'zod';
import type { AlexaRegion } from '@openazan/core';
import type { AmazonEndpoints } from './amazon-endpoints.ts';

/** Alexa calls our token endpoint before it answers, so allow for a slow round trip. */
const TIMEOUT_MS = 15_000;

const refusal = z.object({ message: z.string() }).partial();

export interface SkillEnablementOptions {
  readonly skillId: string;
  readonly stage: 'development' | 'live';
  /** The regions we run in, in the order to try them. */
  readonly regions: readonly AlexaRegion[];
  readonly endpoints: AmazonEndpoints;
  readonly fetch?: typeof fetch;
}

export interface AccountLinkRequest {
  /** One of our own codes, which Alexa swaps for a token at our token endpoint. */
  readonly code: string;
  readonly redirectUri: string;
}

/** Turns the skill on for a person and links their account, without a visit to the Alexa app. */
export class SkillEnablement {
  readonly #options: SkillEnablementOptions;
  readonly #fetch: typeof fetch;

  constructor(options: SkillEnablementOptions) {
    this.#options = options;
    this.#fetch = options.fetch ?? fetch;
  }

  /** @throws if no region accepts the request. Only the account's own region does. */
  async enable(amazonAccessToken: string, link: AccountLinkRequest): Promise<void> {
    const refusals: string[] = [];
    for (const region of this.#options.regions) {
      const response = await this.#request(region, amazonAccessToken, link);
      if (response.ok) return;
      refusals.push(`${region}: ${response.status} ${await readMessage(response)}`);
    }
    throw new Error(`Alexa did not turn the skill on. ${refusals.join('; ')}`);
  }

  #request(
    region: AlexaRegion,
    accessToken: string,
    { code, redirectUri }: AccountLinkRequest,
  ) {
    const { endpoints, skillId, stage } = this.#options;
    const url = `${endpoints.alexa[region]}/v1/users/~current/skills/${skillId}/enablement`;
    return this.#fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${accessToken}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        stage,
        accountLinkRequest: { type: 'AUTH_CODE', authCode: code, redirectUri },
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  }
}

async function readMessage(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => undefined);
  return refusal.safeParse(body).data?.message ?? 'no reason given';
}
