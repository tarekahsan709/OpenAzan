import { ACCOUNT_LINKING_CLIENT_ID, type WebsiteConfig } from '@openazan/config';
import { z } from 'zod';

const tokenResponse = z.object({ access_token: z.string() });

/** Swaps one of our own codes for our token, as Alexa does while an account is linked. */
export async function fetchAccountToken(
  { appUrl, accountLinkingSecret }: WebsiteConfig,
  code: string,
  redirectUri: string,
): Promise<string> {
  const credentials = `${ACCOUNT_LINKING_CLIENT_ID}:${accountLinkingSecret}`;
  const response = await fetch(`${appUrl}/oauth/token`, {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(credentials).toString('base64')}` },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: ACCOUNT_LINKING_CLIENT_ID,
    }),
  });
  if (!response.ok) throw new Error(`Our token endpoint answered ${response.status}`);
  return tokenResponse.parse(await response.json()).access_token;
}
