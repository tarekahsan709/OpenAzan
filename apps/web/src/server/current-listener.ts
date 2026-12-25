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

/** For pages that need a listener. Sends anyone else to the start page. */
export async function requireOverview(): Promise<ListenerOverview> {
  return (await findOverview()) ?? goToStart();
}

/** The same for actions, which only need to know whose request it is. */
export async function requireListenerId(): Promise<ListenerId> {
  const { listenerId } = await readSession();
  const listener = listenerId && (await website.ports.listeners.find(listenerId));
  return listener ? listener.id : goToStart();
}

async function goToStart(): Promise<never> {
  return redirect({ href: '/', locale: await getLocale() });
}
