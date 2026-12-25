interface Answer {
  readonly message?: string;
  readonly errors?: readonly { readonly message: string }[];
}

/** Asks the server to invite someone, and returns what to tell the owner. */
export async function sendInvitation(details: FormData) {
  try {
    const response = await fetch('/api/admins/invite', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(details)),
    });
    const { message, errors } = (await response.json()) as Answer;
    return {
      isInvited: response.ok,
      message:
        message ??
        errors?.[0]?.message ??
        'The invitation couldn’t be sent. Check the email settings.',
    };
  } catch {
    return { isInvited: false, message: 'Check your connection and try again.' };
  }
}
