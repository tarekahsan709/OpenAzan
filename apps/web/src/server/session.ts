import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { deriveKey } from '@openazan/adapters/system';
import type { AmazonIdentity, ListenerId, Locale } from '@openazan/core';
import type { AuthorizationRequest } from './account-linking/authorization-request.ts';
import { config } from './website.ts';

const DAYS_SIGNED_IN = 60;
const ALEXA_WAITS_MS = 15 * 60_000;

/** A visit to Amazon that we expect someone to come back from. */
export interface Trip {
  readonly purpose: 'sign-in' | 'connect-alexa';
  /** Amazon returns this unchanged. If it differs, the answer isn't to our question. */
  readonly state: string;
  readonly locale: Locale;
  readonly expiresAt: number;
}

/** What we remember about a visitor. It travels in one encrypted cookie. */
export interface SessionData {
  listenerId?: ListenerId;
  /** Has signed in with Amazon, but hasn't agreed to an account yet. */
  newcomer?: AmazonIdentity;
  trip?: Trip;
  /** Set while the Alexa app waits for a listener. Read it with `pendingAlexaRequest`. */
  alexaRequest?: AuthorizationRequest & { readonly expiresAt: number };
}

export async function readSession() {
  return getIronSession<SessionData>(await cookies(), {
    cookieName: 'openazan',
    password: deriveKey(config.appSecret, 'website-sessions').toString('hex'),
    ttl: DAYS_SIGNED_IN * 24 * 60 * 60,
    cookieOptions: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.appUrl.startsWith('https://'),
      path: '/',
    },
  });
}

export async function rememberAlexaRequest(request: AuthorizationRequest): Promise<void> {
  const session = await readSession();
  session.alexaRequest = { ...request, expiresAt: Date.now() + ALEXA_WAITS_MS };
  await session.save();
}

/** Leaves out a request from long ago, or a later sign-in would still answer it. */
export function pendingAlexaRequest({
  alexaRequest,
}: SessionData): AuthorizationRequest | undefined {
  return alexaRequest && alexaRequest.expiresAt > Date.now() ? alexaRequest : undefined;
}
