import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  HomeUnlinkedError,
  type Clock,
  type CredentialExchange,
  type HomeIdentifier,
} from '../../application/ports.ts';
import type { EventCredentials, HomeId } from '../../domain/home.ts';

const TOKEN_URL = 'https://api.amazon.com/auth/o2/token';
const PROFILE_URL = 'https://api.amazon.com/user/profile';
const TIMEOUT_MS = 5000;

const tokenResponse = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  expires_in: z.number(),
});
const errorResponse = z.object({ error: z.string() });
const profileResponse = z.object({ user_id: z.string() });

export interface LoginWithAmazonOptions {
  readonly clientId: string;
  readonly readClientSecret: () => Promise<string>;
  readonly clock: Pick<Clock, 'now'>;
  readonly fetch?: typeof fetch;
}

/** Amazon's OAuth server: it says who a request is for and issues event credentials. */
export class LoginWithAmazon implements HomeIdentifier, CredentialExchange {
  readonly #options: LoginWithAmazonOptions;
  readonly #fetch: typeof fetch;

  constructor(options: LoginWithAmazonOptions) {
    this.#options = options;
    this.#fetch = options.fetch ?? fetch;
  }

  async identify(accountToken: string): Promise<HomeId> {
    const response = await this.#fetch(PROFILE_URL, {
      headers: { authorization: `Bearer ${accountToken}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok)
      throw new Error(`Amazon profile request failed: ${response.status}`);

    const { user_id: userId } = profileResponse.parse(await response.json());
    // Keep only a one-way hash, so our tables never say who a home belongs to.
    return createHash('sha256').update(userId).digest('hex') as HomeId;
  }

  exchange(code: string): Promise<EventCredentials> {
    return this.#requestToken({ grant_type: 'authorization_code', code });
  }

  /** @throws {HomeUnlinkedError} if the home has withdrawn its permission. */
  refresh(refreshToken: string): Promise<EventCredentials> {
    return this.#requestToken({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });
  }

  async #requestToken(grant: Record<string, string>): Promise<EventCredentials> {
    const { clientId, readClientSecret, clock } = this.#options;
    const response = await this.#fetch(TOKEN_URL, {
      method: 'POST',
      body: new URLSearchParams({
        ...grant,
        client_id: clientId,
        client_secret: await readClientSecret(),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = await response.json();

    if (!response.ok) {
      const reason = errorResponse.safeParse(body).data?.error ?? 'unknown';
      if (reason === 'invalid_grant') {
        throw new HomeUnlinkedError('Amazon no longer accepts this grant');
      }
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
