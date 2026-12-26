import { linkingReturnUrl } from '@openazan/config';
import { leaveForAmazon } from '@/server/trip-to-amazon.ts';
import { config, website } from '@/server/website.ts';

/** Asks Amazon whether we may turn the skill on for the person who is signed in. */
export function GET(request: Request): Promise<Response> {
  return leaveForAmazon(request, {
    purpose: 'connect-alexa',
    client: website.skillClient,
    scope: 'alexa::skills:account_linking',
    redirectUri: linkingReturnUrl(config.appUrl),
  });
}
