import {
  APIError,
  type Field,
  type GlobalBeforeOperationHook,
  type PayloadRequest,
} from 'payload';

/** Shows who made the last change to what listeners hear. */
export const changedByField: Field = {
  name: 'changedBy',
  label: 'Last changed by',
  type: 'text',
  admin: { readOnly: true, position: 'sidebar' },
};

/** For `beforeChange`, so that nobody can sign with someone else's name. */
export function noteWhoChanged<Data extends object>({
  data,
  req,
}: {
  readonly data: Data;
  readonly req: PayloadRequest;
}): Data & { changedBy: string } {
  return { ...data, changedBy: req.user?.email ?? 'OpenAzan' };
}

/**
 * Payload restores an old version as it was, and so under the name of whoever made it. Saving
 * the page again says who really did it.
 */
export const refuseRestoring: GlobalBeforeOperationHook = ({ operation }) => {
  if (operation !== 'restoreVersion') return;
  throw new APIError(
    'To go back to an old version, make the same choices again and save.',
    400,
    null,
    true,
  );
};
