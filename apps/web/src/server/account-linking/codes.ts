import { randomBytes } from 'node:crypto';
import type { ListenerId } from '@openazan/core';
import { website } from '../website.ts';

const CODE_LASTS_MS = 5 * 60_000;

export interface CodeRequest {
  /** Where the code is sent. Alexa has to name the same address when it uses the code. */
  readonly redirectUri: string;
  readonly codeChallenge?: string | undefined;
}

/** Issues a one-time code that lets Alexa fetch a token for this listener. */
export async function issueCode(
  listenerId: ListenerId,
  { redirectUri, codeChallenge }: CodeRequest,
): Promise<string> {
  const { accountTokens, clock } = website.ports;
  const code = randomToken();
  await accountTokens.saveCode({
    code,
    listenerId,
    redirectUri,
    expiresAt: new Date(clock.now().getTime() + CODE_LASTS_MS),
    ...(codeChallenge && { codeChallenge, codeChallengeMethod: 'S256' }),
  });
  return code;
}

export function randomToken(): string {
  return randomBytes(32).toString('base64url');
}
