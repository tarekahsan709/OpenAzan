import type { Payload } from 'payload';
import { config } from '@/server/website.ts';
import { createAdmin, sendInvitation, type Invitation } from './invite-admin.ts';

/**
 * Invites the first owner when the panel starts without any admins. If the email can't be sent
 * the account stays, so that "Forgot password" on the sign-in page can send another one.
 */
export async function inviteFirstOwner(payload: Payload): Promise<void> {
  const { totalDocs } = await payload.count({ collection: 'admins' });
  if (totalDocs > 0) return;

  const owner: Invitation = {
    name: 'Owner',
    email: config.firstAdminEmail,
    role: 'owner',
  };
  try {
    await createAdmin(payload, owner);
    await sendInvitation(payload, owner);
    payload.logger.info('Invited the first owner by email');
  } catch (error) {
    // Another copy of the app may have started at the same moment and invited them already.
    payload.logger.error({ err: error, msg: 'Could not invite the first owner' });
  }
}
