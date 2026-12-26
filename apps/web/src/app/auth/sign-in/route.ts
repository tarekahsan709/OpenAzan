import { signInReturnUrl } from '@openazan/config';
import { leaveForAmazon } from '@/server/trip-to-amazon.ts';
import { config, website } from '@/server/website.ts';

export function GET(request: Request): Promise<Response> {
  return leaveForAmazon(request, {
    purpose: 'sign-in',
    client: website.loginClient,
    scope: 'profile',
    redirectUri: signInReturnUrl(config.appUrl),
  });
}
