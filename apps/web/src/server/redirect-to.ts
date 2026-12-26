import { config } from './website.ts';

/** Redirects within the website, whatever address a proxy in front of it reports. */
export function redirectTo(path: string): Response {
  return Response.redirect(`${config.appUrl}${path}`, 303);
}
