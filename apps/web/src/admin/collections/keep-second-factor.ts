import { APIError, type CollectionBeforeChangeHook } from 'payload';
import type { Admin } from '../payload-types.ts';

type Change = Pick<
  Parameters<CollectionBeforeChangeHook<Admin>>[0],
  'data' | 'originalDoc'
>;

/**
 * A second factor can be removed by whoever holds it, but never swapped for another. The TOTP
 * plugin checks this as well, but takes a failed database query for a missing second factor.
 */
export function keepSecondFactor({ data, originalDoc }: Change): Partial<Admin> {
  const current = originalDoc?.totpSecret;
  if (current && data.totpSecret && data.totpSecret !== current) {
    throw new APIError('This account already has a second factor.', 403, null, true);
  }
  return data;
}
