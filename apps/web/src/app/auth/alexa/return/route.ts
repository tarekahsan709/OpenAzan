import { linkingReturnUrl } from '@openazan/config';
import { issueCode } from '@/server/account-linking/codes.ts';
import { redirectTo } from '@/server/redirect-to.ts';
import { readSession } from '@/server/session.ts';
import { returnFromAmazon } from '@/server/trip-to-amazon.ts';
import { config, website } from '@/server/website.ts';

/** Turns the skill on for someone who has just agreed to it on Amazon's page. */
export async function GET(request: Request): Promise<Response> {
  const result = await returnFromAmazon(request, 'connect-alexa');
  const { locale } = result;
  if (result.kind === 'declined') return redirectTo(`/${locale}/setup`);
  if (result.kind === 'unexpected') return redirectTo(`/${locale}/setup?problem=link`);

  const { listenerId } = await readSession();
  if (!listenerId) return redirectTo(`/${locale}`);

  const redirectUri = linkingReturnUrl(config.appUrl);
  try {
    const { accessToken } = await website.skillClient.exchange(result.code, redirectUri);
    await website.skillEnablement.enable(accessToken, {
      code: await issueCode(listenerId, { redirectUri }),
      redirectUri,
    });
    return redirectTo(`/${locale}/setup?linking=1`);
  } catch (error) {
    website.ports.logger.error('Turning the skill on failed', error);
    return redirectTo(`/${locale}/setup?problem=link`);
  }
}
