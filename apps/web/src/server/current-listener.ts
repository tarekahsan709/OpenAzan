import { getLocale } from 'next-intl/server';
import { cache } from 'react';
import type { ListenerId, ListenerOverview } from '@openazan/core';
import { redirect } from '@/i18n/navigation.ts';
import { readSession } from './session.ts';
import { website } from './website.ts';

/** Everything about the listener who is signed in, or `undefined` if nobody is. */
export const findOverview = cache(async (): Promise<ListenerOverview | undefined> => {
  const { listenerId } = await readSession();
  return listenerId && website.getOverview.run(listenerId);
});

/** For pages and actions that need a listener. Sends anyone else to the start page. */
export async function requireOverview(): Promise<ListenerOverview> {
  const overview = await findOverview();
  return overview ?? redirect({ href: '/', locale: await getLocale() });
}

export async function requireListenerId(): Promise<ListenerId> {
  return (await requireOverview()).listener.id;
}
