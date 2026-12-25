'use server';

import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import type { SpeakerId } from '@openazan/core';
import { placeSchema } from '@openazan/times';
import { redirect } from '@/i18n/navigation.ts';
import { requireListenerId } from '@/server/current-listener.ts';
import { website } from '@/server/website.ts';

/** The pages these actions can be used from, and return to. */
const pageSchema = z.enum(['/setup', '/home', '/settings']);

const citySchema = placeSchema.extend({
  name: z.string().trim().min(1).max(100),
  country: z.string().regex(/^[A-Z]{2}$/),
});

export async function chooseCity(form: FormData): Promise<void> {
  const listenerId = await requireListenerId();
  const city = citySchema.parse(JSON.parse(z.string().parse(form.get('city'))));
  await website.accounts.change(listenerId, { city });

  const page = pageSchema.parse(form.get('page'));
  const href = page === '/settings' ? '/settings?saved=1' : page;
  return redirect({ href, locale: await getLocale() });
}

export async function startTest(form: FormData): Promise<void> {
  const page = pageSchema.parse(form.get('page'));
  const result = await website.startTest.run(await requireListenerId());
  const query =
    result.kind === 'started' ? { test: result.id.slot } : { refused: result.reason };
  return redirect({ href: { pathname: page, query }, locale: await getLocale() });
}

const speakerSchema = z.object({
  speakerId: z.uuid().transform((id) => id as SpeakerId),
  name: z.string().trim().min(1).max(40),
});

export async function nameSpeaker(form: FormData): Promise<void> {
  const listenerId = await requireListenerId();
  const { speakerId, name } = speakerSchema.parse(Object.fromEntries(form));
  await website.accounts.nameSpeaker(listenerId, speakerId, name);

  const href = form.get('page') === '/setup' ? '/home?ready=1' : '/home';
  return redirect({ href, locale: await getLocale() });
}

export async function removeSpeaker(form: FormData): Promise<void> {
  const listenerId = await requireListenerId();
  const { speakerId } = speakerSchema
    .pick({ speakerId: true })
    .parse(Object.fromEntries(form));
  await website.accounts.removeSpeaker(listenerId, speakerId);
  return redirect({ href: '/home', locale: await getLocale() });
}
