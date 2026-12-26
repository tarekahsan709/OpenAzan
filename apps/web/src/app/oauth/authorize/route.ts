import { parseAuthorizationRequest } from '@/server/account-linking/authorization-request.ts';
import { redirectTo } from '@/server/redirect-to.ts';
import { rememberAlexaRequest } from '@/server/session.ts';

/** Where the Alexa app brings someone who turns the skill on there instead of on our website. */
export async function GET(request: Request): Promise<Response> {
  const alexaRequest = parseAuthorizationRequest(new URL(request.url).searchParams);
  if (!alexaRequest) return new Response('This is not a valid request.', { status: 400 });

  await rememberAlexaRequest(alexaRequest);
  return redirectTo('/allow-alexa');
}
