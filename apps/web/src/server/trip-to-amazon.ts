import { hasLocale } from 'next-intl';
import type { AmazonScope, LoginWithAmazon } from '@openazan/adapters/amazon';
import { routing } from '@/i18n/routing.ts';
import { randomToken } from './account-linking/codes.ts';
import { readSession, type Trip } from './session.ts';
import { website } from './website.ts';

const TRIP_LASTS_MS = 10 * 60_000;

interface Destination {
  readonly purpose: Trip['purpose'];
  readonly client: LoginWithAmazon;
  readonly scope: AmazonScope;
  readonly redirectUri: string;
}

/** Sends someone to Amazon to agree to something, and notes that we expect them back. */
export async function leaveForAmazon(
  request: Request,
  { purpose, client, scope, redirectUri }: Destination,
): Promise<Response> {
  const requested = new URL(request.url).searchParams.get('locale');
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;
  const state = randomToken();

  const session = await readSession();
  session.trip = { purpose, state, locale, expiresAt: Date.now() + TRIP_LASTS_MS };
  await session.save();
  return Response.redirect(client.consentUrl({ scope, redirectUri, state }));
}

export type ReturnFromAmazon =
  | { readonly kind: 'agreed'; readonly code: string; readonly locale: Trip['locale'] }
  | { readonly kind: 'declined'; readonly locale: Trip['locale'] }
  | { readonly kind: 'unexpected'; readonly locale: Trip['locale'] };

/** Checks that the visitor is back from the trip we sent them on. Each trip counts once. */
export async function returnFromAmazon(
  request: Request,
  purpose: Trip['purpose'],
): Promise<ReturnFromAmazon> {
  const parameters = new URL(request.url).searchParams;
  const session = await readSession();
  const { trip } = session;
  delete session.trip;
  await session.save();

  const locale = trip?.locale ?? routing.defaultLocale;
  const isExpected =
    trip?.purpose === purpose &&
    trip.state === parameters.get('state') &&
    trip.expiresAt > Date.now();
  if (!isExpected) return { kind: 'unexpected', locale };

  const code = parameters.get('code');
  if (code) return { kind: 'agreed', code, locale };
  const error = parameters.get('error') ?? 'no code';
  if (error === 'access_denied') return { kind: 'declined', locale };
  website.ports.logger.error('Amazon could not ask the visitor', new Error(error));
  return { kind: 'unexpected', locale };
}
