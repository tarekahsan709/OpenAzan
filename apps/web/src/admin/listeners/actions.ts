'use server';

import config from '@payload-config';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createLocalReq, getPayload } from 'payload';
import { z } from 'zod';
import type { ListenerId } from '@openazan/core';
import { website } from '@/server/website.ts';
import { isSignedIn } from '../access.ts';

const VIEW = '/admin/listeners';

/** The address goes in the request's body, because web addresses end up in logs. */
export async function findListener(form: FormData): Promise<void> {
  await assertOwner();
  const email = z.string().trim().parse(form.get('email'));
  const listener = await website.ports.listeners.findByEmail(email);
  redirect(listener ? `${VIEW}?listener=${listener.id}` : `${VIEW}?unknown=1`);
}

const deletionSchema = z.object({
  listenerId: z.uuid().transform((id) => id as ListenerId),
  confirmed: z.literal('on'),
});

/** For a listener who asks by email instead of using the button in their own settings. */
export async function deleteListener(form: FormData): Promise<void> {
  await assertOwner();
  const { listenerId } = deletionSchema.parse(Object.fromEntries(form));
  await website.accounts.delete(listenerId);
  redirect(`${VIEW}?deleted=1`);
}

async function assertOwner(): Promise<void> {
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: await headers() });
  const req = await createLocalReq(user ? { user } : {}, payload);
  if (!(await isSignedIn(req, 'owner'))) {
    throw new Error('Only an owner can look after listeners');
  }
}
