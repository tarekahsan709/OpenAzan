import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  AlexaUnlinkedError,
  type AmazonIdentity,
  type Clock,
  type CredentialExchange,
  type EventCredentials,
} from '@openazan/core';
import type { AmazonEndpoints } from './amazon-endpoints.ts';

const TIMEOUT_MS = 5000;

const tokenResponse = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  expires_in: z.number(),
});
const errorResponse = z.object({ error: z.string() });
const profileResponse = z.object({ user_id: z.string(), email: z.email() });

/** Amazon doesn't know a code or token, or no longer accepts it. */
class InvalidGrantError extends Error {
  override readonly name = 'InvalidGrantError';

  constructor() {
    super('Amazon refused a code or token');
  }
}

/** What we ask a person to agree to on Amazon's page. */
export type AmazonScope = 'profile' | 'alexa::skills:account_linking';

export interface ConsentRequest {
  readonly scope: AmazonScope;
  readonly redirectUri: string;
  /** Comes back unchanged, so we can tell that the answer belongs to our question. */
  readonly state: string;
}

export interface LoginWithAmazonOptions {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly endpoints: AmazonEndpoints;
  readonly clock: Pick<Clock, 'now'>;
  readonly fetch?: typeof fetch;
}

/**
 * One client of Amazon's OAuth server. We have two: the website, which people sign in to, and
 * the Alexa skill, which may link accounts and send sensor events.
 */
export class LoginWithAmazon implements CredentialExchange {
  readonly #options: LoginWithAmazonOptions;
  readonly #fetch: typeof fetch;

  constructor(options: LoginWithAmazonOptions) {
    this.#options = options;
    this.#fetch = options.fetch ?? fetch;
  }

  /** The page on Amazon to send a person to. */
  consentUrl({ scope, redirectUri, state }: ConsentRequest): string {
    const { endpoints, clientId } = this.#options;
    const query = new URLSearchParams({
      client_id: clientId,
      response_type: 'code',
      scope,
      redirect_uri: redirectUri,
      state,
    });
    return `${endpoints.consent}?${query.toString()}`;
  }

  /** Swaps a one-time code for tokens. A code from Alexa itself has no redirect address. */
  exchange(code: string, redirectUri?: string): Promise<EventCredentials> {
    return this.#requestToken({
      grant_type: 'authorization_code',
      code,
      ...(redirectUri && { redirect_uri: redirectUri }),
    });
  }

  /** @throws {AlexaUnlinkedError} if the person has withdrawn their permission. */
  async refresh(refreshToken: string): Promise<EventCredentials> {
    try {
      return await this.#requestToken({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      });
    } catch (error) {
      if (!(error instanceof InvalidGrantError)) throw error;
      throw new AlexaUnlinkedError('Amazon no longer accepts this permission');
    }
  }

  async identify(accessToken: string): Promise<AmazonIdentity> {
    const response = await this.#fetch(this.#options.endpoints.profile, {
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok)
      throw new Error(`Amazon profile request failed: ${response.status}`);

    const { user_id: userId, email } = profileResponse.parse(await response.json());
    // Keep only a one-way hash, so our tables never hold anyone's Amazon ID.
    return { accountHash: createHash('sha256').update(userId).digest('hex'), email };
  }

  async #requestToken(grant: Record<string, string>): Promise<EventCredentials> {
    const { clientId, clientSecret, endpoints, clock } = this.#options;
    const response = await this.#fetch(endpoints.token, {
      method: 'POST',
      body: new URLSearchParams({
        ...grant,
        client_id: clientId,
        client_secret: clientSecret,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = await response.json();

    if (!response.ok) {
      const reason = errorResponse.safeParse(body).data?.error ?? 'unknown';
      if (reason === 'invalid_grant') throw new InvalidGrantError();
      throw new Error(`Amazon token request failed: ${response.status} ${reason}`);
    }

    const token = tokenResponse.parse(body);
    return {
      accessToken: token.access_token,
      refreshToken: token.refresh_token,
      expiresAt: new Date(clock.now().getTime() + token.expires_in * 1000),
    };
  }
}
