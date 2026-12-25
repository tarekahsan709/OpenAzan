'use client';

import { Button, toast, useAuth } from '@payloadcms/ui';
import { useRouter } from 'next/navigation';
import { useState, type SubmitEvent } from 'react';
import type { Admin } from '../payload-types.ts';

/** Sits above the list of admins. Only owners see it, and the endpoint checks that again. */
export function InviteForm() {
  const { user } = useAuth<Admin>();
  const router = useRouter();
  const [isSending, setIsSending] = useState(false);
  if (user?.role !== 'owner') return null;

  async function invite(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setIsSending(true);
    const { isInvited, message } = await sendInvitation(new FormData(form));
    setIsSending(false);

    if (!isInvited) {
      toast.error(message);
      return;
    }
    toast.success(message);
    form.reset();
    router.refresh();
  }

  return (
    <form className="invite-form" onSubmit={(event) => void invite(event)}>
      <h2>Invite an admin</h2>
      <label>
        Name
        <input name="name" required maxLength={100} autoComplete="off" />
      </label>
      <label>
        Email
        <input name="email" type="email" required autoComplete="off" />
      </label>
      <label>
        Role
        <select name="role" defaultValue="editor">
          <option value="editor">Editor</option>
          <option value="owner">Owner</option>
        </select>
      </label>
      <Button type="submit" disabled={isSending} margin={false}>
        {isSending ? 'Sending' : 'Send invitation'}
      </Button>
    </form>
  );
}

async function sendInvitation(details: FormData) {
  try {
    const response = await fetch('/api/admins/invite', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(details)),
    });
    const body = (await response.json()) as {
      message?: string;
      errors?: { message: string }[];
    };
    const message = body.message ?? body.errors?.[0]?.message;
    return {
      isInvited: response.ok,
      message: message ?? 'The invitation couldn’t be sent. Check the email settings.',
    };
  } catch {
    return { isInvited: false, message: 'Check your connection and try again.' };
  }
}
