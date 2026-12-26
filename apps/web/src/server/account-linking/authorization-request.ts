import { ACCOUNT_LINKING_CLIENT_ID, alexaRedirectUrls } from '@openazan/config';
import { z } from 'zod';
import { config } from '../website.ts';

const requestSchema = z.object({
  response_type: z.literal('code'),
  client_id: z.literal(ACCOUNT_LINKING_CLIENT_ID),
  // Sending a code anywhere else would hand someone's account to a stranger.
  redirect_uri: z.enum(alexaRedirectUrls(config.alexaVendorId)),
  // It travels in our cookie, which browsers drop if it grows past 4 KB.
  state: z.string().min(1).max(1500),
  code_challenge: z.string().min(43).max(128).optional(),
  code_challenge_method: z.literal('S256').optional(),
});

/** What the Alexa app asks for when someone turns the skill on there. */
export interface AuthorizationRequest {
  readonly redirectUri: string;
  readonly state: string;
  readonly codeChallenge?: string | undefined;
}

/** Returns `undefined` for anything that isn't a proper request from Alexa. */
export function parseAuthorizationRequest(
  parameters: URLSearchParams,
): AuthorizationRequest | undefined {
  const { data } = requestSchema.safeParse(Object.fromEntries(parameters));
  return (
    data && {
      redirectUri: data.redirect_uri,
      state: data.state,
      codeChallenge: data.code_challenge,
    }
  );
}
