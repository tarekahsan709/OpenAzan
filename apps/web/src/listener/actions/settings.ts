'use server';

import { getLocale } from 'next-intl/server';
import { z } from 'zod';
import { LOCALES, type Locale } from '@openazan/core';
import { PRAYERS } from '@openazan/times';
import { redirect } from '@/i18n/navigation.ts';
import { requireListenerId } from '@/server/current-listener.ts';
import { website } from '@/server/website.ts';

export async function savePrayers(form: FormData): Promise<void> {
  const listenerId = await requireListenerId();
  const prayers = PRAYERS.filter((prayer) => form.has(prayer));
  if (prayers.length === 0) return backToSettings({ problem: 'no-prayers' });
  await website.accounts.change(listenerId, { prayers });
  return backToSettings({ saved: '1' });
}

export async function saveAlerts(form: FormData): Promise<void> {
  const listenerId = await requireListenerId();
  await website.accounts.change(listenerId, { emailAlerts: form.has('emailAlerts') });
  return backToSettings({ saved: '1' });
}

export async function disconnectAlexa(): Promise<void> {
  await website.accounts.disconnectAlexa(await requireListenerId());
  return backToSettings({ saved: '1' });
}

export async function changeLanguage(form: FormData): Promise<void> {
  const listenerId = await requireListenerId();
  const locale = z.enum(LOCALES).parse(form.get('locale'));
  await website.accounts.change(listenerId, { locale });
  return backToSettings({ saved: '1' }, locale);
}

async function backToSettings(
  query: Record<string, string>,
  locale?: Locale,
): Promise<never> {
  return redirect({
    href: { pathname: '/settings', query },
    locale: locale ?? (await getLocale()),
  });
}
