import type { Access, FieldAccess, PayloadRequest } from 'payload';
import { totpAccess } from 'payload-totp';
import type { Admin } from './payload-types.ts';

export const ADMIN_ROLES = ['owner', 'editor'] as const;

/** An owner manages the other admins and the listeners. An editor manages the azan. */
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const isAdmin: Access = ({ req }) => Boolean(req.user);

export const isOwner: Access<Admin> = ({ req }) => req.user?.role === 'owner';

export const isOwnerOrSelf: Access<Admin> = ({ req }) =>
  req.user?.role === 'owner' || { id: { equals: req.user?.id ?? 0 } };

export const isOwnerField: FieldAccess<Admin> = ({ req }) => req.user?.role === 'owner';

/**
 * Whether this request comes from an admin who has also entered their second factor. Payload
 * checks this for its own collections, but every page and endpoint we add must ask for itself.
 */
export async function isSignedIn(
  req: PayloadRequest,
  role?: AdminRole,
): Promise<boolean> {
  const isVerified = (await totpAccess()({ req })) === true;
  return isVerified && (!role || req.user?.role === role);
}

/** The same question for a component on one of Payload's pages, which isn't given a request. */
export function hasSecondFactor(user: unknown): boolean {
  return (user as { _strategy?: string } | undefined)?._strategy === 'totp';
}
