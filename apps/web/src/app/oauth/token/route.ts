import { answerTokenRequest } from '@/server/account-linking/token-server.ts';

export function POST(request: Request): Promise<Response> {
  return answerTokenRequest(request);
}
