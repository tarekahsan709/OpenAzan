import { signInReturnUrl } from '@openazan/config';
import { redirectTo } from '@/server/redirect-to.ts';
import { pendingAlexaRequest, readSession } from '@/server/session.ts';
import { returnFromAmazon } from '@/server/trip-to-amazon.ts';
import { config, website } from '@/server/website.ts';

/** Where people arrive after signing in with Amazon. */
export async function GET(request: Request): Promise<Response> {
  const result = await returnFromAmazon(request, 'sign-in');
  const { locale } = result;
  if (result.kind === 'declined') return redirectTo(`/${locale}`);
  if (result.kind === 'unexpected') return redirectTo(`/${locale}?problem=sign-in`);

  try {
    const { loginClient, accounts } = website;
    const { accessToken } = await loginClient.exchange(
      result.code,
      signInReturnUrl(config.appUrl),
    );
    const identity = await loginClient.identify(accessToken);
    const listener = await accounts.recognise(identity);

    const session = await readSession();
    if (listener) session.listenerId = listener.id;
    else session.newcomer = identity;
    await session.save();

    if (!listener) return redirectTo(`/${locale}/welcome`);
    const page = pendingAlexaRequest(session) ? 'allow-alexa' : 'home';
    return redirectTo(`/${listener.locale}/${page}`);
  } catch (error) {
    website.ports.logger.error('Signing in failed', error);
    return redirectTo(`/${locale}?problem=sign-in`);
  }
}
