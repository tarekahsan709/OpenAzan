import { redirectTo } from '@/server/redirect-to.ts';
import { readSession } from '@/server/session.ts';
import { website } from '@/server/website.ts';

/** Gives a listener everything we hold about them, as a file. */
export async function GET(): Promise<Response> {
  const { listenerId } = await readSession();
  const data = listenerId && (await website.accounts.exportData(listenerId));
  if (!data) return redirectTo('/');

  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      'content-type': 'application/json',
      'content-disposition': 'attachment; filename="openazan-my-data.json"',
      'cache-control': 'no-store',
    },
  });
}
