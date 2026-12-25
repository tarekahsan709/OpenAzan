import { timingSafeEqual } from 'node:crypto';
import OAuth2Server from '@node-oauth/oauth2-server';
import {
  ACCOUNT_LINKING_CLIENT_ID,
  alexaRedirectUrls,
  linkingReturnUrl,
} from '@openazan/config';
import type { ListenerId } from '@openazan/core';
import { config, website } from '../website.ts';
import { randomToken } from './codes.ts';

/**
 * Alexa can only play an azan with a token that still works. A long life means it rarely has
 * to renew one, so a short outage of this website doesn't cost anyone an azan. We look every
 * token up when it is used, so deleting an account still takes effect at once.
 */
const ACCESS_TOKEN_LASTS_SECONDS = 30 * 24 * 60 * 60;

/** Who a token is for. The refresh token stays with it, because Alexa keeps using the same one. */
interface Owner extends OAuth2Server.User {
  readonly listenerId: ListenerId;
  readonly refreshToken?: string;
}

/** The part of a token that the library fills in before it is saved. */
type NewToken = Pick<
  OAuth2Server.Token,
  'accessToken' | 'accessTokenExpiresAt' | 'refreshToken'
>;

const alexa: OAuth2Server.Client = {
  id: ACCOUNT_LINKING_CLIENT_ID,
  grants: ['authorization_code', 'refresh_token'],
  redirectUris: [
    ...alexaRedirectUrls(config.alexaVendorId),
    linkingReturnUrl(config.appUrl),
  ],
};

const { accountTokens } = website.ports;

const model: OAuth2Server.AuthorizationCodeModel & OAuth2Server.RefreshTokenModel = {
  getClient(clientId, clientSecret = '') {
    const isAlexa =
      clientId === ACCOUNT_LINKING_CLIENT_ID &&
      isSame(clientSecret, config.accountLinkingSecret);
    return Promise.resolve(isAlexa && alexa);
  },

  async getAuthorizationCode(code) {
    const found = await accountTokens.findCode(code);
    if (!found) return undefined;
    return {
      authorizationCode: found.code,
      expiresAt: found.expiresAt,
      redirectUri: found.redirectUri,
      client: alexa,
      user: { listenerId: found.listenerId } satisfies Owner,
      ...(found.codeChallenge && {
        codeChallenge: found.codeChallenge,
        codeChallengeMethod: 'S256',
      }),
    };
  },
  revokeAuthorizationCode: ({ authorizationCode }) =>
    accountTokens.useCode(authorizationCode),

  async getRefreshToken(refreshToken) {
    const listenerId = await accountTokens.findListenerByRefreshToken(refreshToken);
    if (!listenerId) return undefined;
    return {
      refreshToken,
      client: alexa,
      user: { listenerId, refreshToken } satisfies Owner,
    };
  },
  // Only called for a server that replaces refresh tokens, which this one doesn't.
  revokeToken: () => Promise.resolve(true),

  async saveToken(
    { accessToken, accessTokenExpiresAt, ...token }: NewToken,
    client,
    user,
  ) {
    const { listenerId, refreshToken = token.refreshToken } = user as Owner;
    if (!refreshToken || !accessTokenExpiresAt)
      throw new Error('The token is incomplete');
    await accountTokens.saveToken({
      listenerId,
      accessToken,
      refreshToken,
      expiresAt: accessTokenExpiresAt,
    });
    return { accessToken, accessTokenExpiresAt, refreshToken, client, user };
  },

  generateAccessToken: () => Promise.resolve(randomToken()),
  generateRefreshToken: () => Promise.resolve(randomToken()),

  // Two more that the library's types insist on. `issueCode` creates the codes, because the
  // listener agrees on a page of ours, and the azan service checks access tokens itself.
  saveAuthorizationCode: () => Promise.resolve(undefined),
  getAccessToken: () => Promise.resolve(undefined),
};

const server = new OAuth2Server({
  model,
  accessTokenLifetime: ACCESS_TOKEN_LASTS_SECONDS,
  // Alexa may run two renewals at once, so a refresh token has to keep working.
  alwaysIssueNewRefreshToken: false,
});

/** Answers Alexa's requests for a token, in the exact form OAuth 2.0 asks for. */
export async function answerTokenRequest(request: Request): Promise<Response> {
  const incoming = new OAuth2Server.Request({
    method: request.method,
    headers: Object.fromEntries(request.headers),
    query: {},
    body: Object.fromEntries(new URLSearchParams(await request.text())),
  });
  const outgoing = new OAuth2Server.Response({});

  try {
    await server.token(incoming, outgoing);
  } catch (error) {
    if (!(error instanceof OAuth2Server.OAuthError) || error.code >= 500) {
      website.ports.logger.error('A token request failed', error);
    }
  }
  return Response.json(outgoing.body, {
    status: outgoing.status ?? 500,
    headers: { ...outgoing.headers, 'cache-control': 'no-store' },
  });
}

function isSame(given: string, expected: string): boolean {
  const [one, other] = [Buffer.from(given), Buffer.from(expected)];
  return one.length === other.length && timingSafeEqual(one, other);
}
