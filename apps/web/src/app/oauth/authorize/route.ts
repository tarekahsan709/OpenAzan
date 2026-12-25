import { parseAuthorizationRequest } from '@/server/account-linking/authorization-request.ts';
import { redirectTo } from '@/server/redirect-to.ts';
import { readSession } from '@/server/session.ts';

/** Where the Alexa app brings someone who turns the skill on there instead of on our website. */
export async function GET(request: Request): Promise<Response> {
  const alexaRequest = parseAuthorizationRequest(new URL(request.url).searchParams);
  if (!alexaRequest) return new Response('This is not a valid request.', { status: 400 });

  const session = await readSession();
  session.alexaRequest = alexaRequest;
  await session.save();

  return redirectTo('/allow-alexa');
}
