import { website } from '@/server/website.ts';

/** Anyone may ask, so a crowd of them must not keep the database busy. */
const REMEMBER_MS = 30_000;

let last:
  { readonly problems: Promise<readonly string[]>; readonly at: number } | undefined;

/**
 * Answers 503 when azans aren't going out, for a monitoring service to watch. It says what is
 * wrong, but nothing about anyone who uses the app.
 */
export async function GET(): Promise<Response> {
  if (!last || Date.now() - last.at > REMEMBER_MS) {
    last = { problems: findProblems(), at: Date.now() };
  }
  const problems = await last.problems;
  return Response.json(
    { problems },
    {
      status: problems.length === 0 ? 200 : 503,
      headers: { 'cache-control': 'no-store' },
    },
  );
}

async function findProblems(): Promise<readonly string[]> {
  try {
    return (await website.checkHealth.run()).problems;
  } catch (error) {
    website.ports.logger.error('The health check failed', error);
    return ['database-unreachable'];
  }
}
