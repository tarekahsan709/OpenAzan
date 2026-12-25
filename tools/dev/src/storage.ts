import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, normalize } from 'node:path';
import { serve } from '@hono/node-server';
import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';

/**
 * The few parts of the S3 protocol the app uses, with files kept in `folder`. It doesn't check
 * signatures, so it is only for development.
 */
export function startStorage(endpoint: string, folder: string) {
  const app = new Hono();
  const pathOf = (context: Context) =>
    `${folder}/storage${normalize(decodeURIComponent(context.req.path))}`;

  app.use(cors({ origin: '*', allowMethods: ['GET', 'HEAD', 'PUT', 'DELETE'] }));

  app.put('/:bucket/*', async (context) => {
    const path = pathOf(context);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, Buffer.from(await context.req.arrayBuffer()));
    return context.body(null, 200, { etag: '"stored"' });
  });

  app.get('/:bucket/*', async (context) => {
    const path = pathOf(context);
    const file = await stat(path).catch(() => undefined);
    if (!file?.isFile()) return context.body(null, 404);

    const headers = {
      'accept-ranges': 'bytes',
      'content-type': 'audio/mpeg',
      'content-length': String(file.size),
      etag: `"${file.mtimeMs}"`,
    };
    const content = new Uint8Array(await readFile(path));
    const range = /^bytes=(\d+)-(\d*)$/.exec(context.req.header('range') ?? '');
    if (!range) return context.body(content, 200, headers);

    const from = Number(range[1]);
    const lastByte = file.size - 1;
    const to = range[2] ? Math.min(Number(range[2]), lastByte) : lastByte;
    return context.body(content.slice(from, to + 1), 206, {
      ...headers,
      'content-length': String(to + 1 - from),
      'content-range': `bytes ${from}-${to}/${file.size}`,
    });
  });

  app.delete('/:bucket/*', async (context) => {
    await rm(pathOf(context), { force: true });
    return context.body(null, 204);
  });

  const server = serve({
    fetch: app.fetch,
    hostname: 'localhost',
    port: Number(new URL(endpoint).port),
  });
  return { stop: () => server.close() };
}
