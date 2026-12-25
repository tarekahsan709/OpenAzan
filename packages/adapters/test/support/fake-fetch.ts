import { vi } from 'vitest';

interface Reply {
  readonly status: number;
  readonly body?: unknown;
}

/** Answers requests with the given replies in order, and keeps what was sent. */
export function fakeFetch(...replies: Reply[]) {
  return vi.fn<typeof fetch>(() => {
    const reply = replies.shift();
    if (!reply) throw new Error('Unexpected extra request');
    return Promise.resolve(
      new Response(reply.body === undefined ? null : JSON.stringify(reply.body), {
        status: reply.status,
      }),
    );
  });
}

/** What a call to the fake sent, with a JSON body already read. */
export function sentTo(fetch: ReturnType<typeof fakeFetch>, call = 0) {
  const [url, init] = fetch.mock.calls[call]!;
  const body: unknown =
    typeof init?.body === 'string' ? JSON.parse(init.body) : (init?.body ?? undefined);
  return { url: url as string, headers: init?.headers, body };
}
