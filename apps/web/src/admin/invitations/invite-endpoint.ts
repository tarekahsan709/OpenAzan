import { addDataAndFileToRequest, APIError, type Endpoint } from 'payload';
import { z } from 'zod';
import { ADMIN_ROLES, isSignedIn } from '../access.ts';
import { inviteAdmin } from './invite-admin.ts';

const invitationSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().transform((email) => email.toLowerCase()),
  role: z.enum(ADMIN_ROLES),
});

/** `POST /api/admins/invite`, which the form above the list of admins sends to. */
export const inviteEndpoint: Endpoint = {
  path: '/invite',
  method: 'post',
  handler: async (req) => {
    if (!(await isSignedIn(req, 'owner'))) {
      throw new APIError('Only an owner can invite admins.', 403, null, true);
    }
    await addDataAndFileToRequest(req);
    const invitation = invitationSchema.safeParse(req.data);
    if (!invitation.success) {
      throw new APIError('Enter a name, an email address and a role.', 400, null, true);
    }

    const { email } = invitation.data;
    const { totalDocs } = await req.payload.count({
      collection: 'admins',
      where: { email: { equals: email } },
    });
    if (totalDocs > 0) {
      throw new APIError(
        'Someone with this email address is already an admin.',
        409,
        null,
        true,
      );
    }

    await inviteAdmin(req.payload, invitation.data);
    return Response.json({ message: `Invited ${email}` });
  },
};
