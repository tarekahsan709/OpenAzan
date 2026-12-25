import type { Payload } from 'payload';
import { config } from '@/server/website.ts';
import { inviteAdmin } from './invite-admin.ts';

/**
 * Invites the first owner when the panel starts without any admins. Payload would otherwise
 * let whoever opens the panel first create that account.
 */
export async function inviteFirstOwner(payload: Payload): Promise<void> {
  const { totalDocs } = await payload.count({ collection: 'admins' });
  if (totalDocs > 0) return;

  try {
    await inviteAdmin(payload, {
      name: 'Owner',
      email: config.firstAdminEmail,
      role: 'owner',
    });
    payload.logger.info('Invited the first owner by email');
  } catch (error) {
    // Another copy of the app may have started at the same moment and invited them already.
    payload.logger.error({ err: error, msg: 'Could not invite the first owner' });
  }
}
