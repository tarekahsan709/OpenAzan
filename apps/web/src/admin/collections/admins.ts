import {
  APIError,
  type CollectionBeforeChangeHook,
  type CollectionBeforeDeleteHook,
  type CollectionConfig,
  type Endpoint,
} from 'payload';
import { config } from '@/server/website.ts';
import { ADMIN_ROLES, isAdmin, isOwner, isOwnerField, isOwnerOrSelf } from '../access.ts';
import { inviteEndpoint } from '../invitations/invite-endpoint.ts';
import { resetPasswordEmail } from '../invitations/emails.ts';
import type { Admin } from '../payload-types.ts';
import { keepSecondFactor } from './keep-second-factor.ts';

const MINUTE_MS = 60_000;
const MIN_PASSWORD_LENGTH = 12;

/**
 * Stands in front of Payload's own endpoint, which lets whoever comes first create an owner
 * while there are no admins. Here the first owner is invited, like everyone after them.
 */
const noFirstRegister: Endpoint = {
  path: '/first-register',
  method: 'post',
  handler: () => {
    throw new APIError('Admins join by invitation only.', 403, null, true);
  },
};

/** People who can sign in to this panel. The only way in is an invitation from an owner. */
export const Admins: CollectionConfig = {
  slug: 'admins',
  labels: { singular: 'Admin', plural: 'Admins' },
  admin: {
    group: 'People',
    hideAPIURL: true,
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'role'],
    description: 'Everyone here signs in with a password and a code from their phone.',
    components: {
      beforeListTable: ['@/admin/invitations/invite-form.tsx#InviteForm'],
    },
  },
  // Payload changes many at once side by side, where each owner still sees the others.
  disableBulkEdit: true,
  disableBulkDelete: true,
  auth: {
    cookies: { sameSite: 'Lax', secure: config.appUrl.startsWith('https://') },
    maxLoginAttempts: 5,
    lockTime: 15 * MINUTE_MS,
    forgotPassword: {
      // So that nobody can fill an admin's mailbox by asking again and again.
      minRequestInterval: 5 * MINUTE_MS,
      generateEmailSubject: () => resetPasswordEmail('').subject,
      generateEmailHTML: (details) => resetPasswordEmail(details?.token ?? '').html,
    },
  },
  access: {
    admin: ({ req }) => Boolean(req.user),
    // Nobody fills in this form. `inviteAdmin` creates admins once an owner has asked it to.
    create: () => false,
    read: isAdmin,
    update: isOwnerOrSelf,
    delete: isOwner,
    unlock: isOwner,
  },
  endpoints: [inviteEndpoint, noFirstRegister],
  hooks: {
    beforeChange: [keepAnOwner, keepSecondFactor],
    beforeDelete: [keepAnOwnerOnDelete],
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      // Replaces Payload's own rule, which accepts three characters. Never stored: Payload
      // keeps a salted hash instead.
      name: 'password',
      type: 'text',
      virtual: true,
      hidden: true,
      validate: (password: string | null | undefined) =>
        !password ||
        password.length >= MIN_PASSWORD_LENGTH ||
        `Use at least ${MIN_PASSWORD_LENGTH} characters. A few random words work well.`,
    },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'editor' satisfies Admin['role'],
      // Lets the access rules read it from the session without another query.
      saveToJWT: true,
      access: { update: isOwnerField },
      options: ADMIN_ROLES.map((role) => ({
        value: role,
        label: role === 'owner' ? 'Owner' : 'Editor',
      })),
      admin: {
        description:
          'Owners also invite admins and look after listeners. Editors manage the azan and the timing.',
      },
    },
  ],
};

async function keepAnOwner({
  data,
  originalDoc,
  req,
}: Parameters<CollectionBeforeChangeHook<Admin>>[0]): Promise<Partial<Admin>> {
  if (originalDoc?.role === 'owner' && data.role === 'editor') {
    await assertAnotherOwner(req, originalDoc.id);
  }
  return data;
}

async function keepAnOwnerOnDelete({
  id,
  req,
}: Parameters<CollectionBeforeDeleteHook>[0]): Promise<void> {
  await assertAnotherOwner(req, id);
}

async function assertAnotherOwner(
  req: Parameters<CollectionBeforeDeleteHook>[0]['req'],
  id: number | string,
): Promise<void> {
  const { totalDocs } = await req.payload.count({
    collection: 'admins',
    req,
    where: { and: [{ role: { equals: 'owner' } }, { id: { not_equals: id } }] },
  });
  if (totalDocs === 0) {
    throw new APIError('Make someone else an owner first.', 400, null, true);
  }
}
