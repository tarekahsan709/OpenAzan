import { website } from '@/server/website.ts';

/**
 * Answers 503 when azans aren't going out, for a monitoring service to watch. It says what is
 * wrong, but nothing about anyone who uses the app.
 */
export async function GET(): Promise<Response> {
  const headers = { 'cache-control': 'no-store' };
  try {
    const { problems } = await website.checkHealth.run();
    const status = problems.length === 0 ? 200 : 503;
    return Response.json({ problems }, { status, headers });
  } catch (error) {
    website.ports.logger.error('The health check failed', error);
    return Response.json(
      { problems: ['database-unreachable'] },
      { status: 503, headers },
    );
  }
}
