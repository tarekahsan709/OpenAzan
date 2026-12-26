'use server';

import { getLocale } from 'next-intl/server';
import { redirect as leaveTo } from 'next/navigation';
import { redirect } from '@/i18n/navigation.ts';
import { issueCode } from '@/server/account-linking/codes.ts';
import { requireListenerId } from '@/server/current-listener.ts';
import { pendingAlexaRequest, readSession } from '@/server/session.ts';
import { website } from '@/server/website.ts';

/**
 * Creates the account of someone who has read what we keep and agreed to it. An account can
 * reveal a person's religion, so European law asks for a clear yes and not just a button.
 */
export async function createAccount(form: FormData): Promise<void> {
  const locale = await getLocale();
  const session = await readSession();
  const { newcomer } = session;
  if (!newcomer) return redirect({ href: '/', locale });
  if (!form.has('agreed')) return redirect({ href: '/welcome', locale });

  const { id } = await website.accounts.signUp({ ...newcomer, locale });
  session.listenerId = id;
  delete session.newcomer;
  await session.save();
  const href = pendingAlexaRequest(session) ? '/allow-alexa' : '/setup';
  return redirect({ href, locale });
}

export async function signOut(): Promise<void> {
  const session = await readSession();
  session.destroy();
  return redirect({ href: '/', locale: await getLocale() });
}

export async function deleteAccount(): Promise<void> {
  const listenerId = await requireListenerId();
  await website.accounts.delete(listenerId);
  const session = await readSession();
  session.destroy();
  return redirect({ href: '/?deleted=1', locale: await getLocale() });
}

/** Answers the Alexa app, which has been waiting for the listener to allow the link. */
export async function answerAlexa(form: FormData): Promise<void> {
  const listenerId = await requireListenerId();
  const session = await readSession();
  const alexaRequest = pendingAlexaRequest(session);
  if (!alexaRequest) return redirect({ href: '/home', locale: await getLocale() });
  delete session.alexaRequest;
  await session.save();

  const answer = new URL(alexaRequest.redirectUri);
  answer.searchParams.set('state', alexaRequest.state);
  if (form.get('answer') === 'allow') {
    answer.searchParams.set('code', await issueCode(listenerId, alexaRequest));
  } else {
    answer.searchParams.set('error', 'access_denied');
  }
  return leaveTo(answer.href);
}
