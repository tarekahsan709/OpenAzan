import { randomBytes } from 'node:crypto';
import type { Payload } from 'payload';
import type { AdminRole } from '../access.ts';
import { invitationEmail } from './emails.ts';

const INVITATION_LASTS_MS = 3 * 24 * 60 * 60 * 1000;

export interface Invitation {
  readonly name: string;
  readonly email: string;
  readonly role: AdminRole;
}

/** Creates an admin nobody can sign in as yet, and emails them a link to set a password. */
export async function inviteAdmin(
  payload: Payload,
  invitation: Invitation,
): Promise<void> {
  const { id } = await payload.create({
    collection: 'admins',
    // Nobody ever sees this password. The link in the email replaces it.
    data: { ...invitation, password: randomBytes(32).toString('base64url') },
  });

  try {
    const token = await payload.forgotPassword({
      collection: 'admins',
      data: { email: invitation.email },
      disableEmail: true,
      expiration: INVITATION_LASTS_MS,
    });
    await payload.sendEmail({
      to: invitation.email,
      ...invitationEmail(invitation.name, token),
    });
  } catch (error) {
    // Without the email the account is a dead end, so clear the way for another try.
    await payload.db.deleteOne({ collection: 'admins', where: { id: { equals: id } } });
    throw error;
  }
}
