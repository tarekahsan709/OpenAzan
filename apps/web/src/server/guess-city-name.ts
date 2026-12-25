import { headers } from 'next/headers';

/**
 * Suggests a city to someone who hasn't typed one, from what Vercel already knows about the
 * connection. We look it up like a name they had typed. Elsewhere there is no suggestion.
 */
export async function guessCityName(): Promise<string> {
  const city = (await headers()).get('x-vercel-ip-city');
  return city ? decodeURIComponent(city) : '';
}
