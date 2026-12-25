import { headers } from 'next/headers';

/**
 * Suggests a city to someone who hasn't typed one, from what Vercel already knows about the
 * connection. We ask no other service, and elsewhere there is simply no suggestion.
 */
export async function guessCityName(): Promise<string> {
  const city = (await headers()).get('x-vercel-ip-city');
  return city ? decodeURIComponent(city) : '';
}
